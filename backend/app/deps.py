"""Shared FastAPI dependencies, RBAC guards, and model serializers."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Callable

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import (
    AuditLog,
    Group,
    GroupMember,
    Permission,
    Project,
    Role,
    RolePermission,
    User,
    UserRoleAssignment,
    UserStatus,
)
from app.rbac import GLOBAL_SCOPE_ROLES
from app.schemas import (
    GroupMemberPublic,
    GroupPublic,
    GuideAllocationPublic,
    GuidePreferencePublic,
    ProjectPublic,
    UserPublic,
    WorkflowEventPublic,
)
from app.security import decode_access_token

bearer_scheme = HTTPBearer(auto_error=False)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def get_user_roles(db: Session, user_id: uuid.UUID) -> list[UserRoleAssignment]:
    stmt = (
        select(UserRoleAssignment)
        .options(selectinload(UserRoleAssignment.role), selectinload(UserRoleAssignment.department))
        .where(UserRoleAssignment.user_id == user_id)
    )
    rows = list(db.scalars(stmt).all())
    now = utcnow()
    active = []
    for r in rows:
        if r.valid_from and r.valid_from > now:
            continue
        if r.valid_to and r.valid_to < now:
            continue
        active.append(r)
    return active


def get_primary_role_name(db: Session, user: User) -> str | None:
    roles = get_user_roles(db, user.id)
    if not roles:
        return None
    primary = next((r for r in roles if r.is_primary), roles[0])
    return primary.role.name if primary.role else None


def get_role_names(db: Session, user: User) -> list[str]:
    return [r.role.name for r in get_user_roles(db, user.id) if r.role]


def user_has_role(db: Session, user: User, *role_names: str) -> bool:
    names = set(get_role_names(db, user))
    return any(r in names for r in role_names)


def user_has_permission(db: Session, user: User, permission_code: str) -> bool:
    roles = get_user_roles(db, user.id)
    if not roles:
        return False
    role_ids = [r.role_id for r in roles]
    stmt = (
        select(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .where(RolePermission.role_id.in_(role_ids), Permission.code == permission_code)
    )
    return db.scalar(stmt) is not None


def get_user_department_ids(db: Session, user: User) -> set[uuid.UUID]:
    roles = get_user_roles(db, user.id)
    return {r.department_id for r in roles if r.department_id is not None}


def get_scoped_department_ids(db: Session, user: User) -> set[uuid.UUID] | None:
    if user_has_role(db, user, *GLOBAL_SCOPE_ROLES):
        return None
    return get_user_department_ids(db, user)


def in_department_scope(db: Session, user: User, department_id: uuid.UUID | None) -> bool:
    scoped = get_scoped_department_ids(db, user)
    if scoped is None:
        return True
    return department_id is not None and department_id in scoped


def get_user_primary_group(db: Session, user: User) -> Group | None:
    stmt = (
        select(Group)
        .options(selectinload(Group.members), selectinload(Group.projects), selectinload(Group.guide_allocations))
        .where(Group.leader_id == user.id)
        .order_by(Group.created_at.asc())
    )
    led = db.scalar(stmt)
    if led:
        return led
    member_stmt = (
        select(Group)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .options(selectinload(Group.members), selectinload(Group.projects), selectinload(Group.guide_allocations))
        .where(GroupMember.user_id == user.id)
        .order_by(Group.created_at.asc())
    )
    return db.scalar(member_stmt)


def serialize_user(db: Session, user: User) -> UserPublic:
    role_names = get_role_names(db, user)
    primary = get_primary_role_name(db, user)
    group = get_user_primary_group(db, user) if "STUDENT" in role_names else None
    dept_name = user.department.name if user.department else None
    return UserPublic(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        status=user.status.value if hasattr(user.status, "value") else str(user.status),
        roles=role_names,
        primary_role=primary,
        department_id=user.department_id,
        department_name=dept_name,
        phone=user.phone,
        is_email_verified=user.is_email_verified,
        group_id=group.id if group else None,
        group_name=group.name if group else None,
        created_at=user.created_at,
    )


def serialize_project(project: Project) -> ProjectPublic:
    return ProjectPublic(
        id=project.id,
        group_id=project.group_id,
        group_name=project.group.name if project.group else None,
        department_name=project.group.department.name if project.group and getattr(project.group, "department", None) else None,
        title=project.title,
        abstract=project.abstract,
        domain=project.domain,
        preference_order=getattr(project, "preference_order", 1) or 1,
        visibility=getattr(project, "visibility", "PRIVATE") or "PRIVATE",
        is_selected=bool(getattr(project, "is_selected", False)),
        pdf_file_name=getattr(project, "pdf_file_name", None),
        pdf_file_size=getattr(project, "pdf_file_size", None),
        pdf_uploaded_at=getattr(project, "pdf_uploaded_at", None),
        duplicate_override_reason=getattr(project, "duplicate_override_reason", None),
        guide_decision=getattr(project, "guide_decision", None),
        guide_comment=getattr(project, "guide_comment", None),
        guide_reviewed_at=getattr(project, "guide_reviewed_at", None),
        hod_decision=getattr(project, "hod_decision", None),
        hod_comment=getattr(project, "hod_comment", None),
        hod_reviewed_at=getattr(project, "hod_reviewed_at", None),
        status=project.status.value if hasattr(project.status, "value") else str(project.status),
        guide_approved_by=project.guide_approved_by,
        hod_approved_by=project.hod_approved_by,
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def serialize_group(group: Group) -> GroupPublic:
    return GroupPublic(
        id=group.id,
        name=group.name,
        registration_id=getattr(group, "registration_id", None),
        group_number=getattr(group, "group_number", None),
        description=getattr(group, "description", None),
        join_code=group.join_code,
        department_id=group.department_id,
        department_name=group.department.name if getattr(group, "department", None) else None,
        batch_id=group.batch_id,
        academic_year_id=getattr(group, "academic_year_id", None),
        project_cycle_id=getattr(group, "project_cycle_id", None),
        class_name=getattr(group, "class_name", None),
        semester=getattr(group, "semester", None),
        section=getattr(group, "section", None),
        status=group.status.value if hasattr(group.status, "value") else str(group.status),
        workflow_stage=getattr(group, "workflow_stage", "Draft") or "Draft",
        final_decision=getattr(group, "final_decision", "Pending") or "Pending",
        selected_proposal_id=getattr(group, "selected_proposal_id", None),
        coordinator_comments=getattr(group, "coordinator_comments", None),
        hod_decision_reason=getattr(group, "hod_decision_reason", None),
        submitted_at=getattr(group, "submitted_at", None),
        edit_deadline=getattr(group, "edit_deadline", None),
        max_members=group.max_members,
        leader_id=group.leader_id,
        members=[
            GroupMemberPublic(
                id=m.id,
                group_id=m.group_id,
                user_id=m.user_id,
                first_name=m.user.full_name.split()[0] if m.user else "",
                last_name=" ".join(m.user.full_name.split()[1:]) if m.user and len(m.user.full_name.split()) > 1 else "",
                roll_no=m.user.student_profile.roll_number if m.user and m.user.student_profile else "",
                email=m.user.email if m.user else "",
                contact=m.user.phone or "" if m.user else "",
                department_id=m.user.department_id if m.user else None,
                department_name=m.user.department.name if m.user and getattr(m.user, "department", None) else None,
                class_name=m.user.student_profile.class_name if m.user and m.user.student_profile else None,
                semester=m.user.student_profile.semester if m.user and m.user.student_profile else None,
                section=m.user.student_profile.section if m.user and m.user.student_profile else None,
                is_leader=m.is_leader,
                created_at=m.created_at,
            )
            for m in group.members
        ],
        projects=[serialize_project(p) for p in sorted(group.projects, key=lambda x: getattr(x, "preference_order", 1))],
        guide_allocations=[
            GuideAllocationPublic(
                id=a.id,
                group_id=a.group_id,
                faculty_id=a.faculty_id,
                faculty_name=a.faculty.full_name if getattr(a, "faculty", None) else None,
                reason=getattr(a, "reason", None),
                is_primary=a.is_primary,
                approved_by_hod=a.approved_by_hod,
                created_at=a.created_at,
            )
            for a in getattr(group, "guide_allocations", [])
        ],
        guide_preferences=[
            GuidePreferencePublic(
                id=gp.id,
                group_id=gp.group_id,
                faculty_id=gp.faculty_id,
                faculty_name=gp.faculty.full_name if getattr(gp, "faculty", None) else None,
                faculty_email=gp.faculty.email if getattr(gp, "faculty", None) else None,
                department_name=gp.faculty.department.name if getattr(gp, "faculty", None) and getattr(gp.faculty, "department", None) else None,
                preference_order=gp.preference_order,
                created_at=gp.created_at,
            )
            for gp in sorted(getattr(group, "guide_preferences", []), key=lambda x: x.preference_order)
        ],
        workflow_events=[
            WorkflowEventPublic(
                id=ev.id,
                group_id=ev.group_id,
                project_id=ev.project_id,
                actor_id=ev.actor_id,
                stage=ev.stage,
                action=ev.action,
                comment=ev.comment,
                created_at=ev.created_at,
            )
            for ev in getattr(group, "workflow_events", [])
        ],
        created_at=group.created_at,
    )


def record_audit(db: Session, *, actor_id: uuid.UUID | None, action: str, target_type: str, target_id: str, details: str | None = None, old_value: dict | None = None, new_value: dict | None = None) -> None:
    db.add(AuditLog(actor_id=actor_id, action=action, target_type=target_type, target_id=target_id, details=details, old_value=old_value, new_value=new_value))


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication credentials were not provided.")
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = uuid.UUID(str(payload.get("sub")))
    except (jwt.PyJWTError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired authentication token.") from exc

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authenticated user account no longer exists.")
    status_val = user.status.value if hasattr(user.status, "value") else str(user.status)
    if status_val != "ACTIVE":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Account status is {status_val}. Contact an administrator.")
    return user


def require_roles(*allowed_roles: str) -> Callable[..., User]:
    def _guard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
        if not user_has_role(db, current_user, *allowed_roles):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to perform this action.")
        return current_user
    return _guard


def require_permission(permission_code: str) -> Callable[..., User]:
    def _guard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
        if not user_has_permission(db, current_user, permission_code):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to perform this action.")
        return current_user
    return _guard


def assert_department_scope(db: Session, user: User, department_id: uuid.UUID | None) -> None:
    if in_department_scope(db, user, department_id):
        return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have access to this department.")


def user_belongs_to_group(user: User, group: Group) -> bool:
    if group.leader_id == user.id:
        return True
    return any(m.user_id == user.id for m in group.members)

