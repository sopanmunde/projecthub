"""Project CRUD and basic workflow transitions."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import get_current_user, get_user_primary_group, record_audit, require_roles, serialize_project, user_belongs_to_group, user_has_role
from app.models import Group, GroupMember, Project, ProjectStatus, User
from app.schemas import ProjectCreateRequest, ProjectPublic, ProjectReviewRequest, ProjectUpdateRequest

router = APIRouter(prefix="/projects", tags=["projects"])


def _load_project_or_404(db: Session, project_id: uuid.UUID) -> Project:
    stmt = select(Project).options(selectinload(Project.group).selectinload(Group.members), selectinload(Project.group).selectinload(Group.guide_allocations)).where(Project.id == project_id).execution_options(populate_existing=True)
    project = db.scalar(stmt)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return project


@router.get("/duplicates", response_model=list[ProjectPublic])
def list_duplicate_topics(title: str, limit: int = 20, current_user: User = Depends(require_roles("ADMIN", "HOD", "COORDINATOR", "FACULTY")), db: Session = Depends(get_db)) -> list[ProjectPublic]:
    stmt = select(Project).options(selectinload(Project.group).selectinload(Group.members), selectinload(Project.group).selectinload(Group.guide_allocations)).order_by(Project.created_at.desc())
    projects = db.scalars(stmt).all()
    if not user_has_role(db, current_user, "ADMIN"):
        dept_id = current_user.department_id
        if dept_id:
            projects = [p for p in projects if p.group and p.group.department_id == dept_id]
    needle = title.strip().lower()
    matches = [p for p in projects if needle and (needle in p.title.lower() or p.title.lower() in needle)]
    return [serialize_project(p) for p in matches[: min(max(limit,1),100)]]


@router.get("", response_model=list[ProjectPublic])
def list_projects(status: str | None = None, q: str | None = None, limit: int = 50, offset: int = 0, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[ProjectPublic]:
    stmt = select(Project).options(selectinload(Project.group).selectinload(Group.members), selectinload(Project.group).selectinload(Group.guide_allocations)).order_by(Project.created_at.desc())
    projects = db.scalars(stmt).all()
    if user_has_role(db, current_user, "ADMIN", "PRINCIPAL"):
        visible = projects
    elif user_has_role(db, current_user, "HOD", "COORDINATOR"):
        dept_id = current_user.department_id
        visible = [p for p in projects if p.group and (dept_id is None or p.group.department_id == dept_id)]
    elif user_has_role(db, current_user, "FACULTY"):
        visible = [p for p in projects if p.group and any(a.faculty_id == current_user.id for a in p.group.guide_allocations)]
    else:
        visible = [p for p in projects if p.group and user_belongs_to_group(current_user, p.group)]
    if status:
        visible = [p for p in visible if (p.status.value if hasattr(p.status,'value') else str(p.status)) == status]
    if q:
        ql=q.lower(); visible=[p for p in visible if ql in p.title.lower() or ql in p.abstract.lower()]
    limit=min(max(limit,1),200); offset=max(offset,0)
    return [serialize_project(p) for p in visible[offset:offset+limit]]


@router.post("", response_model=ProjectPublic, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreateRequest, current_user: User = Depends(require_roles("STUDENT", "ADMIN")), db: Session = Depends(get_db)) -> ProjectPublic:
    if payload.group_id is not None:
        group = db.scalar(select(Group).options(selectinload(Group.members), selectinload(Group.projects)).where(Group.id == payload.group_id))
        if not group:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found.")
        if user_has_role(db, current_user, "STUDENT") and not user_belongs_to_group(current_user, group):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only add projects to your own group.")
    else:
        group = get_user_primary_group(db, current_user)
        if not group:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Create or join a student group before adding project proposals.")
    if user_has_role(db, current_user, "STUDENT") and group.status != "APPROVED" and getattr(group.status, "value", group.status) != "APPROVED":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Group must be approved before submitting a topic proposal.")

    existing_projects = list(db.scalars(select(Project).where(Project.group_id == group.id)).all())
    if len(existing_projects) >= 3:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A group can have at most 3 project proposals.")

    project = Project(group_id=group.id, title=payload.title.strip(), abstract=payload.abstract.strip(), domain=payload.domain, status=ProjectStatus.DRAFT)
    db.add(project)
    db.flush()
    record_audit(db, actor_id=current_user.id, action="PROJECT_CREATED", target_type="project", target_id=str(project.id), details=f"Added project '{project.title}'", new_value={"status": project.status.value})
    db.commit()
    return serialize_project(_load_project_or_404(db, project.id))


@router.patch("/{project_id}", response_model=ProjectPublic)
def update_project(project_id: uuid.UUID, payload: ProjectUpdateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> ProjectPublic:
    project = _load_project_or_404(db, project_id)
    if user_has_role(db, current_user, "STUDENT"):
        if not project.group or not user_belongs_to_group(current_user, project.group):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif not user_has_role(db, current_user, "ADMIN"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    if project.status not in {ProjectStatus.DRAFT, ProjectStatus.CHANGES_REQUESTED}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Project can only be edited in DRAFT or CHANGES_REQUESTED status.")

    old = {"title": project.title, "abstract": project.abstract, "domain": project.domain}
    if payload.title is not None:
        project.title = payload.title.strip()
    if payload.abstract is not None:
        project.abstract = payload.abstract.strip()
    if payload.domain is not None:
        project.domain = payload.domain
    record_audit(db, actor_id=current_user.id, action="PROJECT_UPDATED", target_type="project", target_id=str(project.id), old_value=old, new_value={"title": project.title, "abstract": project.abstract, "domain": project.domain})
    db.commit()
    return serialize_project(_load_project_or_404(db, project.id))


@router.post("/{project_id}/submit", response_model=ProjectPublic)
def submit_project(project_id: uuid.UUID, current_user: User = Depends(require_roles("STUDENT", "ADMIN")), db: Session = Depends(get_db)) -> ProjectPublic:
    project = _load_project_or_404(db, project_id)
    if user_has_role(db, current_user, "STUDENT"):
        if not project.group or not user_belongs_to_group(current_user, project.group):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        # only leader can submit per spec
        if project.group.leader_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the group leader can submit the project.")
    if project.status not in {ProjectStatus.DRAFT, ProjectStatus.CHANGES_REQUESTED}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only draft or change-requested projects can be submitted.")
    old = project.status.value
    project.status = ProjectStatus.SUBMITTED
    record_audit(db, actor_id=current_user.id, action="PROJECT_SUBMITTED", target_type="project", target_id=str(project.id), old_value={"status": old}, new_value={"status": project.status.value})
    db.commit()
    return serialize_project(_load_project_or_404(db, project.id))


@router.post("/{project_id}/review", response_model=ProjectPublic)
def review_project(project_id: uuid.UUID, payload: ProjectReviewRequest, current_user: User = Depends(require_roles("FACULTY", "HOD", "PRINCIPAL", "ADMIN")), db: Session = Depends(get_db)) -> ProjectPublic:
    project = _load_project_or_404(db, project_id)
    target = payload.status
    old = project.status.value

    if user_has_role(db, current_user, "FACULTY") and not user_has_role(db, current_user, "ADMIN", "HOD", "PRINCIPAL"):
        if not project.group or not any(a.faculty_id == current_user.id for a in project.group.guide_allocations):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Faculty guides can only review assigned projects.")
        allowed = {ProjectStatus.UNDER_GUIDE_REVIEW.value, ProjectStatus.CHANGES_REQUESTED.value, ProjectStatus.HOD_REVIEW.value}
        if target not in allowed:
            raise HTTPException(status_code=400, detail="Invalid faculty review action.")
        if project.status not in {ProjectStatus.SUBMITTED, ProjectStatus.UNDER_GUIDE_REVIEW}:
            raise HTTPException(status_code=409, detail="Project is not ready for faculty review.")
        project.status = ProjectStatus(target)
        if project.status == ProjectStatus.HOD_REVIEW:
            project.guide_approved_by = current_user.id

    elif user_has_role(db, current_user, "HOD") and not user_has_role(db, current_user, "ADMIN"):
        if current_user.department_id and project.group and project.group.department_id and project.group.department_id != current_user.department_id:
            raise HTTPException(status_code=403, detail="Out of department scope.")
        if target not in {ProjectStatus.APPROVED.value, ProjectStatus.CHANGES_REQUESTED.value}:
            raise HTTPException(status_code=400, detail="Invalid HOD action.")
        if project.status != ProjectStatus.HOD_REVIEW:
            raise HTTPException(status_code=409, detail="Project must be in HOD review.")
        project.status = ProjectStatus(target)
        if project.status == ProjectStatus.APPROVED:
            project.hod_approved_by = current_user.id

    elif user_has_role(db, current_user, "PRINCIPAL") and not user_has_role(db, current_user, "ADMIN"):
        if target != ProjectStatus.PUBLISHED.value:
            raise HTTPException(status_code=400, detail="Principal can only publish.")
        if project.status != ProjectStatus.LOCKED:
            raise HTTPException(status_code=409, detail="Project must be locked before publish.")
        project.status = ProjectStatus.PUBLISHED

    else:
        # ADMIN fallback for maintenance
        try:
            project.status = ProjectStatus(target)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid status.")

    record_audit(db, actor_id=current_user.id, action="PROJECT_REVIEWED", target_type="project", target_id=str(project.id), old_value={"status": old}, new_value={"status": project.status.value, "notes": payload.review_notes})
    db.commit()
    return serialize_project(_load_project_or_404(db, project.id))
