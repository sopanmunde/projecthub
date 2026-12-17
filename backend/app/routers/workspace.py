"""Workspace routers for milestones, submissions, reviews, marks pipeline, announcements, and analytics."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import (
    assert_department_scope,
    in_department_scope,
    get_current_user,
    get_primary_role_name,
    get_role_names,
    get_scoped_department_ids,
    get_user_primary_group,
    record_audit,
    require_permission,
    require_roles,
    user_belongs_to_group,
    user_has_role,
)
from app.models import (
    AcademicYear,
    Announcement,
    Attendance,
    Batch,
    Department,
    Evaluation,
    ExportLog,
    Feedback,
    Group,
    GroupMember,
    GroupStatus,
    GuideAllocation,
    MarksVisibility,
    MeetingLog,
    Milestone,
    Notification,
    NotificationStatus,
    PrincipalQuery,
    Project,
    ProjectStatus,
    Result,
    Review,
    ReviewRound,
    ReviewStatus,
    Role,
    RubricTemplate,
    Submission,
    Task,
    User,
    UserRoleAssignment,
)
from app.schemas import (
    AttendanceOut,
    AttendanceSubmitRequest,
    ExportLogCreateRequest,
    ExportLogOut,
    PrincipalQueryCreateRequest,
    PrincipalQueryOut,
    PrincipalQueryRespondRequest,
    ReviewRoundCreateRequest,
    ReviewRoundOut,
)
from app.rbac import GLOBAL_SCOPE_ROLES
from app.workspace_schemas import (
    AnalyticsOut,
    AnalyticsProjectRow,
    AnnouncementCreateIn,
    AnnouncementOut,
    CoordinatorAssignIn,
    CoordinatorBatchOut,
    DepartmentComparisonItem,
    EvaluationCreateIn,
    EvaluationEntryOut,
    FacultyOptionOut,
    FeedbackCreateIn,
    FeedbackOut,
    MarksActionIn,
    MeetingLogCreateIn,
    MeetingLogOut,
    MilestoneCreateIn,
    MilestoneOut,
    MilestoneUpdateIn,
    NextDeadlineSummary,
    NotificationOut,
    ProjectMarksOut,
    ReviewCreateIn,
    ReviewOut,
    ReviewUpdateIn,
    RubricTemplateIn,
    RubricTemplateOut,
    SubmissionCreateIn,
    SubmissionOut,
    SubmissionReviewIn,
    TaskCreateIn,
    TaskOut,
    TaskUpdateIn,
    WorkspaceOverviewOut,
)

router = APIRouter(prefix="/workspace", tags=["workspace"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _compute_grade(total: int, max_total: int = 100) -> str:
    pct = (total / max_total) * 100 if max_total > 0 else float(total)
    if pct >= 90:
        return "A+"
    if pct >= 80:
        return "A"
    if pct >= 70:
        return "B+"
    if pct >= 60:
        return "B"
    if pct >= 50:
        return "C"
    return "F"


def _status_str(val: object) -> str:
    return val.value if hasattr(val, "value") else str(val)


def _is_global(db: Session, user: User) -> bool:
    return user_has_role(db, user, *GLOBAL_SCOPE_ROLES)


def _can_access_group(db: Session, user: User, group: Group) -> bool:
    if _is_global(db, user):
        return True
    role_names = set(get_role_names(db, user))
    if role_names & {"HOD", "COORDINATOR"}:
        scoped = get_scoped_department_ids(db, user)
        return scoped is None or (group.department_id is not None and group.department_id in scoped)
    if "FACULTY" in role_names:
        is_assigned = any(a.faculty_id == user.id for a in group.guide_allocations)
        scoped = get_scoped_department_ids(db, user)
        in_dept = scoped is None or (group.department_id is not None and group.department_id in scoped)
        return is_assigned or in_dept
    return user_belongs_to_group(user, group)


def _load_accessible_projects(db: Session, user: User, project_id: uuid.UUID | None = None) -> list[Project]:
    stmt = (
        select(Project)
        .options(
            selectinload(Project.group).selectinload(Group.members).selectinload(GroupMember.user),
            selectinload(Project.group).selectinload(Group.guide_allocations),
            selectinload(Project.group).selectinload(Group.department),
            selectinload(Project.milestones).selectinload(Milestone.tasks),
        )
        .order_by(Project.created_at.desc())
    )
    if project_id:
        stmt = stmt.where(Project.id == project_id)
    projects = list(db.scalars(stmt).all())
    return [p for p in projects if p.group and _can_access_group(db, user, p.group)]


def _get_project_checked(db: Session, user: User, project_id: uuid.UUID) -> Project:
    matches = _load_accessible_projects(db, user, project_id=project_id)
    if not matches:
        existing = db.get(Project, project_id)
        if not existing:
            raise HTTPException(status_code=404, detail="Project not found.")
        raise HTTPException(status_code=403, detail="You do not have access to this project.")
    return matches[0]


def _user_names_map(db: Session) -> dict[uuid.UUID, str]:
    return {u.id: u.full_name for u in db.scalars(select(User)).all()}


def _serialize_milestone(m: Milestone, user_names: dict[uuid.UUID, str]) -> MilestoneOut:
    now = _utcnow()
    due = _ensure_utc(m.due_date)
    is_overdue = bool(due and due < now and m.status != "APPROVED")
    return MilestoneOut(
        id=m.id,
        project_id=m.project_id,
        project_title=m.project.title if m.project else "",
        group_id=m.project.group_id if m.project else uuid.UUID(int=0),
        group_name=m.project.group.name if m.project and m.project.group else "",
        title=m.title,
        description=m.description,
        due_date=m.due_date,
        status=m.status,
        is_overdue=is_overdue,
        approved_by=m.approved_by,
        approved_by_name=user_names.get(m.approved_by) if m.approved_by else None,
        review_notes=m.review_notes,
        created_at=m.created_at,
        tasks=[
            TaskOut(
                id=t.id,
                milestone_id=t.milestone_id,
                title=t.title,
                status=t.status,
                assigned_to=t.assigned_to,
                assigned_to_name=user_names.get(t.assigned_to) if t.assigned_to else None,
                due_date=t.due_date,
                notes=t.notes,
                created_at=t.created_at,
            )
            for t in sorted(m.tasks, key=lambda x: x.created_at)
        ],
    )


def _rubric_out(r: RubricTemplate, dept_names: dict[uuid.UUID, str]) -> RubricTemplateOut:
    crit = {str(k): int(v) for k, v in (r.criteria or {}).items()}
    return RubricTemplateOut(
        id=r.id,
        department_id=r.department_id,
        department_name=dept_names.get(r.department_id) if r.department_id else "All Departments",
        name=r.name,
        criteria=crit,
        max_total=sum(crit.values()),
        created_at=r.created_at,
    )


@router.get("/overview", response_model=WorkspaceOverviewOut)
def workspace_overview(
    current_user: User = Depends(require_permission("dashboard.read")),
    db: Session = Depends(get_db),
) -> WorkspaceOverviewOut:
    now = _utcnow()
    role_names = get_role_names(db, current_user)
    primary = get_primary_role_name(db, current_user)
    scoped_depts = get_scoped_department_ids(db, current_user)

    unread_notifications = int(
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == current_user.id,
                Notification.status == NotificationStatus.UNREAD,
            )
        )
        or 0
    )

    all_depts = list(db.scalars(select(Department).order_by(Department.name)).all())
    all_batches = list(db.scalars(select(Batch).options(selectinload(Batch.academic_year), selectinload(Batch.coordinator))).all())
    active_year = db.scalar(select(AcademicYear).where(AcademicYear.is_active.is_(True)))

    dept_name = None
    if current_user.department_id:
        d = next((x for x in all_depts if x.id == current_user.department_id), None)
        dept_name = f"{d.name} ({d.code})" if d else None

    batch_id = None
    batch_name = None
    coord_batch = next((b for b in all_batches if b.coordinator_id == current_user.id), None)
    if coord_batch:
        batch_id = coord_batch.id
        batch_name = coord_batch.name
    elif current_user.student_profile and current_user.student_profile.batch:
        batch_id = current_user.student_profile.batch.id
        batch_name = current_user.student_profile.batch.name
    elif scoped_depts:
        first_batch = next((b for b in all_batches if b.department_id in scoped_depts), None)
        if first_batch:
            batch_id = first_batch.id
            batch_name = first_batch.name

    # Role breakdown (Admin / Principal global counts)
    all_users = list(db.scalars(select(User).options(selectinload(User.role_assignments).selectinload(UserRoleAssignment.role))).all())
    if scoped_depts is not None:
        all_users = [u for u in all_users if u.department_id in scoped_depts]
    user_role_counts: dict[str, int] = {}
    for u in all_users:
        for ra in u.role_assignments:
            if ra.role:
                user_role_counts[ra.role.name] = user_role_counts.get(ra.role.name, 0) + 1

    # HOD mapping per department
    hod_assignments = list(
        db.scalars(
            select(UserRoleAssignment)
            .join(Role, Role.id == UserRoleAssignment.role_id)
            .options(selectinload(UserRoleAssignment.user))
            .where(Role.name == "HOD")
        ).all()
    )

    all_groups = list(
        db.scalars(
            select(Group).options(selectinload(Group.guide_allocations), selectinload(Group.members), selectinload(Group.projects))
        ).all()
    )
    all_projects = list(
        db.scalars(
            select(Project).options(selectinload(Project.group).selectinload(Group.guide_allocations), selectinload(Project.milestones).selectinload(Milestone.tasks))
        ).all()
    )
    all_results = list(db.scalars(select(Result)).all())
    results_by_project = {r.project_id: r for r in all_results}
    all_reviews = list(db.scalars(select(Review)).all())

    # Accessible slices for caller
    accessible_groups = [g for g in all_groups if _can_access_group(db, current_user, g)]
    accessible_projects = [p for p in all_projects if p.group and _can_access_group(db, current_user, p.group)]
    accessible_project_ids = {p.id for p in accessible_projects}

    projects_by_status: dict[str, int] = {}
    for p in accessible_projects:
        s = _status_str(p.status)
        projects_by_status[s] = projects_by_status.get(s, 0) + 1

    visible_depts = all_depts if scoped_depts is None else [d for d in all_depts if d.id in scoped_depts]
    departments_summary: list[DepartmentComparisonItem] = []
    for dept in visible_depts:
        d_groups = [g for g in all_groups if g.department_id == dept.id]
        d_projects = [p for p in all_projects if p.group and p.group.department_id == dept.id]
        stage_counts: dict[str, int] = {}
        overdue = 0
        locked = 0
        published = 0
        for p in d_projects:
            st = _status_str(p.status)
            stage_counts[st] = stage_counts.get(st, 0) + 1
            for ms in p.milestones:
                due = _ensure_utc(ms.due_date)
                if due and due < now and ms.status != "APPROVED":
                    overdue += 1
            res = results_by_project.get(p.id)
            if res:
                if res.locked_by_hod and not res.published_at:
                    locked += 1
                if res.published_at:
                    published += 1
        hod_names = sorted({a.user.full_name for a in hod_assignments if a.department_id == dept.id and a.user})
        departments_summary.append(
            DepartmentComparisonItem(
                id=dept.id,
                name=dept.name,
                code=dept.code,
                hod_names=hod_names,
                total_groups=len(d_groups),
                total_projects=len(d_projects),
                overdue_milestones=overdue,
                locked_results=locked,
                published_results=published,
                projects_by_stage=stage_counts,
            )
        )

    results_awaiting_publish = sum(1 for r in all_results if r.project_id in accessible_project_ids and r.locked_by_hod and r.published_at is None)
    marks_to_lock_count = sum(1 for r in all_results if r.project_id in accessible_project_ids and r.submitted_to_hod and not r.locked_by_hod)
    topics_to_approve_count = sum(1 for p in accessible_projects if _status_str(p.status) == "HOD_REVIEW")
    guides_to_approve_count = sum(1 for g in accessible_groups for a in g.guide_allocations if not a.approved_by_hod)
    groups_to_approve_count = sum(1 for g in accessible_groups if _status_str(g.status) in {"DRAFT", "SUBMITTED"})
    groups_without_guide_count = sum(1 for g in accessible_groups if len(g.guide_allocations) == 0)

    overdue_milestones_count = sum(
        1
        for p in accessible_projects
        for ms in p.milestones
        if (_ensure_utc(ms.due_date) is not None and _ensure_utc(ms.due_date) < now and ms.status != "APPROVED")
    )
    upcoming_reviews_count = sum(
        1
        for rv in all_reviews
        if rv.project_id in accessible_project_ids and _status_str(rv.status) == "SCHEDULED"
    )
    pending_review_approvals_count = sum(
        1
        for rv in all_reviews
        if rv.project_id in accessible_project_ids and not rv.approved_by_hod
    )

    # Faculty specific (assigned guide metrics)
    assigned_groups = [g for g in all_groups if any(a.faculty_id == current_user.id for a in g.guide_allocations)]
    assigned_group_ids = {g.id for g in assigned_groups}
    assigned_projects = [p for p in all_projects if p.group_id in assigned_group_ids]
    assigned_project_ids = {p.id for p in assigned_projects}
    subs_waiting = list(
        db.scalars(
            select(Submission).where(Submission.project_id.in_(assigned_project_ids or {uuid.UUID(int=0)}), Submission.status == "SUBMITTED")
        ).all()
    )
    faculty_waiting_proposals = sum(1 for p in assigned_projects if _status_str(p.status) in {"SUBMITTED", "UNDER_GUIDE_REVIEW"})
    faculty_waiting_milestones = sum(1 for p in assigned_projects for ms in p.milestones if ms.status == "SUBMITTED")
    faculty_waiting_review_count = faculty_waiting_proposals + max(faculty_waiting_milestones, len(subs_waiting))
    faculty_overdue_milestones_count = sum(
        1
        for p in assigned_projects
        for ms in p.milestones
        if (_ensure_utc(ms.due_date) is not None and _ensure_utc(ms.due_date) < now and ms.status != "APPROVED")
    )

    # Student specific metrics
    student_group = get_user_primary_group(db, current_user)
    student_project_status = None
    student_next_step = "Create or join a project group"
    student_open_tasks_count = 0
    student_next_deadline: NextDeadlineSummary | None = None
    if student_group:
        stu_projects = [p for p in all_projects if p.group_id == student_group.id]
        if stu_projects:
            latest = stu_projects[0]
            student_project_status = _status_str(latest.status)
            step_map = {
                "DRAFT": "Submit topic proposal for guide review",
                "CHANGES_REQUESTED": "Revise and resubmit topic proposal",
                "SUBMITTED": "Awaiting faculty guide review",
                "UNDER_GUIDE_REVIEW": "Awaiting guide feedback",
                "HOD_REVIEW": "Awaiting HOD topic approval",
                "APPROVED": "Complete milestones & submit deliverables",
                "IN_PROGRESS": "Upload milestone files & prepare review",
                "REVIEW_SCHEDULED": "Attend scheduled review presentation",
                "EVALUATED": "Marks compiled; awaiting HOD lock",
                "LOCKED": "Results locked; awaiting Principal publishing",
                "PUBLISHED": "Final marks & grades published",
            }
            student_next_step = step_map.get(student_project_status, "Continue project milestones")

            candidates: list[tuple[datetime, str, str]] = []
            for p in stu_projects:
                for ms in p.milestones:
                    if ms.status != "APPROVED":
                        due = _ensure_utc(ms.due_date)
                        if due:
                            candidates.append((due, ms.title, "MILESTONE"))
                    for t in ms.tasks:
                        if t.status != "DONE" and (t.assigned_to is None or t.assigned_to == current_user.id):
                            student_open_tasks_count += 1
                            tdue = _ensure_utc(t.due_date)
                            if tdue:
                                candidates.append((tdue, t.title, "TASK"))
                for rv in all_reviews:
                    if rv.project_id == p.id and _status_str(rv.status) == "SCHEDULED":
                        sd = _ensure_utc(rv.scheduled_at)
                        if sd:
                            candidates.append((sd, rv.title or "Scheduled Review", "REVIEW"))
            if candidates:
                candidates.sort(key=lambda item: item[0])
                soonest = candidates[0]
                student_next_deadline = NextDeadlineSummary(title=soonest[1], due_at=soonest[0], kind=soonest[2])
        else:
            student_next_step = "Create your group's topic proposal"

    active_batches_count = (
        len([b for b in all_batches if b.academic_year and b.academic_year.is_active])
        if scoped_depts is None
        else len([b for b in all_batches if b.department_id in scoped_depts and b.academic_year and b.academic_year.is_active])
    )

    return WorkspaceOverviewOut(
        user_id=current_user.id,
        full_name=current_user.full_name,
        primary_role=primary,
        roles=role_names,
        department_id=current_user.department_id,
        department_name=dept_name,
        batch_id=batch_id,
        batch_name=batch_name,
        unread_notifications=unread_notifications,
        user_role_counts=user_role_counts,
        total_users=len(all_users),
        total_departments=len(visible_depts),
        active_batches_count=active_batches_count,
        active_academic_year=active_year.name if active_year else None,
        total_projects=len(accessible_projects),
        projects_by_status=projects_by_status,
        results_awaiting_publish=results_awaiting_publish,
        marks_to_lock_count=marks_to_lock_count,
        topics_to_approve_count=topics_to_approve_count,
        guides_to_approve_count=guides_to_approve_count,
        overdue_milestones_count=overdue_milestones_count,
        groups_to_approve_count=groups_to_approve_count,
        groups_without_guide_count=groups_without_guide_count,
        upcoming_reviews_count=upcoming_reviews_count,
        pending_review_approvals_count=pending_review_approvals_count,
        faculty_my_groups_count=len(assigned_groups),
        faculty_waiting_review_count=faculty_waiting_review_count,
        faculty_overdue_milestones_count=faculty_overdue_milestones_count,
        student_project_status=student_project_status,
        student_next_step=student_next_step,
        student_open_tasks_count=student_open_tasks_count,
        student_next_deadline=student_next_deadline,
        departments_summary=departments_summary,
    )


# ---------------------------------------------------------------------------
# Milestones & Tasks
# ---------------------------------------------------------------------------


@router.get("/milestones", response_model=list[MilestoneOut])
def list_milestones(
    project_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_permission("milestones.read")),
    db: Session = Depends(get_db),
) -> list[MilestoneOut]:
    projects = _load_accessible_projects(db, current_user, project_id=project_id)
    names = _user_names_map(db)
    out: list[MilestoneOut] = []
    for p in projects:
        for ms in sorted(p.milestones, key=lambda x: x.created_at):
            out.append(_serialize_milestone(ms, names))
    return out


@router.post("/milestones", response_model=MilestoneOut, status_code=status.HTTP_201_CREATED)
def create_milestone(
    payload: MilestoneCreateIn,
    current_user: User = Depends(require_permission("milestones.manage")),
    db: Session = Depends(get_db),
) -> MilestoneOut:
    project = _get_project_checked(db, current_user, payload.project_id)
    ms = Milestone(
        project_id=project.id,
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        due_date=payload.due_date,
        status="PENDING",
    )
    db.add(ms)
    db.flush()
    record_audit(db, actor_id=current_user.id, action="MILESTONE_CREATE", target_type="milestone", target_id=str(ms.id), details=ms.title)
    db.commit()
    db.refresh(ms)
    return _serialize_milestone(db.scalar(select(Milestone).options(selectinload(Milestone.project).selectinload(Project.group), selectinload(Milestone.tasks)).where(Milestone.id == ms.id)), _user_names_map(db))


@router.patch("/milestones/{milestone_id}", response_model=MilestoneOut)
def update_milestone(
    milestone_id: uuid.UUID,
    payload: MilestoneUpdateIn,
    current_user: User = Depends(require_permission("milestones.manage")),
    db: Session = Depends(get_db),
) -> MilestoneOut:
    ms = db.scalar(
        select(Milestone)
        .options(selectinload(Milestone.project).selectinload(Project.group), selectinload(Milestone.tasks))
        .where(Milestone.id == milestone_id)
    )
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found.")
    _get_project_checked(db, current_user, ms.project_id)

    if payload.title is not None:
        ms.title = payload.title.strip()
    if payload.description is not None:
        ms.description = payload.description.strip()
    if payload.due_date is not None:
        ms.due_date = payload.due_date
    if payload.review_notes is not None:
        ms.review_notes = payload.review_notes.strip()
    if payload.status is not None:
        normalized = payload.status.upper()
        if normalized in {"APPROVED", "RETURNED"} and not user_has_role(db, current_user, "FACULTY", "HOD", "COORDINATOR"):
            raise HTTPException(status_code=403, detail="Only faculty or HOD can approve or return milestones.")
        ms.status = normalized
        if normalized == "APPROVED":
            ms.approved_by = current_user.id
    record_audit(db, actor_id=current_user.id, action="MILESTONE_UPDATE", target_type="milestone", target_id=str(ms.id), details=f"status={ms.status}")
    db.commit()
    return _serialize_milestone(db.scalar(select(Milestone).options(selectinload(Milestone.project).selectinload(Project.group), selectinload(Milestone.tasks)).where(Milestone.id == ms.id)), _user_names_map(db))


@router.post("/tasks", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreateIn,
    current_user: User = Depends(require_permission("milestones.manage")),
    db: Session = Depends(get_db),
) -> TaskOut:
    ms = db.get(Milestone, payload.milestone_id)
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found.")
    _get_project_checked(db, current_user, ms.project_id)
    task = Task(
        milestone_id=ms.id,
        title=payload.title.strip(),
        status="TODO",
        assigned_to=payload.assigned_to,
        due_date=payload.due_date,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    names = _user_names_map(db)
    return TaskOut(
        id=task.id,
        milestone_id=task.milestone_id,
        title=task.title,
        status=task.status,
        assigned_to=task.assigned_to,
        assigned_to_name=names.get(task.assigned_to) if task.assigned_to else None,
        due_date=task.due_date,
        notes=task.notes,
        created_at=task.created_at,
    )


@router.patch("/tasks/{task_id}", response_model=TaskOut)
def update_task(
    task_id: uuid.UUID,
    payload: TaskUpdateIn,
    current_user: User = Depends(require_permission("milestones.manage")),
    db: Session = Depends(get_db),
) -> TaskOut:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    ms = db.get(Milestone, task.milestone_id)
    if ms:
        _get_project_checked(db, current_user, ms.project_id)
    if payload.title is not None:
        task.title = payload.title.strip()
    if payload.status is not None:
        if payload.status.upper() not in {"TODO", "IN_PROGRESS", "DONE"}:
            raise HTTPException(status_code=422, detail="Invalid task status.")
        task.status = payload.status.upper()
    if payload.assigned_to is not None:
        task.assigned_to = payload.assigned_to
    if payload.due_date is not None:
        task.due_date = payload.due_date
    if payload.notes is not None:
        task.notes = payload.notes.strip()
    db.commit()
    db.refresh(task)
    names = _user_names_map(db)
    return TaskOut(
        id=task.id,
        milestone_id=task.milestone_id,
        title=task.title,
        status=task.status,
        assigned_to=task.assigned_to,
        assigned_to_name=names.get(task.assigned_to) if task.assigned_to else None,
        due_date=task.due_date,
        notes=task.notes,
        created_at=task.created_at,
    )


# ---------------------------------------------------------------------------
# Submissions & Version History
# ---------------------------------------------------------------------------


@router.get("/submissions", response_model=list[SubmissionOut])
def list_submissions(
    project_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_permission("submissions.read")),
    db: Session = Depends(get_db),
) -> list[SubmissionOut]:
    projects = _load_accessible_projects(db, current_user, project_id=project_id)
    proj_map = {p.id: p for p in projects}
    ms_map = {ms.id: ms.title for p in projects for ms in p.milestones}
    names = _user_names_map(db)
    rows = list(
        db.scalars(
            select(Submission)
            .where(Submission.project_id.in_(list(proj_map.keys()) or [uuid.UUID(int=0)]))
            .order_by(Submission.version.desc(), Submission.created_at.desc())
        ).all()
    )
    return [
        SubmissionOut(
            id=s.id,
            project_id=s.project_id,
            project_title=proj_map[s.project_id].title,
            group_id=proj_map[s.project_id].group_id,
            group_name=proj_map[s.project_id].group.name if proj_map[s.project_id].group else "",
            milestone_id=s.milestone_id,
            milestone_title=ms_map.get(s.milestone_id) if s.milestone_id else None,
            submitted_by=s.submitted_by,
            submitted_by_name=names.get(s.submitted_by),
            file_name=s.file_name,
            file_path=s.file_path,
            version=s.version,
            status=s.status,
            notes=s.notes,
            created_at=s.created_at,
        )
        for s in rows
    ]


@router.post("/submissions", response_model=SubmissionOut, status_code=status.HTTP_201_CREATED)
def create_submission(
    payload: SubmissionCreateIn,
    current_user: User = Depends(require_permission("submissions.manage")),
    db: Session = Depends(get_db),
) -> SubmissionOut:
    project = _get_project_checked(db, current_user, payload.project_id)
    group = project.group
    is_leader = group.leader_id == current_user.id or any(
        m.user_id == current_user.id and m.is_leader for m in group.members
    )
    if not is_leader:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the group leader can submit milestone files.",
        )

    stmt = select(func.max(Submission.version)).where(Submission.project_id == project.id)
    if payload.milestone_id:
        stmt = stmt.where(Submission.milestone_id == payload.milestone_id)
    max_ver = int(db.scalar(stmt) or 0)

    clean_name = payload.file_name.strip()
    sub = Submission(
        project_id=project.id,
        milestone_id=payload.milestone_id,
        submitted_by=current_user.id,
        file_name=clean_name,
        file_path=(payload.file_path or f"/uploads/{group.id}/{clean_name}").strip(),
        version=max_ver + 1,
        status="SUBMITTED",
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(sub)

    if payload.milestone_id:
        ms = db.get(Milestone, payload.milestone_id)
        if not ms or ms.project_id != project.id:
            raise HTTPException(status_code=400, detail="Milestone does not belong to this project.")
        if ms and ms.status in {"PENDING", "RETURNED"}:
            ms.status = "SUBMITTED"

    for alloc in group.guide_allocations:
        db.add(
            Notification(
                user_id=alloc.faculty_id,
                title=f"New Submission v{sub.version}: {group.name}",
                body=f"{clean_name} was submitted for {project.title}.",
                status=NotificationStatus.UNREAD,
            )
        )

    record_audit(
        db,
        actor_id=current_user.id,
        action="SUBMISSION_CREATE",
        target_type="submission",
        target_id=str(project.id),
        details=f"{clean_name} v{sub.version}",
    )
    db.commit()
    db.refresh(sub)
    ms_title = db.get(Milestone, sub.milestone_id).title if sub.milestone_id else None
    return SubmissionOut(
        id=sub.id,
        project_id=sub.project_id,
        project_title=project.title,
        group_id=group.id,
        group_name=group.name,
        milestone_id=sub.milestone_id,
        milestone_title=ms_title,
        submitted_by=sub.submitted_by,
        submitted_by_name=current_user.full_name,
        file_name=sub.file_name,
        file_path=sub.file_path,
        version=sub.version,
        status=sub.status,
        notes=sub.notes,
        created_at=sub.created_at,
    )


@router.patch("/submissions/{submission_id}", response_model=SubmissionOut)
def review_submission(
    submission_id: uuid.UUID,
    payload: SubmissionReviewIn,
    current_user: User = Depends(require_permission("projects.review")),
    db: Session = Depends(get_db),
) -> SubmissionOut:
    sub = db.get(Submission, submission_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found.")
    project = _get_project_checked(db, current_user, sub.project_id)
    normalized = payload.status.upper()
    if normalized not in {"APPROVED", "RETURNED"}:
        raise HTTPException(status_code=422, detail="Status must be APPROVED or RETURNED.")
    sub.status = normalized
    if payload.notes is not None:
        sub.notes = payload.notes.strip()
    if sub.milestone_id:
        ms = db.get(Milestone, sub.milestone_id)
        if ms:
            ms.status = normalized
            ms.review_notes = sub.notes
            if normalized == "APPROVED":
                ms.approved_by = current_user.id

    for member in project.group.members:
        db.add(
            Notification(
                user_id=member.user_id,
                title=f"Submission {normalized.title()}: {sub.file_name}",
                body=sub.notes or f"Your submission v{sub.version} has been {normalized.lower()}.",
                status=NotificationStatus.UNREAD,
            )
        )
    record_audit(db, actor_id=current_user.id, action="SUBMISSION_REVIEW", target_type="submission", target_id=str(sub.id), details=normalized)
    db.commit()
    db.refresh(sub)
    names = _user_names_map(db)
    ms_title = db.get(Milestone, sub.milestone_id).title if sub.milestone_id else None
    return SubmissionOut(
        id=sub.id,
        project_id=sub.project_id,
        project_title=project.title,
        group_id=project.group.id,
        group_name=project.group.name,
        milestone_id=sub.milestone_id,
        milestone_title=ms_title,
        submitted_by=sub.submitted_by,
        submitted_by_name=names.get(sub.submitted_by),
        file_name=sub.file_name,
        file_path=sub.file_path,
        version=sub.version,
        status=sub.status,
        notes=sub.notes,
        created_at=sub.created_at,
    )


# ---------------------------------------------------------------------------
# Batch Coordinators (HOD / Admin)
# ---------------------------------------------------------------------------


@router.get("/coordinators", response_model=list[CoordinatorBatchOut])
def list_coordinators(
    current_user: User = Depends(require_permission("batches.read")),
    db: Session = Depends(get_db),
) -> list[CoordinatorBatchOut]:
    scoped = get_scoped_department_ids(db, current_user)
    batches = list(
        db.scalars(
            select(Batch)
            .options(selectinload(Batch.department), selectinload(Batch.academic_year), selectinload(Batch.coordinator))
            .order_by(Batch.name)
        ).all()
    )
    if scoped is not None:
        batches = [b for b in batches if b.department_id in scoped]

    faculty_rows = list(
        db.scalars(
            select(UserRoleAssignment)
            .join(Role, Role.id == UserRoleAssignment.role_id)
            .options(selectinload(UserRoleAssignment.user))
            .where(Role.name.in_(["FACULTY", "COORDINATOR"]))
        ).all()
    )

    out: list[CoordinatorBatchOut] = []
    for b in batches:
        seen: set[uuid.UUID] = set()
        eligible: list[FacultyOptionOut] = []
        for fa in faculty_rows:
            if fa.user and fa.department_id == b.department_id and fa.user_id not in seen:
                seen.add(fa.user_id)
                eligible.append(FacultyOptionOut(id=fa.user.id, full_name=fa.user.full_name, email=fa.user.email))
        out.append(
            CoordinatorBatchOut(
                batch_id=b.id,
                batch_name=b.name,
                semester=b.semester,
                academic_year_name=b.academic_year.name if b.academic_year else "",
                department_id=b.department_id,
                department_name=b.department.name if b.department else "",
                coordinator_id=b.coordinator_id,
                coordinator_name=b.coordinator.full_name if b.coordinator else None,
                coordinator_email=b.coordinator.email if b.coordinator else None,
                eligible_faculty=sorted(eligible, key=lambda x: x.full_name),
            )
        )
    return out


@router.post("/coordinators/assign", response_model=CoordinatorBatchOut)
def assign_batch_coordinator(
    payload: CoordinatorAssignIn,
    current_user: User = Depends(require_roles("HOD", "ADMIN")),
    db: Session = Depends(get_db),
) -> CoordinatorBatchOut:
    batch = db.scalar(
        select(Batch)
        .options(selectinload(Batch.department), selectinload(Batch.academic_year), selectinload(Batch.coordinator))
        .where(Batch.id == payload.batch_id)
    )
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")
    assert_department_scope(db, current_user, batch.department_id)

    faculty = db.get(User, payload.coordinator_id)
    if not faculty:
        raise HTTPException(status_code=404, detail="Faculty user not found.")
    if faculty.department_id and faculty.department_id != batch.department_id:
        raise HTTPException(status_code=400, detail="Coordinator must belong to the batch department.")

    coord_role = db.scalar(select(Role).where(Role.name == "COORDINATOR"))
    if coord_role:
        existing_assign = db.scalar(
            select(UserRoleAssignment).where(
                UserRoleAssignment.user_id == faculty.id,
                UserRoleAssignment.role_id == coord_role.id,
                UserRoleAssignment.department_id == batch.department_id,
            )
        )
        if not existing_assign:
            db.add(
                UserRoleAssignment(
                    user_id=faculty.id,
                    role_id=coord_role.id,
                    department_id=batch.department_id,
                    is_primary=False,
                )
            )

    batch.coordinator_id = faculty.id
    db.add(
        Notification(
            user_id=faculty.id,
            title=f"Coordinator Appointment: {batch.name}",
            body=f"You have been appointed as project coordinator for batch {batch.name}.",
            status=NotificationStatus.UNREAD,
        )
    )
    record_audit(
        db,
        actor_id=current_user.id,
        action="COORDINATOR_ASSIGN",
        target_type="batch",
        target_id=str(batch.id),
        details=f"coordinator={faculty.email}",
    )
    db.commit()
    return next(item for item in list_coordinators(current_user=current_user, db=db) if item.batch_id == batch.id)


# ---------------------------------------------------------------------------
# Review Scheduler & HOD Schedule Approval
# ---------------------------------------------------------------------------


@router.get("/reviews", response_model=list[ReviewOut])
def list_reviews(
    current_user: User = Depends(require_permission("reviews.read")),
    db: Session = Depends(get_db),
) -> list[ReviewOut]:
    projects = _load_accessible_projects(db, current_user)
    proj_map = {p.id: p for p in projects}
    rows = list(
        db.scalars(
            select(Review)
            .where(Review.project_id.in_(list(proj_map.keys()) or [uuid.UUID(int=0)]))
            .order_by(Review.scheduled_at.asc().nulls_last(), Review.created_at.desc())
        ).all()
    )
    return [
        ReviewOut(
            id=r.id,
            project_id=r.project_id,
            project_title=proj_map[r.project_id].title,
            group_id=proj_map[r.project_id].group_id,
            group_name=proj_map[r.project_id].group.name if proj_map[r.project_id].group else "",
            department_id=proj_map[r.project_id].group.department_id if proj_map[r.project_id].group else None,
            title=r.title,
            scheduled_at=r.scheduled_at,
            panel=r.panel,
            room=r.room,
            status=_status_str(r.status),
            approved_by_hod=r.approved_by_hod,
            notes=r.notes,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def create_review_slot(
    payload: ReviewCreateIn,
    current_user: User = Depends(require_permission("reviews.manage")),
    db: Session = Depends(get_db),
) -> ReviewOut:
    project = _get_project_checked(db, current_user, payload.project_id)
    rev = Review(
        project_id=project.id,
        title=payload.title.strip(),
        scheduled_at=payload.scheduled_at,
        panel=payload.panel.strip(),
        room=payload.room.strip(),
        status=ReviewStatus.SCHEDULED,
        approved_by_hod=user_has_role(db, current_user, "HOD"),
        approved_by_id=current_user.id if user_has_role(db, current_user, "HOD") else None,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(rev)
    if project.status in {ProjectStatus.APPROVED, ProjectStatus.IN_PROGRESS}:
        project.status = ProjectStatus.REVIEW_SCHEDULED
    record_audit(db, actor_id=current_user.id, action="REVIEW_SCHEDULE", target_type="project", target_id=str(project.id), details=rev.title)
    db.commit()
    db.refresh(rev)
    return ReviewOut(
        id=rev.id,
        project_id=rev.project_id,
        project_title=project.title,
        group_id=project.group_id,
        group_name=project.group.name,
        department_id=project.group.department_id,
        title=rev.title,
        scheduled_at=rev.scheduled_at,
        panel=rev.panel,
        room=rev.room,
        status=_status_str(rev.status),
        approved_by_hod=rev.approved_by_hod,
        notes=rev.notes,
        created_at=rev.created_at,
    )


@router.patch("/reviews/{review_id}", response_model=ReviewOut)
def update_review_slot(
    review_id: uuid.UUID,
    payload: ReviewUpdateIn,
    current_user: User = Depends(require_permission("reviews.manage")),
    db: Session = Depends(get_db),
) -> ReviewOut:
    rev = db.get(Review, review_id)
    if not rev:
        raise HTTPException(status_code=404, detail="Review slot not found.")
    project = _get_project_checked(db, current_user, rev.project_id)
    if payload.title is not None:
        rev.title = payload.title.strip()
    if payload.scheduled_at is not None:
        rev.scheduled_at = payload.scheduled_at
    if payload.panel is not None:
        rev.panel = payload.panel.strip()
    if payload.room is not None:
        rev.room = payload.room.strip()
    if payload.notes is not None:
        rev.notes = payload.notes.strip()
    if payload.status is not None:
        try:
            rev.status = ReviewStatus(payload.status.upper())
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid review status.") from exc
    record_audit(db, actor_id=current_user.id, action="REVIEW_UPDATE", target_type="review", target_id=str(rev.id))
    db.commit()
    db.refresh(rev)
    return ReviewOut(
        id=rev.id,
        project_id=rev.project_id,
        project_title=project.title,
        group_id=project.group_id,
        group_name=project.group.name,
        department_id=project.group.department_id,
        title=rev.title,
        scheduled_at=rev.scheduled_at,
        panel=rev.panel,
        room=rev.room,
        status=_status_str(rev.status),
        approved_by_hod=rev.approved_by_hod,
        notes=rev.notes,
        created_at=rev.created_at,
    )


@router.post("/reviews/{review_id}/approve", response_model=ReviewOut)
def approve_review_schedule(
    review_id: uuid.UUID,
    current_user: User = Depends(require_roles("HOD", "ADMIN")),
    db: Session = Depends(get_db),
) -> ReviewOut:
    rev = db.get(Review, review_id)
    if not rev:
        raise HTTPException(status_code=404, detail="Review slot not found.")
    project = _get_project_checked(db, current_user, rev.project_id)
    rev.approved_by_hod = True
    rev.approved_by_id = current_user.id
    for member in project.group.members:
        db.add(
            Notification(
                user_id=member.user_id,
                title=f"Review Schedule Confirmed: {rev.title or 'Project Review'}",
                body=f"Panel: {rev.panel or 'TBA'} | Room: {rev.room or 'TBA'}",
                status=NotificationStatus.UNREAD,
            )
        )
    record_audit(db, actor_id=current_user.id, action="REVIEW_APPROVE", target_type="review", target_id=str(rev.id))
    db.commit()
    db.refresh(rev)
    return ReviewOut(
        id=rev.id,
        project_id=rev.project_id,
        project_title=project.title,
        group_id=project.group_id,
        group_name=project.group.name,
        department_id=project.group.department_id,
        title=rev.title,
        scheduled_at=rev.scheduled_at,
        panel=rev.panel,
        room=rev.room,
        status=_status_str(rev.status),
        approved_by_hod=rev.approved_by_hod,
        notes=rev.notes,
        created_at=rev.created_at,
    )


@router.post("/reviews/{review_id}/notify")
def notify_review_group(
    review_id: uuid.UUID,
    current_user: User = Depends(require_permission("reviews.manage")),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    rev = db.get(Review, review_id)
    if not rev:
        raise HTTPException(status_code=404, detail="Review slot not found.")
    project = _get_project_checked(db, current_user, rev.project_id)
    when_txt = rev.scheduled_at.strftime("%Y-%m-%d %H:%M UTC") if rev.scheduled_at else "TBA"
    count = 0
    for member in project.group.members:
        db.add(
            Notification(
                user_id=member.user_id,
                title=f"Review Notification: {rev.title or 'Review Slot'}",
                body=f"Scheduled on {when_txt} in room {rev.room or 'TBA'} with panel {rev.panel or 'TBA'}.",
                status=NotificationStatus.UNREAD,
            )
        )
        count += 1
    db.commit()
    return {"notified": count}


# ---------------------------------------------------------------------------
# Rubric Templates & Marks / Evaluations / Result Publishing
# ---------------------------------------------------------------------------


@router.get("/rubrics", response_model=list[RubricTemplateOut])
def list_rubrics(
    current_user: User = Depends(require_permission("rubrics.read")),
    db: Session = Depends(get_db),
) -> list[RubricTemplateOut]:
    scoped = get_scoped_department_ids(db, current_user)
    dept_names = {d.id: f"{d.name} ({d.code})" for d in db.scalars(select(Department)).all()}
    rows = list(db.scalars(select(RubricTemplate).order_by(RubricTemplate.created_at.desc())).all())
    if scoped is not None:
        rows = [r for r in rows if r.department_id is None or r.department_id in scoped]
    return [_rubric_out(r, dept_names) for r in rows]


@router.post("/rubrics", response_model=RubricTemplateOut, status_code=status.HTTP_201_CREATED)
def create_rubric(
    payload: RubricTemplateIn,
    current_user: User = Depends(require_permission("rubrics.manage")),
    db: Session = Depends(get_db),
) -> RubricTemplateOut:
    if payload.department_id and not _is_global(db, current_user):
        assert_department_scope(db, current_user, payload.department_id)
    clean_criteria = {k.strip(): max(1, int(v)) for k, v in payload.criteria.items() if k.strip()}
    if not clean_criteria:
        raise HTTPException(status_code=422, detail="At least one rubric criterion is required.")
    rubric = RubricTemplate(department_id=payload.department_id, name=payload.name.strip(), criteria=clean_criteria)
    db.add(rubric)
    db.flush()
    record_audit(db, actor_id=current_user.id, action="RUBRIC_CREATE", target_type="rubric", target_id=str(rubric.id), details=rubric.name)
    db.commit()
    db.refresh(rubric)
    dept_names = {d.id: f"{d.name} ({d.code})" for d in db.scalars(select(Department)).all()}
    return _rubric_out(rubric, dept_names)


@router.patch("/rubrics/{rubric_id}", response_model=RubricTemplateOut)
def update_rubric(
    rubric_id: uuid.UUID,
    payload: RubricTemplateIn,
    current_user: User = Depends(require_permission("rubrics.manage")),
    db: Session = Depends(get_db),
) -> RubricTemplateOut:
    rubric = db.get(RubricTemplate, rubric_id)
    if not rubric:
        raise HTTPException(status_code=404, detail="Rubric template not found.")
    if rubric.department_id and not _is_global(db, current_user):
        assert_department_scope(db, current_user, rubric.department_id)
    rubric.department_id = payload.department_id
    rubric.name = payload.name.strip()
    rubric.criteria = {k.strip(): max(1, int(v)) for k, v in payload.criteria.items() if k.strip()}
    record_audit(db, actor_id=current_user.id, action="RUBRIC_UPDATE", target_type="rubric", target_id=str(rubric.id), details=rubric.name)
    db.commit()
    db.refresh(rubric)
    dept_names = {d.id: f"{d.name} ({d.code})" for d in db.scalars(select(Department)).all()}
    return _rubric_out(rubric, dept_names)


@router.delete("/rubrics/{rubric_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rubric(
    rubric_id: uuid.UUID,
    current_user: User = Depends(require_permission("rubrics.manage")),
    db: Session = Depends(get_db),
) -> None:
    rubric = db.get(RubricTemplate, rubric_id)
    if not rubric:
        raise HTTPException(status_code=404, detail="Rubric template not found.")
    if rubric.department_id and not _is_global(db, current_user):
        assert_department_scope(db, current_user, rubric.department_id)
    record_audit(db, actor_id=current_user.id, action="RUBRIC_DELETE", target_type="rubric", target_id=str(rubric.id), details=rubric.name)
    db.delete(rubric)
    db.commit()


@router.get("/marks", response_model=list[ProjectMarksOut])
def list_marks(
    current_user: User = Depends(require_permission("marks.read")),
    db: Session = Depends(get_db),
) -> list[ProjectMarksOut]:
    projects = _load_accessible_projects(db, current_user)
    proj_ids = [p.id for p in projects]
    names = _user_names_map(db)
    dept_names = {d.id: f"{d.name} ({d.code})" for d in db.scalars(select(Department)).all()}
    rubrics = list(db.scalars(select(RubricTemplate).order_by(RubricTemplate.created_at.asc())).all())
    reviews = list(db.scalars(select(Review).where(Review.project_id.in_(proj_ids or [uuid.UUID(int=0)]))).all())
    evaluations = list(db.scalars(select(Evaluation)).all())
    results = {r.project_id: r for r in db.scalars(select(Result).where(Result.project_id.in_(proj_ids or [uuid.UUID(int=0)]))).all()}

    role_set = set(get_role_names(db, current_user))
    is_only_student = role_set == {"STUDENT"}
    vis_rows = list(db.scalars(select(MarksVisibility)).all())
    vis_by_dept = {v.department_id: v.is_visible for v in vis_rows}

    reviews_by_proj: dict[uuid.UUID, list[Review]] = {}
    for rv in reviews:
        reviews_by_proj.setdefault(rv.project_id, []).append(rv)

    evals_by_review: dict[uuid.UUID, list[Evaluation]] = {}
    for ev in evaluations:
        evals_by_review.setdefault(ev.review_id, []).append(ev)

    out: list[ProjectMarksOut] = []
    for p in projects:
        dept_id = p.group.department_id if p.group else None
        rubric = next((r for r in rubrics if r.department_id == dept_id), next((r for r in rubrics if r.department_id is None), None))
        proj_evals: list[Evaluation] = []
        for rv in reviews_by_proj.get(p.id, []):
            proj_evals.extend(evals_by_review.get(rv.id, []))
        res = results.get(p.id)
        dept_vis = vis_by_dept.get(dept_id, vis_by_dept.get(None, None))
        if not is_only_student:
            marks_visible = True
        elif dept_vis is not None:
            marks_visible = bool(dept_vis and res and res.published_at is not None) if res and res.published_at else bool(dept_vis)
        else:
            marks_visible = bool(res and res.published_at is not None)
        out.append(
            ProjectMarksOut(
                project_id=p.id,
                project_title=p.title,
                group_id=p.group_id,
                group_name=p.group.name if p.group else "",
                department_id=dept_id,
                department_name=dept_names.get(dept_id) if dept_id else None,
                project_status=_status_str(p.status),
                rubric=_rubric_out(rubric, dept_names) if rubric else None,
                evaluations=(
                    [
                        EvaluationEntryOut(
                            id=e.id,
                            review_id=e.review_id,
                            evaluator_id=e.evaluator_id,
                            evaluator_name=names.get(e.evaluator_id),
                            rubric_id=e.rubric_id,
                            marks={str(k): int(v) for k, v in (e.marks or {}).items()},
                            total=e.total,
                            created_at=e.created_at,
                        )
                        for e in proj_evals
                    ]
                    if marks_visible
                    else []
                ),
                total_marks=(res.total_marks if res else None) if marks_visible else None,
                grade=(res.grade if res else None) if marks_visible else None,
                submitted_to_hod=res.submitted_to_hod if res else False,
                locked_by_hod=res.locked_by_hod if res else False,
                remarks=(res.remarks if res else None) if marks_visible else None,
                published_at=res.published_at if res else None,
                marks_visible=marks_visible,
            )
        )
    return out


@router.post("/evaluations", response_model=ProjectMarksOut)
def submit_evaluation(
    payload: EvaluationCreateIn,
    current_user: User = Depends(require_permission("marks.manage")),
    db: Session = Depends(get_db),
) -> ProjectMarksOut:
    project = _get_project_checked(db, current_user, payload.project_id)
    res = db.scalar(select(Result).where(Result.project_id == project.id))
    if res and res.locked_by_hod:
        raise HTTPException(status_code=409, detail="Marks are already locked by HOD and cannot be edited.")

    review: Review | None = db.get(Review, payload.review_id) if payload.review_id else None
    if not review:
        review = db.scalar(select(Review).where(Review.project_id == project.id).order_by(Review.created_at.desc()))
    if not review:
        review = Review(
            project_id=project.id,
            title="Rubric Evaluation",
            scheduled_at=_utcnow(),
            panel=current_user.full_name,
            room="Department Panel",
            status=ReviewStatus.COMPLETED,
            approved_by_hod=True,
        )
        db.add(review)
        db.flush()

    rubric = db.get(RubricTemplate, payload.rubric_id) if payload.rubric_id else None
    if not rubric and project.group and project.group.department_id:
        rubric = db.scalar(select(RubricTemplate).where(RubricTemplate.department_id == project.group.department_id))

    clean_marks = {k.strip(): max(0, int(v)) for k, v in payload.marks.items()}
    total = sum(clean_marks.values())
    max_total = sum(int(v) for v in rubric.criteria.values()) if rubric and rubric.criteria else 100

    existing_eval = db.scalar(
        select(Evaluation).where(Evaluation.review_id == review.id, Evaluation.evaluator_id == current_user.id)
    )
    if existing_eval:
        existing_eval.marks = clean_marks
        existing_eval.total = total
        existing_eval.rubric_id = rubric.id if rubric else existing_eval.rubric_id
    else:
        db.add(
            Evaluation(
                review_id=review.id,
                evaluator_id=current_user.id,
                rubric_id=rubric.id if rubric else None,
                marks=clean_marks,
                total=total,
            )
        )
    review.status = ReviewStatus.COMPLETED

    db.flush()
    all_proj_evals = list(
        db.scalars(
            select(Evaluation)
            .join(Review, Review.id == Evaluation.review_id)
            .where(Review.project_id == project.id)
        ).all()
    )
    avg_total = round(sum(e.total for e in all_proj_evals) / max(1, len(all_proj_evals)))
    grade = _compute_grade(avg_total, max_total)

    if res:
        res.total_marks = avg_total
        res.grade = grade
        if payload.remarks:
            res.remarks = payload.remarks.strip()
    else:
        db.add(
            Result(
                project_id=project.id,
                total_marks=avg_total,
                grade=grade,
                submitted_to_hod=False,
                locked_by_hod=False,
                remarks=payload.remarks.strip() if payload.remarks else None,
            )
        )
    if project.status in {ProjectStatus.APPROVED, ProjectStatus.IN_PROGRESS, ProjectStatus.REVIEW_SCHEDULED}:
        project.status = ProjectStatus.EVALUATED

    record_audit(db, actor_id=current_user.id, action="EVALUATION_RECORD", target_type="project", target_id=str(project.id), details=f"total={avg_total}")
    db.commit()
    return next(item for item in list_marks(current_user=current_user, db=db) if item.project_id == project.id)


@router.post("/marks/{project_id}/compile", response_model=ProjectMarksOut)
def compile_marks_to_hod(
    project_id: uuid.UUID,
    payload: MarksActionIn | None = None,
    current_user: User = Depends(require_permission("marks.manage")),
    db: Session = Depends(get_db),
) -> ProjectMarksOut:
    project = _get_project_checked(db, current_user, project_id)
    res = db.scalar(select(Result).where(Result.project_id == project.id))
    if not res:
        raise HTTPException(status_code=409, detail="Enter faculty evaluation marks before sending to HOD.")
    if res.locked_by_hod:
        raise HTTPException(status_code=409, detail="Marks are already locked by HOD.")
    res.submitted_to_hod = True
    if payload and payload.remarks:
        res.remarks = payload.remarks.strip()
    record_audit(db, actor_id=current_user.id, action="MARKS_COMPILE_TO_HOD", target_type="project", target_id=str(project.id))
    db.commit()
    return next(item for item in list_marks(current_user=current_user, db=db) if item.project_id == project.id)


@router.post("/marks/{project_id}/lock", response_model=ProjectMarksOut)
def lock_marks_for_principal(
    project_id: uuid.UUID,
    payload: MarksActionIn | None = None,
    current_user: User = Depends(require_permission("marks.lock")),
    db: Session = Depends(get_db),
) -> ProjectMarksOut:
    project = _get_project_checked(db, current_user, project_id)
    res = db.scalar(select(Result).where(Result.project_id == project.id))
    if not res:
        raise HTTPException(status_code=409, detail="No compiled marks found for this project.")
    res.submitted_to_hod = True
    res.locked_by_hod = True
    if payload and payload.remarks:
        res.remarks = payload.remarks.strip()
    project.status = ProjectStatus.LOCKED
    record_audit(db, actor_id=current_user.id, action="MARKS_LOCK", target_type="project", target_id=str(project.id), details=f"total={res.total_marks}")
    db.commit()
    return next(item for item in list_marks(current_user=current_user, db=db) if item.project_id == project.id)


@router.post("/marks/{project_id}/publish", response_model=ProjectMarksOut)
def publish_marks_result(
    project_id: uuid.UUID,
    payload: MarksActionIn | None = None,
    current_user: User = Depends(require_permission("marks.publish")),
    db: Session = Depends(get_db),
) -> ProjectMarksOut:
    project = _get_project_checked(db, current_user, project_id)
    res = db.scalar(select(Result).where(Result.project_id == project.id))
    if not res or not res.locked_by_hod:
        raise HTTPException(status_code=409, detail="Marks must be locked by HOD before Principal publication.")
    if res.published_at is not None:
        raise HTTPException(status_code=409, detail="Results are already published.")
    res.published_by = current_user.id
    res.published_at = _utcnow()
    if payload and payload.remarks:
        res.remarks = payload.remarks.strip()
    project.status = ProjectStatus.PUBLISHED
    for member in project.group.members:
        db.add(
            Notification(
                user_id=member.user_id,
                title=f"Final Result Published: {project.title}",
                body=f"Score: {res.total_marks}/100 (Grade {res.grade or 'N/A'}) approved and published by Principal.",
                status=NotificationStatus.UNREAD,
            )
        )
    record_audit(db, actor_id=current_user.id, action="MARKS_PUBLISH", target_type="project", target_id=str(project.id), details=f"grade={res.grade}")
    db.commit()
    return next(item for item in list_marks(current_user=current_user, db=db) if item.project_id == project.id)


# ---------------------------------------------------------------------------
# Feedback & Meeting Logs
# ---------------------------------------------------------------------------


@router.get("/feedback", response_model=list[FeedbackOut])
def list_feedback(
    project_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_permission("projects.read")),
    db: Session = Depends(get_db),
) -> list[FeedbackOut]:
    projects = _load_accessible_projects(db, current_user, project_id=project_id)
    proj_map = {p.id: p for p in projects}
    names = _user_names_map(db)
    rows = list(
        db.scalars(
            select(Feedback)
            .where(Feedback.project_id.in_(list(proj_map.keys()) or [uuid.UUID(int=0)]))
            .order_by(Feedback.created_at.desc())
        ).all()
    )
    return [
        FeedbackOut(
            id=f.id,
            project_id=f.project_id,
            project_title=proj_map[f.project_id].title,
            group_name=proj_map[f.project_id].group.name if proj_map[f.project_id].group else "",
            author_id=f.author_id,
            author_name=names.get(f.author_id),
            message=f.message,
            created_at=f.created_at,
        )
        for f in rows
    ]


@router.post("/feedback", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def create_feedback(
    payload: FeedbackCreateIn,
    current_user: User = Depends(require_permission("projects.review")),
    db: Session = Depends(get_db),
) -> FeedbackOut:
    project = _get_project_checked(db, current_user, payload.project_id)
    fb = Feedback(project_id=project.id, author_id=current_user.id, message=payload.message.strip())
    db.add(fb)
    for member in project.group.members:
        db.add(
            Notification(
                user_id=member.user_id,
                title=f"Guide Feedback: {project.title}",
                body=fb.message[:180],
                status=NotificationStatus.UNREAD,
            )
        )
    db.commit()
    db.refresh(fb)
    return FeedbackOut(
        id=fb.id,
        project_id=fb.project_id,
        project_title=project.title,
        group_name=project.group.name,
        author_id=fb.author_id,
        author_name=current_user.full_name,
        message=fb.message,
        created_at=fb.created_at,
    )


@router.get("/meetings", response_model=list[MeetingLogOut])
def list_meetings(
    project_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_permission("projects.read")),
    db: Session = Depends(get_db),
) -> list[MeetingLogOut]:
    projects = _load_accessible_projects(db, current_user, project_id=project_id)
    proj_map = {p.id: p for p in projects}
    names = _user_names_map(db)
    rows = list(
        db.scalars(
            select(MeetingLog)
            .where(MeetingLog.project_id.in_(list(proj_map.keys()) or [uuid.UUID(int=0)]))
            .order_by(MeetingLog.meeting_date.desc())
        ).all()
    )
    return [
        MeetingLogOut(
            id=m.id,
            project_id=m.project_id,
            project_title=proj_map[m.project_id].title,
            group_id=m.group_id,
            group_name=proj_map[m.project_id].group.name if proj_map[m.project_id].group else "",
            faculty_id=m.faculty_id,
            faculty_name=names.get(m.faculty_id),
            meeting_date=m.meeting_date,
            summary=m.summary,
            action_items=m.action_items,
            created_at=m.created_at,
        )
        for m in rows
    ]


@router.post("/meetings", response_model=MeetingLogOut, status_code=status.HTTP_201_CREATED)
def create_meeting_log(
    payload: MeetingLogCreateIn,
    current_user: User = Depends(require_permission("marks.manage")),
    db: Session = Depends(get_db),
) -> MeetingLogOut:
    project = _get_project_checked(db, current_user, payload.project_id)
    log = MeetingLog(
        project_id=project.id,
        group_id=project.group_id,
        faculty_id=current_user.id,
        meeting_date=payload.meeting_date or _utcnow(),
        summary=payload.summary.strip(),
        action_items=payload.action_items.strip() if payload.action_items else None,
    )
    db.add(log)
    for member in project.group.members:
        db.add(
            Notification(
                user_id=member.user_id,
                title=f"Meeting Logged: {project.group.name}",
                body=log.summary[:180],
                status=NotificationStatus.UNREAD,
            )
        )
    db.commit()
    db.refresh(log)
    return MeetingLogOut(
        id=log.id,
        project_id=log.project_id,
        project_title=project.title,
        group_id=log.group_id,
        group_name=project.group.name,
        faculty_id=log.faculty_id,
        faculty_name=current_user.full_name,
        meeting_date=log.meeting_date,
        summary=log.summary,
        action_items=log.action_items,
        created_at=log.created_at,
    )


# ---------------------------------------------------------------------------
# Announcements, Notifications & Analytics
# ---------------------------------------------------------------------------


@router.get("/announcements", response_model=list[AnnouncementOut])
def list_announcements(
    current_user: User = Depends(require_permission("announcements.read")),
    db: Session = Depends(get_db),
) -> list[AnnouncementOut]:
    scoped = get_scoped_department_ids(db, current_user)
    names = _user_names_map(db)
    dept_names = {d.id: d.name for d in db.scalars(select(Department)).all()}
    batch_names = {b.id: b.name for b in db.scalars(select(Batch)).all()}
    rows = list(db.scalars(select(Announcement).order_by(Announcement.created_at.desc())).all())
    if scoped is not None:
        rows = [a for a in rows if a.scope == "COLLEGE" or a.department_id is None or a.department_id in scoped]
    return [
        AnnouncementOut(
            id=a.id,
            author_id=a.author_id,
            author_name=names.get(a.author_id) if a.author_id else "System",
            title=a.title,
            body=a.body,
            scope=a.scope,
            department_id=a.department_id,
            department_name=dept_names.get(a.department_id) if a.department_id else None,
            batch_id=a.batch_id,
            batch_name=batch_names.get(a.batch_id) if a.batch_id else None,
            created_at=a.created_at,
        )
        for a in rows
    ]


@router.post("/announcements", response_model=AnnouncementOut, status_code=status.HTTP_201_CREATED)
def create_announcement(
    payload: AnnouncementCreateIn,
    current_user: User = Depends(require_permission("announcements.manage")),
    db: Session = Depends(get_db),
) -> AnnouncementOut:
    scope = payload.scope.upper()
    if scope == "COLLEGE" and not _is_global(db, current_user):
        scope = "DEPARTMENT"
    dept_id = payload.department_id or current_user.department_id
    ann = Announcement(
        author_id=current_user.id,
        title=payload.title.strip(),
        body=payload.body.strip(),
        scope=scope,
        department_id=None if scope == "COLLEGE" else dept_id,
        batch_id=payload.batch_id if scope == "BATCH" else None,
    )
    db.add(ann)
    db.flush()

    recipients_stmt = select(User).where(User.id != current_user.id)
    if ann.department_id is not None:
        recipients_stmt = recipients_stmt.where(User.department_id == ann.department_id)
    for recipient in db.scalars(recipients_stmt.limit(50)).all():
        db.add(Notification(user_id=recipient.id, title=ann.title, body=ann.body[:180], status=NotificationStatus.UNREAD))

    record_audit(db, actor_id=current_user.id, action="ANNOUNCEMENT_CREATE", target_type="announcement", target_id=str(ann.id), details=ann.title)
    db.commit()
    db.refresh(ann)
    dept_names = {d.id: d.name for d in db.scalars(select(Department)).all()}
    batch_names = {b.id: b.name for b in db.scalars(select(Batch)).all()}
    return AnnouncementOut(
        id=ann.id,
        author_id=ann.author_id,
        author_name=current_user.full_name,
        title=ann.title,
        body=ann.body,
        scope=ann.scope,
        department_id=ann.department_id,
        department_name=dept_names.get(ann.department_id) if ann.department_id else None,
        batch_id=ann.batch_id,
        batch_name=batch_names.get(ann.batch_id) if ann.batch_id else None,
        created_at=ann.created_at,
    )


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NotificationOut]:
    rows = list(
        db.scalars(
            select(Notification)
            .where(Notification.user_id == current_user.id)
            .order_by(Notification.created_at.desc())
            .limit(40)
        ).all()
    )
    return [
        NotificationOut(
            id=n.id,
            title=n.title,
            body=n.body,
            status=_status_str(n.status),
            created_at=n.created_at,
        )
        for n in rows
    ]


@router.patch("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationOut:
    notif = db.get(Notification, notification_id)
    if not notif or notif.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.status = NotificationStatus.READ
    db.commit()
    return NotificationOut(id=notif.id, title=notif.title, body=notif.body, status=_status_str(notif.status), created_at=notif.created_at)


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    rows = list(
        db.scalars(
            select(Notification).where(
                Notification.user_id == current_user.id,
                Notification.status == NotificationStatus.UNREAD,
            )
        ).all()
    )
    for row in rows:
        row.status = NotificationStatus.READ
    db.commit()
    return {"marked_read": len(rows)}


@router.get("/analytics", response_model=AnalyticsOut)
def get_analytics(
    current_user: User = Depends(require_permission("reports.read")),
    db: Session = Depends(get_db),
) -> AnalyticsOut:
    overview = workspace_overview(current_user=current_user, db=db)
    projects = _load_accessible_projects(db, current_user)
    proj_ids = [p.id for p in projects]
    dept_names = {d.id: f"{d.name} ({d.code})" for d in db.scalars(select(Department)).all()}
    results = {r.project_id: r for r in db.scalars(select(Result).where(Result.project_id.in_(proj_ids or [uuid.UUID(int=0)]))).all()}

    role_set = set(get_role_names(db, current_user))
    is_only_student = role_set == {"STUDENT"}

    rows: list[AnalyticsProjectRow] = []
    scored: list[int] = []
    passed = 0
    published_count = 0
    locked_count = 0
    for p in projects:
        res = results.get(p.id)
        visible = (not is_only_student) or bool(res and res.published_at is not None)
        if res:
            if res.published_at:
                published_count += 1
            if res.locked_by_hod and not res.published_at:
                locked_count += 1
            if visible:
                scored.append(res.total_marks)
                if res.total_marks >= 50:
                    passed += 1
        rows.append(
            AnalyticsProjectRow(
                project_id=p.id,
                title=p.title,
                group_name=p.group.name if p.group else "",
                department_name=dept_names.get(p.group.department_id) if p.group and p.group.department_id else None,
                status=_status_str(p.status),
                total_marks=(res.total_marks if res else None) if visible else None,
                grade=(res.grade if res else None) if visible else None,
                locked_by_hod=res.locked_by_hod if res else False,
                published_at=res.published_at if res else None,
            )
        )

    avg_marks = round(sum(scored) / len(scored), 1) if scored else 0.0
    pass_rate = round((passed / len(scored)) * 100, 1) if scored else 0.0

    return AnalyticsOut(
        total_projects=len(projects),
        published_count=published_count,
        locked_count=locked_count,
        average_marks=avg_marks,
        pass_rate=pass_rate,
        status_breakdown=overview.projects_by_status,
        department_metrics=overview.departments_summary,
        rows=rows,
    )


# ---------------------------------------------------------------------------
# Review Rounds, Individual Attendance, Principal Queries, Export Logs
# ---------------------------------------------------------------------------


@router.get("/review-rounds", response_model=list[ReviewRoundOut])
def list_review_rounds(
    current_user: User = Depends(require_permission("reviews.read")),
    db: Session = Depends(get_db),
) -> list[ReviewRoundOut]:
    scoped_depts = get_scoped_department_ids(db, current_user)
    stmt = select(ReviewRound).order_by(ReviewRound.round_number.asc(), ReviewRound.created_at.desc())
    if scoped_depts is not None:
        stmt = stmt.where((ReviewRound.department_id.in_(scoped_depts)) | (ReviewRound.department_id.is_(None)))
    rows = list(db.scalars(stmt).all())
    return [ReviewRoundOut.model_validate(r) for r in rows]


@router.post("/review-rounds", response_model=ReviewRoundOut, status_code=status.HTTP_201_CREATED)
def create_review_round(
    payload: ReviewRoundCreateRequest,
    current_user: User = Depends(require_permission("reviews.manage")),
    db: Session = Depends(get_db),
) -> ReviewRoundOut:
    dept_id = payload.department_id or current_user.department_id
    if dept_id:
        assert_department_scope(db, current_user, dept_id)
    rr = ReviewRound(
        name=payload.name.strip(),
        round_number=payload.round_number,
        department_id=dept_id,
        academic_year_id=payload.academic_year_id,
        max_marks=payload.max_marks,
        start_date=payload.start_date,
        end_date=payload.end_date,
        instructions=payload.instructions.strip() if payload.instructions else None,
        created_by=current_user.id,
    )
    db.add(rr)
    record_audit(db, actor_id=current_user.id, action="REVIEW_ROUND_CREATED", target_type="review_round", target_id=rr.name, new_value={"round_number": rr.round_number, "max_marks": rr.max_marks})
    db.commit()
    db.refresh(rr)
    return ReviewRoundOut.model_validate(rr)


@router.get("/reviews/{review_id}/attendance", response_model=list[AttendanceOut])
def get_review_attendance(
    review_id: uuid.UUID,
    current_user: User = Depends(require_permission("reviews.read")),
    db: Session = Depends(get_db),
) -> list[AttendanceOut]:
    review = db.get(Review, review_id)
    if not review:
        raise HTTPException(status_code=404, detail="Review not found.")
    _get_project_checked(db, current_user, review.project_id)
    names = _user_names_map(db)
    rows = list(db.scalars(select(Attendance).where(Attendance.review_id == review_id)).all())
    return [
        AttendanceOut(
            id=a.id,
            review_id=a.review_id,
            student_id=a.student_id,
            student_name=names.get(a.student_id),
            status=a.status,
            remarks=a.remarks,
            marked_at=a.marked_at,
        )
        for a in rows
    ]


@router.post("/reviews/{review_id}/attendance", response_model=list[AttendanceOut])
def submit_review_attendance(
    review_id: uuid.UUID,
    payload: AttendanceSubmitRequest,
    current_user: User = Depends(require_permission("marks.manage")),
    db: Session = Depends(get_db),
) -> list[AttendanceOut]:
    review = db.get(Review, review_id)
    if not review:
        raise HTTPException(status_code=404, detail="Review not found.")
    project = _get_project_checked(db, current_user, review.project_id)
    member_ids = {m.user_id for m in project.group.members if m.user_id}
    now = datetime.now(timezone.utc)
    for entry in payload.entries:
        if entry.student_id not in member_ids:
            raise HTTPException(status_code=400, detail="Attendance can only be recorded for students in the project group.")
        existing = db.scalar(
            select(Attendance).where(
                Attendance.review_id == review_id,
                Attendance.student_id == entry.student_id,
            )
        )
        if existing:
            existing.status = entry.status
            existing.remarks = entry.remarks
            existing.marked_by = current_user.id
            existing.marked_at = now
        else:
            db.add(
                Attendance(
                    review_id=review_id,
                    student_id=entry.student_id,
                    status=entry.status,
                    remarks=entry.remarks,
                    marked_by=current_user.id,
                    marked_at=now,
                )
            )
    record_audit(
        db,
        actor_id=current_user.id,
        action="ATTENDANCE_RECORDED",
        target_type="review",
        target_id=str(review_id),
        new_value={"count": len(payload.entries)},
    )
    db.commit()
    return get_review_attendance(review_id=review_id, current_user=current_user, db=db)


@router.get("/queries", response_model=list[PrincipalQueryOut])
def list_principal_queries(
    current_user: User = Depends(require_permission("queries.read")),
    db: Session = Depends(get_db),
) -> list[PrincipalQueryOut]:
    names = _user_names_map(db)
    depts = {d.id: d.name for d in db.scalars(select(Department)).all()}
    role_set = set(get_role_names(db, current_user))
    stmt = select(PrincipalQuery).order_by(PrincipalQuery.created_at.desc())
    if "PRINCIPAL" not in role_set and "ADMIN" not in role_set:
        scoped_depts = get_scoped_department_ids(db, current_user)
        if scoped_depts is not None:
            stmt = stmt.where(
                (PrincipalQuery.target_user_id == current_user.id)
                | (PrincipalQuery.department_id.in_(scoped_depts or [uuid.UUID(int=0)]))
            )
        else:
            stmt = stmt.where(PrincipalQuery.target_user_id == current_user.id)
    rows = list(db.scalars(stmt).all())
    return [
        PrincipalQueryOut(
            id=q.id,
            created_by=q.created_by,
            created_by_name=names.get(q.created_by),
            target_user_id=q.target_user_id,
            target_user_name=names.get(q.target_user_id) if q.target_user_id else None,
            department_id=q.department_id,
            department_name=depts.get(q.department_id) if q.department_id else None,
            group_id=q.group_id,
            subject=q.subject,
            message=q.message,
            status=q.status,
            response=q.response,
            responded_by=q.responded_by,
            responded_by_name=names.get(q.responded_by) if q.responded_by else None,
            responded_at=q.responded_at,
            created_at=q.created_at,
        )
        for q in rows
    ]


@router.post("/queries", response_model=PrincipalQueryOut, status_code=status.HTTP_201_CREATED)
def create_principal_query(
    payload: PrincipalQueryCreateRequest,
    current_user: User = Depends(require_permission("queries.manage")),
    db: Session = Depends(get_db),
) -> PrincipalQueryOut:
    target_user = db.get(User, payload.target_user_id) if payload.target_user_id else None
    if payload.target_user_id and not target_user:
        raise HTTPException(status_code=404, detail="Target user not found.")
    if payload.department_id:
        assert_department_scope(db, current_user, payload.department_id)
    if payload.group_id:
        group = db.get(Group, payload.group_id)
        if not group:
            raise HTTPException(status_code=404, detail="Group not found.")
        assert_department_scope(db, current_user, group.department_id)
    if target_user and target_user.department_id:
        assert_department_scope(db, current_user, target_user.department_id)
    if not user_has_role(db, current_user, "PRINCIPAL", "ADMIN") and not payload.target_user_id:
        raise HTTPException(status_code=400, detail="Target user is required.")

    pq = PrincipalQuery(
        created_by=current_user.id,
        target_user_id=payload.target_user_id,
        department_id=payload.department_id or (target_user.department_id if target_user else None),
        group_id=payload.group_id,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        status="OPEN",
    )
    db.add(pq)
    db.flush()
    if payload.target_user_id:
        db.add(
            Notification(
                user_id=payload.target_user_id,
                title=f"Principal Query: {pq.subject}",
                body=pq.message,
                status=NotificationStatus.UNREAD,
            )
        )
    record_audit(
        db,
        actor_id=current_user.id,
        action="PRINCIPAL_QUERY_CREATED",
        target_type="principal_query",
        target_id=str(pq.id),
        new_value={"subject": pq.subject, "target_user_id": str(payload.target_user_id) if payload.target_user_id else None},
    )
    db.commit()
    rows = list_principal_queries(current_user=current_user, db=db)
    return next((r for r in rows if r.id == pq.id), rows[0])


@router.post("/queries/{query_id}/respond", response_model=PrincipalQueryOut)
def respond_principal_query(
    query_id: uuid.UUID,
    payload: PrincipalQueryRespondRequest,
    current_user: User = Depends(require_permission("queries.read")),
    db: Session = Depends(get_db),
) -> PrincipalQueryOut:
    pq = db.get(PrincipalQuery, query_id)
    if not pq:
        raise HTTPException(status_code=404, detail="Query not found.")
    is_privileged = user_has_role(db, current_user, "ADMIN", "PRINCIPAL")
    is_target = pq.target_user_id == current_user.id
    in_scope = pq.department_id is None or in_department_scope(db, current_user, pq.department_id)
    if not (is_privileged or is_target or (in_scope and user_has_role(db, current_user, "HOD", "COORDINATOR"))):
        raise HTTPException(status_code=403, detail="You do not have permission to respond to this query.")

    pq.response = payload.response.strip()
    pq.responded_by = current_user.id
    pq.responded_at = datetime.now(timezone.utc)
    pq.status = "RESPONDED"
    db.add(
        Notification(
            user_id=pq.created_by,
            title=f"Response to Query: {pq.subject}",
            body=f"{current_user.full_name} responded: {pq.response}",
            status=NotificationStatus.UNREAD,
        )
    )
    record_audit(
        db,
        actor_id=current_user.id,
        action="PRINCIPAL_QUERY_RESPONDED",
        target_type="principal_query",
        target_id=str(pq.id),
        new_value={"status": "RESPONDED"},
    )
    db.commit()
    names = _user_names_map(db)
    depts = {d.id: d.name for d in db.scalars(select(Department)).all()}
    return PrincipalQueryOut(
        id=pq.id,
        created_by=pq.created_by,
        created_by_name=names.get(pq.created_by),
        target_user_id=pq.target_user_id,
        target_user_name=names.get(pq.target_user_id) if pq.target_user_id else None,
        department_id=pq.department_id,
        department_name=depts.get(pq.department_id) if pq.department_id else None,
        group_id=pq.group_id,
        subject=pq.subject,
        message=pq.message,
        status=pq.status,
        response=pq.response,
        responded_by=pq.responded_by,
        responded_by_name=names.get(pq.responded_by) if pq.responded_by else None,
        responded_at=pq.responded_at,
        created_at=pq.created_at,
    )


@router.post("/exports/log", response_model=ExportLogOut, status_code=status.HTTP_201_CREATED)
def log_export_action(
    payload: ExportLogCreateRequest,
    current_user: User = Depends(require_permission("reports.read")),
    db: Session = Depends(get_db),
) -> ExportLogOut:
    row = ExportLog(
        user_id=current_user.id,
        export_type=payload.export_type.strip(),
        file_format=payload.file_format,
        filters=payload.filters,
        record_count=payload.record_count,
    )
    db.add(row)
    record_audit(
        db,
        actor_id=current_user.id,
        action="REPORT_EXPORTED",
        target_type="export_log",
        target_id=payload.export_type,
        new_value={"format": payload.file_format, "count": payload.record_count},
    )
    db.commit()
    db.refresh(row)
    return ExportLogOut.model_validate(row)
