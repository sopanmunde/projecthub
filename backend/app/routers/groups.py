"""Student group management: registration, cross-dept members, guide preferences, workflow, and deadlines."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import (
    assert_department_scope,
    get_current_user,
    get_scoped_department_ids,
    record_audit,
    require_permission,
    serialize_group,
    user_belongs_to_group,
    user_has_role,
)
from app.models import (
    Batch,
    DeadlineHistory,
    Department,
    FacultyProfile,
    Group,
    GroupMember,
    GroupStatus,
    GuideAllocation,
    GuideAssignmentHistory,
    GuidePreference,
    Notification,
    Project,
    ProjectCycle,
    ProjectStatus,
    Role,
    StudentProfile,
    SystemSetting,
    User,
    UserRoleAssignment,
    UserStatus,
    WorkflowEvent,
)
from app.rbac import GLOBAL_SCOPE_ROLES
from app.schemas import (
    AssignMentorRequest,
    GroupCreateRequest,
    GroupJoinRequest,
    GroupPublic,
    GroupUpdateRequest,
    GuideAutoAssignRequest,
    GuideAutoAssignSuggestionOut,
    MemberCreateRequest,
)

router = APIRouter(prefix="/groups", tags=["groups"])


class GuidePreferencesPutRequest(BaseModel):
    faculty_ids: list[uuid.UUID] = Field(min_length=3, max_length=3)


class SelectProposalRequest(BaseModel):
    proposal_id: uuid.UUID
    comment: str | None = Field(default=None, max_length=1000)


class DeadlineUpdateRequest(BaseModel):
    edit_deadline: datetime
    reopen: bool = False
    reason: str = Field(min_length=3, max_length=1000)


class HodDecisionRequest(BaseModel):
    decision: str = Field(pattern="^(APPROVED|REJECTED|CHANGES_REQUESTED)$")
    reason: str | None = Field(default=None, max_length=2000)


class EligibleStudentOut(BaseModel):
    user_id: uuid.UUID
    full_name: str
    email: str
    roll_number: str
    department_id: uuid.UUID | None = None
    department_name: str | None = None
    class_name: str | None = None
    semester: str | None = None
    section: str | None = None


class FacultyGuideOut(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str
    department_id: uuid.UUID | None = None
    department_name: str | None = None
    assigned_groups_count: int = 0
    max_groups: int = 4
    remaining_capacity: int = 4


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _get_active_cycle(db: Session) -> ProjectCycle | None:
    return db.scalar(select(ProjectCycle).where(ProjectCycle.is_active.is_(True)).order_by(ProjectCycle.created_at.desc()))


def _get_proposal_config(db: Session) -> dict:
    setting = db.scalar(select(SystemSetting).where(SystemSetting.key == "proposal_config"))
    val = setting.value if setting and isinstance(setting.value, dict) else {}
    return {
        "min_proposals": int(val.get("min_proposals", 3)),
        "max_proposals": int(val.get("max_proposals", 3)),
        "max_pdf_size_kb": int(val.get("max_pdf_size_kb", 200)),
        "edit_window_hours": int(val.get("edit_window_hours", 48)),
    }


def _notify_user(db: Session, user_id: uuid.UUID, title: str, body: str) -> None:
    db.add(Notification(user_id=user_id, title=title, body=body))


def _notify_group_members(db: Session, group: Group, title: str, body: str) -> None:
    seen: set[uuid.UUID] = set()
    for m in group.members:
        if m.user_id and m.user_id not in seen:
            seen.add(m.user_id)
            _notify_user(db, m.user_id, title, body)


def _load_group_or_404(db: Session, group_id: uuid.UUID) -> Group:
    stmt = (
        select(Group)
        .options(
            selectinload(Group.department),
            selectinload(Group.members).selectinload(GroupMember.user).selectinload(User.student_profile),
            selectinload(Group.members).selectinload(GroupMember.user).selectinload(User.department),
            selectinload(Group.projects),
            selectinload(Group.guide_allocations).selectinload(GuideAllocation.faculty),
            selectinload(Group.guide_preferences).selectinload(GuidePreference.faculty).selectinload(User.department),
            selectinload(Group.workflow_events),
        )
        .where(Group.id == group_id)
        .execution_options(populate_existing=True)
    )
    group = db.scalar(stmt)
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found.")
    return group


def _get_group_members(db: Session, group_id: uuid.UUID) -> list[GroupMember]:
    return list(db.scalars(select(GroupMember).where(GroupMember.group_id == group_id).options(selectinload(GroupMember.user))).all())


def _group_in_scope(db: Session, user: User, group: Group) -> bool:
    scoped_ids = get_scoped_department_ids(db, user)
    return scoped_ids is None or (group.department_id is not None and group.department_id in scoped_ids)


def _get_student_membership(db: Session, user_id: uuid.UUID, cycle_id: uuid.UUID | None = None, exclude_group_id: uuid.UUID | None = None) -> GroupMember | None:
    stmt = select(GroupMember).where(GroupMember.user_id == user_id)
    if cycle_id is not None:
        stmt = stmt.where(GroupMember.project_cycle_id == cycle_id)
    if exclude_group_id is not None:
        stmt = stmt.where(GroupMember.group_id != exclude_group_id)
    return db.scalars(stmt.limit(1)).first()


def _assert_editing_open(group: Group) -> None:
    if group.edit_deadline is not None:
        deadline = group.edit_deadline
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        if _utcnow() > deadline:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The editing window has expired. Contact your Coordinator to reopen editing.")


def _assert_group_write_access(db: Session, user: User, group: Group) -> None:
    if user_has_role(db, user, "HOD", "COORDINATOR") and _group_in_scope(db, user, group):
        return
    if user_has_role(db, user, "STUDENT"):
        membership = db.scalar(select(GroupMember).where(GroupMember.group_id == group.id, GroupMember.user_id == user.id))
        if membership and membership.is_leader:
            return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to modify this group.")


def _assert_group_read_access(db: Session, user: User, group: Group) -> None:
    if user_has_role(db, user, *GLOBAL_SCOPE_ROLES):
        return
    if user_has_role(db, user, "HOD", "COORDINATOR") and _group_in_scope(db, user, group):
        return
    if user_has_role(db, user, "FACULTY") and any(a.faculty_id == user.id for a in group.guide_allocations):
        return
    if user_has_role(db, user, "STUDENT") and user_belongs_to_group(user, group):
        return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to view this group.")


def _assert_student_can_join(db: Session, user: User, group: Group, *, allow_cross_department: bool = True) -> None:
    if not user_has_role(db, user, "STUDENT"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only students can join a project group.")
    if user.status != UserStatus.ACTIVE:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only active students can join a group.")
    if group.status not in {GroupStatus.DRAFT, GroupStatus.SUBMITTED}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Group membership is locked after approval.")
    if group.status == GroupStatus.SUBMITTED:
        _assert_editing_open(group)
    if not allow_cross_department and group.department_id is not None:
        if user.department_id is None or user.department_id != group.department_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only join groups in your department.")
    if _get_student_membership(db, user.id, cycle_id=group.project_cycle_id, exclude_group_id=group.id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A student can only belong to one project group per project cycle.")


@router.get("/eligible-students", response_model=list[EligibleStudentOut])
def list_eligible_students(
    q: str | None = None,
    department_id: uuid.UUID | None = None,
    class_name: str | None = None,
    section: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[EligibleStudentOut]:
    active_cycle = _get_active_cycle(db)
    reserved_stmt = select(GroupMember.user_id)
    if active_cycle:
        reserved_stmt = reserved_stmt.where(GroupMember.project_cycle_id == active_cycle.id)
    reserved_ids = set(db.scalars(reserved_stmt).all())

    student_role = db.scalar(select(Role).where(Role.name == "STUDENT"))
    if not student_role:
        return []
    student_user_ids = set(
        db.scalars(select(UserRoleAssignment.user_id).where(UserRoleAssignment.role_id == student_role.id)).all()
    )
    users = list(
        db.scalars(
            select(User)
            .options(selectinload(User.student_profile), selectinload(User.department))
            .where(User.id.in_(student_user_ids), User.status == UserStatus.ACTIVE)
            .order_by(User.full_name.asc())
        ).all()
    )

    out: list[EligibleStudentOut] = []
    ql = q.strip().lower() if q else None
    for u in users:
        if u.id in reserved_ids:
            continue
        if department_id and u.department_id != department_id:
            continue
        prof = u.student_profile
        if class_name and (not prof or prof.class_name != class_name):
            continue
        if section and (not prof or prof.section != section):
            continue
        roll = prof.roll_number if prof else ""
        if ql and ql not in u.full_name.lower() and ql not in u.email.lower() and ql not in roll.lower():
            continue
        out.append(
            EligibleStudentOut(
                user_id=u.id,
                full_name=u.full_name,
                email=u.email,
                roll_number=roll,
                department_id=u.department_id,
                department_name=u.department.name if u.department else None,
                class_name=prof.class_name if prof else None,
                semester=prof.semester if prof else None,
                section=prof.section if prof else None,
            )
        )
    return out


@router.get("/faculty-guides", response_model=list[FacultyGuideOut])
def list_faculty_guides(
    department_id: uuid.UUID | None = None,
    q: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FacultyGuideOut]:
    fac_role = db.scalar(select(Role).where(Role.name == "FACULTY"))
    if not fac_role:
        return []
    fac_ids = set(db.scalars(select(UserRoleAssignment.user_id).where(UserRoleAssignment.role_id == fac_role.id)).all())
    faculty_users = list(
        db.scalars(
            select(User)
            .options(selectinload(User.department))
            .where(User.id.in_(fac_ids), User.status == UserStatus.ACTIVE)
            .order_by(User.full_name.asc())
        ).all()
    )
    counts = dict(
        db.execute(
            select(GuideAllocation.faculty_id, func.count(GuideAllocation.id))
            .where(GuideAllocation.is_primary.is_(True))
            .group_by(GuideAllocation.faculty_id)
        ).all()
    )
    profiles = {
        fp.user_id: fp
        for fp in db.scalars(select(FacultyProfile).where(FacultyProfile.user_id.in_(fac_ids or [uuid.UUID(int=0)]))).all()
    }
    ql = q.strip().lower() if q else None
    out: list[FacultyGuideOut] = []
    for f in faculty_users:
        if department_id and f.department_id != department_id:
            continue
        if ql and ql not in f.full_name.lower() and ql not in f.email.lower():
            continue
        assigned = int(counts.get(f.id, 0))
        max_g = int(profiles[f.id].max_groups) if f.id in profiles else 4
        out.append(
            FacultyGuideOut(
                id=f.id,
                full_name=f.full_name,
                email=f.email,
                department_id=f.department_id,
                department_name=f.department.name if f.department else None,
                assigned_groups_count=assigned,
                max_groups=max_g,
                remaining_capacity=max(0, max_g - assigned),
            )
        )
    return out


@router.post("/auto-assign-suggest", response_model=list[GuideAutoAssignSuggestionOut])
def suggest_equal_workload_guides(
    payload: GuideAutoAssignRequest,
    current_user: User = Depends(require_permission("guides.assign")),
    db: Session = Depends(get_db),
) -> list[GuideAutoAssignSuggestionOut]:
    """Generate equal-workload guide allocation suggestions without auto-saving."""
    scoped_depts = get_scoped_department_ids(db, current_user)
    stmt = (
        select(Group)
        .options(selectinload(Group.guide_allocations), selectinload(Group.guide_preferences))
        .order_by(Group.created_at.asc())
    )
    if payload.group_ids:
        stmt = stmt.where(Group.id.in_(payload.group_ids))
    if scoped_depts is not None:
        stmt = stmt.where(Group.department_id.in_(scoped_depts or [uuid.UUID(int=0)]))
    groups = list(db.scalars(stmt).all())

    # Filter to groups without a primary guide if group_ids wasn't explicitly specified
    target_groups = [
        g for g in groups
        if payload.group_ids or not any(a.is_primary for a in g.guide_allocations)
    ]
    if not target_groups:
        return []

    fac_role = db.scalar(select(Role).where(Role.name == "FACULTY"))
    if not fac_role:
        return []
    fac_ids = set(db.scalars(select(UserRoleAssignment.user_id).where(UserRoleAssignment.role_id == fac_role.id)).all())
    faculty_users = list(
        db.scalars(
            select(User)
            .where(User.id.in_(fac_ids or [uuid.UUID(int=0)]), User.status == UserStatus.ACTIVE)
            .order_by(User.full_name.asc())
        ).all()
    )
    profiles = {
        fp.user_id: fp
        for fp in db.scalars(select(FacultyProfile).where(FacultyProfile.user_id.in_(fac_ids or [uuid.UUID(int=0)]))).all()
    }
    base_counts = dict(
        db.execute(
            select(GuideAllocation.faculty_id, func.count(GuideAllocation.id))
            .where(GuideAllocation.is_primary.is_(True))
            .group_by(GuideAllocation.faculty_id)
        ).all()
    )
    simulated_load: dict[uuid.UUID, int] = {f.id: int(base_counts.get(f.id, 0)) for f in faculty_users}
    max_map: dict[uuid.UUID, int] = {f.id: (int(profiles[f.id].max_groups) if f.id in profiles else 4) for f in faculty_users}
    name_map: dict[uuid.UUID, str] = {f.id: f.full_name for f in faculty_users}

    suggestions: list[GuideAutoAssignSuggestionOut] = []
    for g in target_groups:
        # Eligible faculty: same department if group has one, and has remaining capacity
        eligible = [
            f for f in faculty_users
            if (g.department_id is None or f.department_id is None or f.department_id == g.department_id)
            and simulated_load[f.id] < max_map[f.id]
        ]
        if not eligible:
            suggestions.append(
                GuideAutoAssignSuggestionOut(
                    group_id=g.id,
                    group_name=g.name,
                    suggested_faculty_id=None,
                    suggested_faculty_name=None,
                    reason="No active faculty guide with remaining capacity in department.",
                )
            )
            continue

        pref_rank_by_fac = {gp.faculty_id: gp.preference_order for gp in g.guide_preferences}
        # Equal workload first: pick lowest simulated_load, then preference rank (1..3, or 99), then name
        eligible.sort(
            key=lambda f: (
                simulated_load[f.id],
                pref_rank_by_fac.get(f.id, 99),
                f.full_name.lower(),
            )
        )
        chosen = eligible[0]
        rank = pref_rank_by_fac.get(chosen.id)
        load_before = simulated_load[chosen.id]
        simulated_load[chosen.id] = load_before + 1
        reason = (
            f"Matched Preference #{rank} with lowest workload ({load_before}/{max_map[chosen.id]} groups)."
            if rank
            else f"Balanced workload ({load_before}/{max_map[chosen.id]} groups)."
        )
        suggestions.append(
            GuideAutoAssignSuggestionOut(
                group_id=g.id,
                group_name=g.name,
                suggested_faculty_id=chosen.id,
                suggested_faculty_name=name_map[chosen.id],
                current_load=load_before,
                max_groups=max_map[chosen.id],
                preference_rank=rank,
                reason=reason,
            )
        )
    return suggestions


@router.get("", response_model=list[GroupPublic])
def list_groups(q: str | None = None, limit: int = 50, offset: int = 0, current_user: User = Depends(require_permission("groups.read")), db: Session = Depends(get_db)) -> list[GroupPublic]:
    stmt = (
        select(Group)
        .options(
            selectinload(Group.department),
            selectinload(Group.members).selectinload(GroupMember.user).selectinload(User.student_profile),
            selectinload(Group.members).selectinload(GroupMember.user).selectinload(User.department),
            selectinload(Group.projects),
            selectinload(Group.guide_allocations).selectinload(GuideAllocation.faculty),
            selectinload(Group.guide_preferences).selectinload(GuidePreference.faculty).selectinload(User.department),
            selectinload(Group.workflow_events),
        )
        .order_by(Group.created_at.desc())
    )
    groups = list(db.scalars(stmt).all())
    scoped_ids = get_scoped_department_ids(db, current_user)
    if scoped_ids is None:
        visible = groups
    elif user_has_role(db, current_user, "HOD", "COORDINATOR"):
        visible = [g for g in groups if g.department_id in scoped_ids]
    elif user_has_role(db, current_user, "FACULTY"):
        visible = [g for g in groups if any(a.faculty_id == current_user.id for a in g.guide_allocations)]
    else:
        visible = [g for g in groups if user_belongs_to_group(current_user, g)]
    if q:
        ql = q.lower()
        visible = [
            g for g in visible
            if ql in g.name.lower() or ql in g.join_code.lower() or (g.registration_id and ql in g.registration_id.lower())
        ]
    limit = min(max(limit, 1), 200)
    offset = max(offset, 0)
    return [serialize_group(g) for g in visible[offset : offset + limit]]


@router.post("", response_model=GroupPublic, status_code=status.HTTP_201_CREATED)
def create_group(payload: GroupCreateRequest, current_user: User = Depends(require_permission("groups.create")), db: Session = Depends(get_db)) -> GroupPublic:
    is_student = user_has_role(db, current_user, "STUDENT")
    active_cycle = _get_active_cycle(db)
    cycle_id = active_cycle.id if active_cycle else None

    if is_student and _get_student_membership(db, current_user.id, cycle_id=cycle_id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A student can only belong to one project group per project cycle.")
    if not is_student and not user_has_role(db, current_user, "COORDINATOR"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only students or coordinators can create groups.")

    dept_id = payload.department_id or current_user.department_id
    if dept_id is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A department is required to create a group.")
    assert_department_scope(db, current_user, dept_id)
    if payload.batch_id is not None:
        batch = db.get(Batch, payload.batch_id)
        if not batch:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Batch not found.")
        if batch.department_id != dept_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Batch does not belong to the group department.")

    group = Group(
        name=payload.name.strip(),
        group_number=payload.group_number.strip() if payload.group_number else None,
        description=payload.description.strip() if payload.description else None,
        department_id=dept_id,
        batch_id=payload.batch_id,
        academic_year_id=payload.academic_year_id or (active_cycle.academic_year_id if active_cycle else None),
        project_cycle_id=cycle_id,
        class_name=payload.class_name,
        semester=payload.semester,
        section=payload.section,
        max_members=payload.max_members,
        leader_id=current_user.id if is_student else None,
        status=GroupStatus.DRAFT,
        workflow_stage="Draft",
        final_decision="Pending",
    )
    db.add(group)
    db.flush()
    if is_student:
        db.add(GroupMember(group_id=group.id, user_id=current_user.id, project_cycle_id=cycle_id, is_leader=True))
    db.add(WorkflowEvent(group_id=group.id, actor_id=current_user.id, stage="Group Registration", action="GROUP_CREATED", comment=f"Created group '{group.name}'"))
    record_audit(db, actor_id=current_user.id, action="GROUP_CREATED", target_type="group", target_id=str(group.id), details=f"Created group '{group.name}'")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Student already belongs to another group in this project cycle.")
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/join", response_model=GroupPublic)
def join_group(payload: GroupJoinRequest, current_user: User = Depends(require_permission("groups.join")), db: Session = Depends(get_db)) -> GroupPublic:
    group = db.scalar(
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.user), selectinload(Group.projects), selectinload(Group.guide_allocations))
        .where(Group.join_code == payload.join_code.strip().upper())
        .execution_options(populate_existing=True)
    )
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid join code.")
    if user_belongs_to_group(current_user, group):
        return serialize_group(_load_group_or_404(db, group.id))
    _assert_student_can_join(db, current_user, group, allow_cross_department=True)
    existing_members = _get_group_members(db, group.id)
    if len(existing_members) >= group.max_members:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Group '{group.name}' is already full ({group.max_members} members).")
    db.add(GroupMember(group_id=group.id, user_id=current_user.id, project_cycle_id=group.project_cycle_id, is_leader=False))
    record_audit(db, actor_id=current_user.id, action="GROUP_JOINED", target_type="group", target_id=str(group.id), details=f"{current_user.email} joined group '{group.name}'")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A student can only belong to one project group per project cycle.")
    return serialize_group(_load_group_or_404(db, group.id))


@router.get("/{group_id}", response_model=GroupPublic)
def get_group(group_id: uuid.UUID, current_user: User = Depends(require_permission("groups.read")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_read_access(db, current_user, group)
    return serialize_group(group)


@router.patch("/{group_id}", response_model=GroupPublic)
def update_group(group_id: uuid.UUID, payload: GroupUpdateRequest, current_user: User = Depends(require_permission("groups.update")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(db, current_user, group)
    is_student = user_has_role(db, current_user, "STUDENT")
    if is_student:
        if group.status not in {GroupStatus.DRAFT, GroupStatus.SUBMITTED}:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Group details are locked after approval.")
        if group.status == GroupStatus.SUBMITTED:
            _assert_editing_open(group)
    if payload.department_id is not None and payload.department_id != group.department_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Group department cannot be changed.")
    existing_members = _get_group_members(db, group.id)
    if payload.max_members is not None and payload.max_members < len(existing_members):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Cannot reduce max_members below current member count ({len(existing_members)}).")
    if payload.batch_id is not None:
        if is_student:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only staff can change the group batch.")
        batch = db.get(Batch, payload.batch_id)
        if not batch or batch.department_id != group.department_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Batch does not belong to the group department.")

    old = {"name": group.name, "max_members": group.max_members, "batch_id": str(group.batch_id) if group.batch_id else None}
    if payload.name is not None:
        group.name = payload.name.strip()
    if payload.group_number is not None:
        group.group_number = payload.group_number.strip()
    if payload.description is not None:
        group.description = payload.description.strip()
    if payload.academic_year_id is not None:
        group.academic_year_id = payload.academic_year_id
    if payload.class_name is not None:
        group.class_name = payload.class_name
    if payload.semester is not None:
        group.semester = payload.semester
    if payload.section is not None:
        group.section = payload.section
    if payload.max_members is not None:
        group.max_members = payload.max_members
    if payload.batch_id is not None:
        group.batch_id = payload.batch_id
    record_audit(db, actor_id=current_user.id, action="GROUP_UPDATED", target_type="group", target_id=str(group.id), old_value=old, new_value={"name": group.name, "max_members": group.max_members, "batch_id": str(group.batch_id) if group.batch_id else None})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/members", response_model=GroupPublic, status_code=status.HTTP_201_CREATED)
def add_member(group_id: uuid.UUID, payload: MemberCreateRequest, current_user: User = Depends(require_permission("groups.update")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(db, current_user, group)
    members = _get_group_members(db, group_id)
    if len(members) >= group.max_members:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Group is full ({group.max_members} members).")

    user: User | None = None
    if payload.user_id is not None:
        user = db.get(User, payload.user_id)
    elif payload.email is not None:
        user = db.scalar(select(User).where(User.email == str(payload.email).lower().strip()))
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Provide user_id or email to add a member.")

    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found. Ask them to register first.")
    if any(m.user_id == user.id for m in members):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User is already a member of this group.")
    profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == user.id))
    if payload.roll_no.strip() and profile and profile.roll_number.strip().lower() != payload.roll_no.strip().lower():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Roll number does not match the registered student.")

    _assert_student_can_join(db, user, group, allow_cross_department=True)
    db.add(GroupMember(group_id=group.id, user_id=user.id, project_cycle_id=group.project_cycle_id, is_leader=False))
    record_audit(db, actor_id=current_user.id, action="GROUP_MEMBER_ADDED", target_type="group", target_id=str(group.id), new_value={"user_id": str(user.id), "email": user.email})
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A student can only belong to one project group per project cycle.")
    return serialize_group(_load_group_or_404(db, group.id))


@router.delete("/{group_id}/members/{member_id}", response_model=GroupPublic)
def remove_member(group_id: uuid.UUID, member_id: uuid.UUID, current_user: User = Depends(require_permission("groups.update")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(db, current_user, group)
    if group.status not in {GroupStatus.DRAFT, GroupStatus.SUBMITTED}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Group membership is locked after approval.")
    if group.status == GroupStatus.SUBMITTED:
        _assert_editing_open(group)
    member = db.get(GroupMember, member_id)
    if not member or member.group_id != group.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")
    if member.is_leader:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Leader cannot be removed.")
    old = {"user_id": str(member.user_id)}
    db.delete(member)
    record_audit(db, actor_id=current_user.id, action="GROUP_MEMBER_REMOVED", target_type="group", target_id=str(group.id), old_value=old)
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.put("/{group_id}/guide-preferences", response_model=GroupPublic)
def save_guide_preferences(
    group_id: uuid.UUID,
    payload: GuidePreferencesPutRequest,
    current_user: User = Depends(require_permission("groups.update")),
    db: Session = Depends(get_db),
) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(db, current_user, group)
    if user_has_role(db, current_user, "STUDENT") and group.status == GroupStatus.SUBMITTED:
        _assert_editing_open(group)
    if len(set(payload.faculty_ids)) != 3:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please select 3 distinct faculty guide preferences.")

    for fid in payload.faculty_ids:
        fac = db.get(User, fid)
        if not fac or not user_has_role(db, fac, "FACULTY") or fac.status != UserStatus.ACTIVE:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="All selected guide preferences must be active faculty members.")

    for existing in list(db.scalars(select(GuidePreference).where(GuidePreference.group_id == group.id)).all()):
        db.delete(existing)
    db.flush()

    for idx, fid in enumerate(payload.faculty_ids, start=1):
        db.add(GuidePreference(group_id=group.id, faculty_id=fid, preference_order=idx))
    record_audit(db, actor_id=current_user.id, action="GUIDE_PREFERENCES_SAVED", target_type="group", target_id=str(group.id), new_value={"faculty_ids": [str(x) for x in payload.faculty_ids]})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/submit", response_model=GroupPublic)
def submit_group_registration(
    group_id: uuid.UUID,
    current_user: User = Depends(require_permission("projects.submit")),
    db: Session = Depends(get_db),
) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(db, current_user, group)
    if group.status not in {GroupStatus.DRAFT}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Group registration has already been submitted.")

    if len(group.members) < 1 or len(group.members) > 4:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Group must have between 1 and 4 members.")

    cfg = _get_proposal_config(db)
    min_p, max_p = cfg["min_proposals"], cfg["max_proposals"]
    if len(group.projects) < min_p or len(group.projects) > max_p:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Group must submit between {min_p} and {max_p} project proposals (currently {len(group.projects)}).")

    for p in group.projects:
        if not p.pdf_file_path or not p.pdf_file_name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Proposal '{p.title}' is missing its required PDF attachment.")

    if len(group.guide_preferences) != 3:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please select 3 distinct Faculty Guide preferences before submitting.")

    now = _utcnow()
    group.submitted_at = now
    group.edit_deadline = now + timedelta(hours=cfg["edit_window_hours"])
    group.status = GroupStatus.SUBMITTED
    group.workflow_stage = "Submitted"
    group.final_decision = "Pending"
    for p in group.projects:
        p.status = ProjectStatus.SUBMITTED

    db.add(WorkflowEvent(group_id=group.id, actor_id=current_user.id, stage="Student Submission", action="SUBMITTED", comment=f"Submitted {len(group.projects)} proposals and 3 guide preferences"))
    _notify_group_members(db, group, "Group Registration Submitted", f"Group '{group.name}' ({group.registration_id}) has been submitted. Editing window closes on {group.edit_deadline.strftime('%d %b %Y %H:%M UTC')}.")
    record_audit(db, actor_id=current_user.id, action="GROUP_REGISTRATION_SUBMITTED", target_type="group", target_id=str(group.id), new_value={"submitted_at": now.isoformat(), "edit_deadline": group.edit_deadline.isoformat()})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.patch("/{group_id}/deadline", response_model=GroupPublic)
def update_edit_deadline(
    group_id: uuid.UUID,
    payload: DeadlineUpdateRequest,
    current_user: User = Depends(require_permission("groups.update")),
    db: Session = Depends(get_db),
) -> GroupPublic:
    if not user_has_role(db, current_user, "COORDINATOR"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the Coordinator can manage editing deadlines.")
    group = _load_group_or_404(db, group_id)
    assert_department_scope(db, current_user, group.department_id)
    prev = group.edit_deadline
    group.edit_deadline = payload.edit_deadline
    db.add(DeadlineHistory(group_id=group.id, previous_deadline=prev, new_deadline=payload.edit_deadline, changed_by=current_user.id, reason=payload.reason.strip(), reopened=payload.reopen))
    db.add(WorkflowEvent(group_id=group.id, actor_id=current_user.id, stage="Deadline Management", action="DEADLINE_REOPENED" if payload.reopen else "DEADLINE_UPDATED", comment=payload.reason.strip()))
    _notify_group_members(db, group, "Editing Deadline Updated", f"Coordinator updated editing deadline for '{group.name}': {payload.reason.strip()}")
    record_audit(db, actor_id=current_user.id, action="DEADLINE_UPDATED", target_type="group", target_id=str(group.id), old_value={"edit_deadline": prev.isoformat() if prev else None}, new_value={"edit_deadline": payload.edit_deadline.isoformat(), "reopen": payload.reopen}, details=payload.reason.strip())
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/select-proposal", response_model=GroupPublic)
def select_final_proposal(
    group_id: uuid.UUID,
    payload: SelectProposalRequest,
    current_user: User = Depends(require_permission("projects.select")),
    db: Session = Depends(get_db),
) -> GroupPublic:
    if not user_has_role(db, current_user, "COORDINATOR"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the Coordinator can select the final proposal.")
    group = _load_group_or_404(db, group_id)
    assert_department_scope(db, current_user, group.department_id)
    target = next((p for p in group.projects if p.id == payload.proposal_id), None)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposal does not belong to this group.")

    for p in group.projects:
        p.is_selected = p.id == target.id
    group.selected_proposal_id = target.id
    if payload.comment:
        group.coordinator_comments = payload.comment.strip()
    if group.workflow_stage in {"Draft", "Submitted"}:
        group.workflow_stage = "Coordinator Review"
    db.add(WorkflowEvent(group_id=group.id, project_id=target.id, actor_id=current_user.id, stage="Proposal Selection", action="PROPOSAL_SELECTED", comment=f"Selected '{target.title}'"))
    _notify_group_members(db, group, "Final Proposal Selected", f"Coordinator selected proposal '{target.title}' for group '{group.name}'.")
    record_audit(db, actor_id=current_user.id, action="PROPOSAL_SELECTED", target_type="group", target_id=str(group.id), new_value={"selected_proposal_id": str(target.id), "title": target.title})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/guide", response_model=GroupPublic)
def assign_guide(group_id: uuid.UUID, payload: AssignMentorRequest, current_user: User = Depends(require_permission("guides.assign")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    assert_department_scope(db, current_user, group.department_id)
    faculty = db.get(User, payload.faculty_id)
    if not faculty or not user_has_role(db, faculty, "FACULTY"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected user is not a FACULTY member.")
    if faculty.status != UserStatus.ACTIVE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected faculty member is not active.")
    if group.department_id is not None and faculty.department_id is not None and faculty.department_id != group.department_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Faculty member belongs to a different department.")

    existing_allocations = list(db.scalars(select(GuideAllocation).where(GuideAllocation.group_id == group.id)).all())
    current_primary = next((a for a in existing_allocations if a.is_primary), None)
    is_reassignment = current_primary is not None and current_primary.faculty_id != faculty.id
    if is_reassignment and (not payload.reason or not payload.reason.strip()):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A mandatory reason is required when reassigning a Faculty Guide.")

    if payload.is_primary:
        for allocation in existing_allocations:
            allocation.is_primary = False
        db.flush()
    existing = next((a for a in existing_allocations if a.faculty_id == faculty.id), None)
    if existing:
        existing.is_primary = payload.is_primary
        existing.approved_by_hod = False
        existing.assigned_by = current_user.id
        existing.reason = payload.reason
    else:
        db.add(GuideAllocation(group_id=group.id, faculty_id=faculty.id, assigned_by=current_user.id, reason=payload.reason, is_primary=payload.is_primary, approved_by_hod=False))

    action_label = "REASSIGNED" if is_reassignment else "ASSIGNED"
    db.add(GuideAssignmentHistory(group_id=group.id, faculty_id=faculty.id, assigned_by=current_user.id, action=action_label, reason=payload.reason))
    group.workflow_stage = "Guide Assigned"
    db.add(WorkflowEvent(group_id=group.id, actor_id=current_user.id, stage="Guide Assignment", action=f"GUIDE_{action_label}", comment=f"Assigned {faculty.full_name}" + (f" ({payload.reason})" if payload.reason else "")))
    _notify_user(db, faculty.id, "New Group Assigned", f"You have been assigned as Faculty Guide for group '{group.name}'.")
    _notify_group_members(db, group, "Faculty Guide Assigned", f"{faculty.full_name} has been assigned as your Faculty Guide.")
    record_audit(db, actor_id=current_user.id, action=f"GUIDE_{action_label}", target_type="group", target_id=str(group.id), new_value={"faculty_id": str(faculty.id), "is_primary": payload.is_primary, "reason": payload.reason})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/hod-decision", response_model=GroupPublic)
def hod_final_decision(
    group_id: uuid.UUID,
    payload: HodDecisionRequest,
    current_user: User = Depends(require_permission("projects.review")),
    db: Session = Depends(get_db),
) -> GroupPublic:
    if not user_has_role(db, current_user, "HOD"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only HOD can record final approval decisions.")
    group = _load_group_or_404(db, group_id)
    assert_department_scope(db, current_user, group.department_id)
    if payload.decision in {"REJECTED", "CHANGES_REQUESTED"} and (not payload.reason or not payload.reason.strip()):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A mandatory reason is required when rejecting or requesting changes.")

    now = _utcnow()
    selected = next((p for p in group.projects if p.id == group.selected_proposal_id or p.is_selected), None)
    if payload.decision == "APPROVED":
        if not selected or not (selected.guide_approved_by is not None or selected.guide_decision == "RECOMMENDED"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Faculty Guide confirmation/recommendation is required before HOD final approval.",
            )
        group.status = GroupStatus.APPROVED
        group.final_decision = "Approved"
        group.workflow_stage = "Completed"
        if selected:
            selected.status = ProjectStatus.APPROVED
            selected.hod_approved_by = current_user.id
            selected.hod_decision = "APPROVED"
            selected.hod_comment = payload.reason
            selected.hod_reviewed_at = now
    elif payload.decision == "REJECTED":
        group.status = GroupStatus.REJECTED
        group.final_decision = "Rejected"
        group.workflow_stage = "Completed"
        group.hod_decision_reason = payload.reason
        if selected:
            selected.hod_decision = "REJECTED"
            selected.hod_comment = payload.reason
            selected.hod_reviewed_at = now
    else:
        group.final_decision = "Changes Requested"
        group.workflow_stage = "Guide Review"
        group.hod_decision_reason = payload.reason
        if selected:
            selected.status = ProjectStatus.CHANGES_REQUESTED
            selected.hod_decision = "CHANGES_REQUESTED"
            selected.hod_comment = payload.reason
            selected.hod_reviewed_at = now

    db.add(WorkflowEvent(group_id=group.id, project_id=selected.id if selected else None, actor_id=current_user.id, stage="HOD Final Approval", action=payload.decision, comment=payload.reason))
    _notify_group_members(db, group, f"HOD Decision: {group.final_decision}", f"HOD recorded '{group.final_decision}' for group '{group.name}'." + (f" Reason: {payload.reason}" if payload.reason else ""))
    record_audit(db, actor_id=current_user.id, action=f"HOD_{payload.decision}", target_type="group", target_id=str(group.id), new_value={"final_decision": group.final_decision, "reason": payload.reason})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/guide/{allocation_id}/approve", response_model=GroupPublic)
def approve_guide_allocation(group_id: uuid.UUID, allocation_id: uuid.UUID, current_user: User = Depends(require_permission("guides.approve")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    assert_department_scope(db, current_user, group.department_id)
    alloc = db.get(GuideAllocation, allocation_id)
    if not alloc or alloc.group_id != group.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guide allocation not found.")
    old = {"approved_by_hod": alloc.approved_by_hod}
    alloc.approved_by_hod = True
    record_audit(db, actor_id=current_user.id, action="GUIDE_ALLOCATION_APPROVED", target_type="guide_allocation", target_id=str(alloc.id), old_value=old, new_value={"approved_by_hod": True})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/approve", response_model=GroupPublic)
def approve_group(group_id: uuid.UUID, current_user: User = Depends(require_permission("groups.approve")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    assert_department_scope(db, current_user, group.department_id)
    if group.status not in {GroupStatus.DRAFT, GroupStatus.SUBMITTED}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only draft or submitted groups can be approved.")
    old = {"status": group.status.value}
    group.status = GroupStatus.APPROVED
    group.final_decision = "Approved"
    record_audit(db, actor_id=current_user.id, action="GROUP_APPROVED", target_type="group", target_id=str(group.id), old_value=old, new_value={"status": group.status.value})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/reject", response_model=GroupPublic)
def reject_group(group_id: uuid.UUID, current_user: User = Depends(require_permission("groups.approve")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    assert_department_scope(db, current_user, group.department_id)
    if group.status not in {GroupStatus.DRAFT, GroupStatus.SUBMITTED}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only draft or submitted groups can be rejected.")
    old = {"status": group.status.value}
    group.status = GroupStatus.REJECTED
    group.final_decision = "Rejected"
    record_audit(db, actor_id=current_user.id, action="GROUP_REJECTED", target_type="group", target_id=str(group.id), old_value=old, new_value={"status": group.status.value})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))
