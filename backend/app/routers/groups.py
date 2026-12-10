"""Student group management: create/join/list, member management, guide assignment."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import get_current_user, record_audit, require_roles, serialize_group, user_belongs_to_group, user_has_role, get_role_names
from app.models import Group, GroupMember, GroupStatus, GuideAllocation, User, UserStatus
from app.schemas import AssignMentorRequest, GroupCreateRequest, GroupJoinRequest, GroupPublic, GroupUpdateRequest, MemberCreateRequest

router = APIRouter(prefix="/groups", tags=["groups"])


def _load_group_or_404(db: Session, group_id: uuid.UUID) -> Group:
    stmt = (
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.user), selectinload(Group.projects), selectinload(Group.guide_allocations))
        .where(Group.id == group_id)
        .execution_options(populate_existing=True)
    )
    group = db.scalar(stmt)
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found.")
    return group


def _get_group_members(db: Session, group_id: uuid.UUID) -> list[GroupMember]:
    return list(db.scalars(select(GroupMember).where(GroupMember.group_id == group_id).options(selectinload(GroupMember.user))).all())


def _assert_group_write_access(user: User, group: Group, db: Session) -> None:
    if user_has_role(db, user, "ADMIN", "COORDINATOR", "HOD"):
        return
    if user_has_role(db, user, "STUDENT") and user_belongs_to_group(user, group):
        return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to modify this group.")


def _assert_group_read_access(user: User, group: Group, db: Session) -> None:
    if user_has_role(db, user, "ADMIN", "PRINCIPAL", "HOD", "COORDINATOR"):
        return
    if user_has_role(db, user, "FACULTY"):
        if any(a.faculty_id == user.id for a in group.guide_allocations):
            return
    if user_has_role(db, user, "STUDENT") and user_belongs_to_group(user, group):
        return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to view this group.")


@router.get("", response_model=list[GroupPublic])
def list_groups(q: str | None = None, limit: int = 50, offset: int = 0, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[GroupPublic]:
    stmt = select(Group).options(selectinload(Group.members).selectinload(GroupMember.user), selectinload(Group.projects), selectinload(Group.guide_allocations)).order_by(Group.created_at.desc())
    groups = db.scalars(stmt).all()
    if user_has_role(db, current_user, "ADMIN", "PRINCIPAL"):
        visible = groups
    elif user_has_role(db, current_user, "HOD", "COORDINATOR"):
        dept_id = current_user.department_id
        visible = [g for g in groups if dept_id is None or g.department_id == dept_id]
    elif user_has_role(db, current_user, "FACULTY"):
        visible = [g for g in groups if any(a.faculty_id == current_user.id for a in g.guide_allocations)]
    else:
        visible = [g for g in groups if user_belongs_to_group(current_user, g)]
    if q:
        ql = q.lower(); visible = [g for g in visible if ql in g.name.lower() or ql in g.join_code.lower()]
    limit = min(max(limit,1),200); offset=max(offset,0)
    return [serialize_group(g) for g in visible[offset:offset+limit]]


@router.post("", response_model=GroupPublic, status_code=status.HTTP_201_CREATED)
def create_group(payload: GroupCreateRequest, current_user: User = Depends(require_roles("STUDENT", "ADMIN", "COORDINATOR")), db: Session = Depends(get_db)) -> GroupPublic:
    dept_id = payload.department_id or current_user.department_id
    if user_has_role(db, current_user, "COORDINATOR") and not user_has_role(db, current_user, "ADMIN"):
        if current_user.department_id and dept_id != current_user.department_id:
            raise HTTPException(status_code=403, detail="Coordinator can only create groups in their department.")
        dept_id = current_user.department_id or dept_id
    group = Group(name=payload.name.strip(), department_id=dept_id, batch_id=payload.batch_id, max_members=payload.max_members, leader_id=current_user.id, status=GroupStatus.DRAFT)
    db.add(group)
    db.flush()
    if user_has_role(db, current_user, "STUDENT"):
        db.add(GroupMember(group_id=group.id, user_id=current_user.id, is_leader=True))
    record_audit(db, actor_id=current_user.id, action="GROUP_CREATED", target_type="group", target_id=str(group.id), details=f"Created group '{group.name}'")
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/join", response_model=GroupPublic)
def join_group(payload: GroupJoinRequest, current_user: User = Depends(require_roles("STUDENT")), db: Session = Depends(get_db)) -> GroupPublic:
    group = db.scalar(select(Group).options(selectinload(Group.members).selectinload(GroupMember.user), selectinload(Group.projects), selectinload(Group.guide_allocations)).where(Group.join_code == payload.join_code.strip().upper()).execution_options(populate_existing=True))
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid join code.")
    if user_belongs_to_group(current_user, group):
        return serialize_group(group)
    existing_members = _get_group_members(db, group.id)
    if len(existing_members) >= group.max_members:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Group '{group.name}' is already full ({group.max_members} members).")
    if any(m.user_id == current_user.id for m in existing_members):
        return serialize_group(group)
    db.add(GroupMember(group_id=group.id, user_id=current_user.id, is_leader=False))
    record_audit(db, actor_id=current_user.id, action="GROUP_JOINED", target_type="group", target_id=str(group.id), details=f"{current_user.email} joined group '{group.name}'")
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.get("/{group_id}", response_model=GroupPublic)
def get_group(group_id: uuid.UUID, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_read_access(current_user, group, db)
    return serialize_group(group)


@router.patch("/{group_id}", response_model=GroupPublic)
def update_group(group_id: uuid.UUID, payload: GroupUpdateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(current_user, group, db)
    if not user_has_role(db, current_user, "ADMIN") and current_user.department_id and group.department_id and group.department_id != current_user.department_id:
        raise HTTPException(status_code=403, detail="Out of department scope.")
    existing_members = _get_group_members(db, group.id)
    if payload.max_members is not None and payload.max_members < len(existing_members):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Cannot reduce max_members below current member count ({len(existing_members)}).")
    if payload.name is not None:
        group.name = payload.name.strip()
    if payload.max_members is not None:
        group.max_members = payload.max_members
    if payload.department_id is not None:
        group.department_id = payload.department_id
    if payload.batch_id is not None:
        group.batch_id = payload.batch_id
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))



@router.post("/{group_id}/members", response_model=GroupPublic, status_code=status.HTTP_201_CREATED)
def add_member(group_id: uuid.UUID, payload: MemberCreateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(current_user, group, db)
    members = _get_group_members(db, group_id)
    if len(members) >= group.max_members:
        raise HTTPException(status_code=409, detail=f"Group is full ({group.max_members} members).")
    email = str(payload.email).lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise HTTPException(status_code=404, detail="User not found. Ask them to register first.")
    if any(m.user_id == user.id for m in members):
        raise HTTPException(status_code=409, detail="User is already a member of this group.")
    # ensure not in another group? allow for now (minimal)
    db.add(GroupMember(group_id=group.id, user_id=user.id, is_leader=False))
    record_audit(db, actor_id=current_user.id, action="GROUP_MEMBER_ADDED", target_type="group", target_id=str(group.id), new_value={"user_id": str(user.id), "email": email})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.delete("/{group_id}/members/{member_id}", response_model=GroupPublic)
def remove_member(group_id: uuid.UUID, member_id: uuid.UUID, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    _assert_group_write_access(current_user, group, db)
    member = db.get(GroupMember, member_id)
    if not member or member.group_id != group.id:
        raise HTTPException(status_code=404, detail="Member not found.")
    if member.is_leader:
        raise HTTPException(status_code=400, detail="Leader cannot be removed.")
    old = {"user_id": str(member.user_id)}
    db.delete(member)
    record_audit(db, actor_id=current_user.id, action="GROUP_MEMBER_REMOVED", target_type="group", target_id=str(group.id), old_value=old)
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))

@router.post("/{group_id}/guide", response_model=GroupPublic)
def assign_guide(group_id: uuid.UUID, payload: AssignMentorRequest, current_user: User = Depends(require_roles("ADMIN", "COORDINATOR", "HOD")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    if not user_has_role(db, current_user, "ADMIN") and current_user.department_id and group.department_id and group.department_id != current_user.department_id:
        raise HTTPException(status_code=403, detail="Out of department scope.")
    faculty = db.get(User, payload.faculty_id)
    if not faculty or not user_has_role(db, faculty, "FACULTY"):
        raise HTTPException(status_code=400, detail="Selected user is not a FACULTY member.")
    existing = db.scalar(select(GuideAllocation).where(GuideAllocation.group_id == group.id, GuideAllocation.faculty_id == faculty.id))
    if existing:
        existing.is_primary = payload.is_primary
    else:
        db.add(GuideAllocation(group_id=group.id, faculty_id=faculty.id, is_primary=payload.is_primary, approved_by_hod=False))
    record_audit(db, actor_id=current_user.id, action="GUIDE_ASSIGNED", target_type="group", target_id=str(group.id), old_value=None, new_value={"faculty_id": str(faculty.id), "is_primary": payload.is_primary})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/guide/{allocation_id}/approve", response_model=GroupPublic)
def approve_guide_allocation(group_id: uuid.UUID, allocation_id: uuid.UUID, current_user: User = Depends(require_roles("HOD", "ADMIN")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    if not user_has_role(db, current_user, "ADMIN") and current_user.department_id and group.department_id and group.department_id != current_user.department_id:
        raise HTTPException(status_code=403, detail="Out of department scope.")
    alloc = db.get(GuideAllocation, allocation_id)
    if not alloc or alloc.group_id != group.id:
        raise HTTPException(status_code=404, detail="Guide allocation not found.")
    old = {"approved_by_hod": alloc.approved_by_hod}
    alloc.approved_by_hod = True
    record_audit(db, actor_id=current_user.id, action="GUIDE_ALLOCATION_APPROVED", target_type="guide_allocation", target_id=str(alloc.id), old_value=old, new_value={"approved_by_hod": True})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/approve", response_model=GroupPublic)
def approve_group(group_id: uuid.UUID, current_user: User = Depends(require_roles("ADMIN", "HOD", "COORDINATOR")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    if not user_has_role(db, current_user, "ADMIN") and current_user.department_id and group.department_id and group.department_id != current_user.department_id:
        raise HTTPException(status_code=403, detail="Out of department scope.")
    old = {"status": group.status.value}
    group.status = GroupStatus.APPROVED
    record_audit(db, actor_id=current_user.id, action="GROUP_APPROVED", target_type="group", target_id=str(group.id), old_value=old, new_value={"status": group.status.value})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))


@router.post("/{group_id}/reject", response_model=GroupPublic)
def reject_group(group_id: uuid.UUID, current_user: User = Depends(require_roles("ADMIN", "HOD", "COORDINATOR")), db: Session = Depends(get_db)) -> GroupPublic:
    group = _load_group_or_404(db, group_id)
    if not user_has_role(db, current_user, "ADMIN") and current_user.department_id and group.department_id and group.department_id != current_user.department_id:
        raise HTTPException(status_code=403, detail="Out of department scope.")
    old = {"status": group.status.value}
    group.status = GroupStatus.REJECTED
    record_audit(db, actor_id=current_user.id, action="GROUP_REJECTED", target_type="group", target_id=str(group.id), old_value=old, new_value={"status": group.status.value})
    db.commit()
    return serialize_group(_load_group_or_404(db, group.id))
