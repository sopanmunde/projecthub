"""Admin endpoints: user provisioning, approval, and audit logs."""

from __future__ import annotations

import csv
import io
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import (
    assert_department_scope,
    get_role_names,
    get_scoped_department_ids,
    record_audit,
    require_permission,
    serialize_user,
)
from app.models import AcademicYear, AuditLog, Batch, Department, Role, StudentProfile, SystemSetting, User, UserRoleAssignment, UserStatus
from app.schemas import (
    AcademicYearCreateRequest,
    AcademicYearPublic,
    AdminCreateUserRequest,
    AdminUpdateUserRequest,
    AuditLogPublic,
    BatchCreateRequest,
    BatchPublic,
    BulkUserImportRequest,
    DepartmentCreateRequest,
    DepartmentPublic,
    UserPublic,
)
from app.security import hash_password

router = APIRouter(prefix="/admin", tags=["admin"])


def _get_role_or_400(db: Session, role_name: str) -> Role:
    role = db.scalar(select(Role).where(Role.name == role_name))
    if not role:
        raise HTTPException(status_code=400, detail=f"Role {role_name} not found.")
    return role


def _assign_role(db: Session, user: User, role_name: str, department_id=None, *, primary: bool = True) -> None:
    role = _get_role_or_400(db, role_name)
    if primary:
        for assignment in db.scalars(
            select(UserRoleAssignment).where(
                UserRoleAssignment.user_id == user.id,
                UserRoleAssignment.is_primary.is_(True),
            )
        ).all():
            assignment.is_primary = False
    existing = db.scalar(
        select(UserRoleAssignment).where(
            UserRoleAssignment.user_id == user.id,
            UserRoleAssignment.role_id == role.id,
            UserRoleAssignment.department_id == department_id,
        )
    )
    if not existing:
        db.add(UserRoleAssignment(user_id=user.id, role_id=role.id, department_id=department_id, is_primary=primary))
    elif primary:
        existing.is_primary = True


@router.get("/users", response_model=list[UserPublic])
def list_users(
    role: str | None = None,
    status_filter: str | None = None,
    q: str | None = None,
    department_id: uuid.UUID | None = None,
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(require_permission("users.read")),
    db: Session = Depends(get_db),
) -> list[UserPublic]:
    scoped_ids = get_scoped_department_ids(db, current_user)
    if department_id is not None and scoped_ids is not None:
        assert_department_scope(db, current_user, department_id)

    users = list(db.scalars(select(User).order_by(User.created_at.desc())).all())
    if scoped_ids is not None:
        users = [u for u in users if u.department_id in scoped_ids]
    if department_id is not None:
        users = [u for u in users if u.department_id == department_id]
    result = [serialize_user(db, u) for u in users]
    if role:
        result = [u for u in result if role in u.roles]
    if status_filter:
        result = [u for u in result if u.status == status_filter]
    if q:
        ql = q.lower()
        result = [u for u in result if ql in u.email.lower() or ql in u.full_name.lower()]
    limit = min(max(limit, 1), 200)
    offset = max(offset, 0)
    return result[offset : offset + limit]


@router.post("/users", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminCreateUserRequest,
    current_user: User = Depends(require_permission("users.manage")),
    db: Session = Depends(get_db),
) -> UserPublic:
    normalized_email = payload.email.lower().strip()
    if db.scalar(select(User).where(User.email == normalized_email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    _get_role_or_400(db, payload.role)

    try:
        status_enum = UserStatus(payload.status)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid status.")

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        status=status_enum,
        department_id=payload.department_id,
        phone=payload.phone,
        is_email_verified=True,
    )
    db.add(user)
    db.flush()
    _assign_role(db, user, payload.role, payload.department_id, primary=True)
    if payload.roll_number and payload.role == "STUDENT":
        db.add(StudentProfile(user_id=user.id, roll_number=payload.roll_number.strip(), department_id=payload.department_id))

    record_audit(
        db,
        actor_id=current_user.id,
        action="USER_CREATED_BY_ADMIN",
        target_type="user",
        target_id=str(user.id),
        old_value=None,
        new_value={"role": payload.role, "status": payload.status, "email": user.email},
        details=f"Created {user.email} as {payload.role} ({payload.status})",
    )
    db.commit()
    db.refresh(user)
    return serialize_user(db, user)


@router.post("/users/bulk-import", response_model=list[UserPublic])
def bulk_import_users(
    payload: BulkUserImportRequest,
    current_user: User = Depends(require_permission("users.manage")),
    db: Session = Depends(get_db),
) -> list[UserPublic]:
    reader = csv.DictReader(io.StringIO(payload.csv_text))
    required = {"email", "full_name", "password", "role"}
    if not required.issubset({(h or "").strip().lower() for h in (reader.fieldnames or [])}):
        raise HTTPException(status_code=400, detail="CSV must include headers: email,full_name,password,role")

    created: list[User] = []
    for row in reader:
        email = (row.get("email") or "").strip().lower()
        if not email:
            continue
        if db.scalar(select(User).where(User.email == email)):
            continue
        role = (row.get("role") or "STUDENT").strip().upper()
        _get_role_or_400(db, role)
        status_value = (row.get("status") or ("ACTIVE" if role == "STUDENT" else "PENDING")).strip().upper()
        try:
            status_enum = UserStatus(status_value)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid status for {email}.")
        user = User(
            email=email,
            full_name=(row.get("full_name") or email.split("@")[0]).strip(),
            password_hash=hash_password((row.get("password") or "Password123!").strip()),
            status=status_enum,
            is_email_verified=True,
        )
        db.add(user)
        db.flush()
        _assign_role(db, user, role, None, primary=True)
        roll = (row.get("roll_number") or "").strip()
        if role == "STUDENT" and roll:
            db.add(StudentProfile(user_id=user.id, roll_number=roll))
        record_audit(
            db,
            actor_id=current_user.id,
            action="USER_BULK_IMPORTED",
            target_type="user",
            target_id=str(user.id),
            old_value=None,
            new_value={"email": email, "role": role, "status": status_value},
            details="Bulk import",
        )
        created.append(user)
    db.commit()
    for u in created:
        db.refresh(u)
    return [serialize_user(db, u) for u in created]


@router.patch("/users/{user_id}", response_model=UserPublic)
def update_user(
    user_id: uuid.UUID,
    payload: AdminUpdateUserRequest,
    current_user: User = Depends(require_permission("users.manage")),
    db: Session = Depends(get_db),
) -> UserPublic:
    target_user = db.get(User, user_id)
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    old = {
        "status": target_user.status.value,
        "department_id": str(target_user.department_id) if target_user.department_id else None,
        "roles": get_role_names(db, target_user),
    }
    if target_user.id == current_user.id and payload.status and payload.status != target_user.status.value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Administrators cannot change their own active status.")

    if payload.status is not None:
        try:
            target_user.status = UserStatus(payload.status)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid status.")
    if payload.department_id is not None:
        target_user.department_id = payload.department_id
    if payload.role is not None:
        _assign_role(db, target_user, payload.role, payload.department_id or target_user.department_id, primary=bool(payload.is_primary))

    record_audit(
        db,
        actor_id=current_user.id,
        action="USER_UPDATED_BY_ADMIN",
        target_type="user",
        target_id=str(target_user.id),
        old_value=old,
        new_value={
            "status": target_user.status.value,
            "department_id": str(target_user.department_id) if target_user.department_id else None,
            "roles": get_role_names(db, target_user),
        },
        details="User updated",
    )
    db.commit()
    db.refresh(target_user)
    return serialize_user(db, target_user)


@router.get("/departments", response_model=list[DepartmentPublic])
def list_departments(
    q: str | None = None,
    limit: int = 100,
    offset: int = 0,
    current_user: User = Depends(require_permission("departments.read")),
    db: Session = Depends(get_db),
) -> list[DepartmentPublic]:
    stmt = select(Department).order_by(Department.name.asc())
    items = list(db.scalars(stmt).all())
    if q:
        ql=q.lower(); items=[d for d in items if ql in d.name.lower() or ql in d.code.lower()]
    limit=min(max(limit,1),200); offset=max(offset,0)
    return [DepartmentPublic.model_validate(i) for i in items[offset:offset+limit]]


@router.post("/departments", response_model=DepartmentPublic, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreateRequest,
    current_user: User = Depends(require_permission("departments.manage")),
    db: Session = Depends(get_db),
) -> DepartmentPublic:
    existing = db.scalar(select(Department).where((Department.name == payload.name.strip()) | (Department.code == payload.code.strip().upper())))
    if existing:
        raise HTTPException(status_code=409, detail="Department already exists.")
    dept = Department(name=payload.name.strip(), code=payload.code.strip().upper())
    db.add(dept)
    db.flush()
    record_audit(db, actor_id=current_user.id, action="DEPARTMENT_CREATED", target_type="department", target_id=str(dept.id), old_value=None, new_value={"name": dept.name, "code": dept.code})
    db.commit()
    db.refresh(dept)
    return DepartmentPublic.model_validate(dept)


@router.get("/academic-years", response_model=list[AcademicYearPublic])
def list_academic_years(
    q: str | None = None,
    limit: int = 100,
    offset: int = 0,
    current_user: User = Depends(require_permission("academic_years.read")),
    db: Session = Depends(get_db),
) -> list[AcademicYearPublic]:
    items = list(db.scalars(select(AcademicYear).order_by(AcademicYear.name.desc())).all())
    if q:
        ql=q.lower(); items=[i for i in items if ql in i.name.lower()]
    limit=min(max(limit,1),200); offset=max(offset,0)
    return [AcademicYearPublic.model_validate(i) for i in items[offset:offset+limit]]


@router.post("/academic-years", response_model=AcademicYearPublic, status_code=status.HTTP_201_CREATED)
def create_academic_year(
    payload: AcademicYearCreateRequest,
    current_user: User = Depends(require_permission("academic_years.manage")),
    db: Session = Depends(get_db),
) -> AcademicYearPublic:
    existing = db.scalar(select(AcademicYear).where(AcademicYear.name == payload.name.strip()))
    if existing:
        raise HTTPException(status_code=409, detail="Academic year already exists.")
    ay = AcademicYear(name=payload.name.strip(), is_active=payload.is_active)
    db.add(ay)
    db.flush()
    record_audit(db, actor_id=current_user.id, action="ACADEMIC_YEAR_CREATED", target_type="academic_year", target_id=str(ay.id), old_value=None, new_value={"name": ay.name, "is_active": ay.is_active})
    db.commit()
    db.refresh(ay)
    return AcademicYearPublic.model_validate(ay)


@router.get("/batches", response_model=list[BatchPublic])
def list_batches(
    department_id: uuid.UUID | None = None,
    academic_year_id: uuid.UUID | None = None,
    q: str | None = None,
    limit: int = 100,
    offset: int = 0,
    current_user: User = Depends(require_permission("batches.read")),
    db: Session = Depends(get_db),
) -> list[BatchPublic]:
    scoped_ids = get_scoped_department_ids(db, current_user)
    if department_id is not None and scoped_ids is not None:
        assert_department_scope(db, current_user, department_id)

    stmt = select(Batch).order_by(Batch.created_at.desc())
    if scoped_ids is not None:
        stmt = stmt.where(Batch.department_id.in_(scoped_ids))
    if department_id:
        stmt = stmt.where(Batch.department_id == department_id)
    if academic_year_id:
        stmt = stmt.where(Batch.academic_year_id == academic_year_id)
    items = list(db.scalars(stmt).all())
    if q:
        ql=q.lower(); items=[i for i in items if ql in i.name.lower()]
    limit=min(max(limit,1),200); offset=max(offset,0)
    return [BatchPublic.model_validate(i) for i in items[offset:offset+limit]]


@router.post("/batches", response_model=BatchPublic, status_code=status.HTTP_201_CREATED)
def create_batch(
    payload: BatchCreateRequest,
    current_user: User = Depends(require_permission("batches.manage")),
    db: Session = Depends(get_db),
) -> BatchPublic:
    if not db.get(Department, payload.department_id):
        raise HTTPException(status_code=400, detail="Department not found.")
    if not db.get(AcademicYear, payload.academic_year_id):
        raise HTTPException(status_code=400, detail="Academic year not found.")
    existing = db.scalar(
        select(Batch).where(
            Batch.department_id == payload.department_id,
            Batch.academic_year_id == payload.academic_year_id,
            Batch.name == payload.name.strip(),
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="Batch already exists.")
    batch = Batch(
        department_id=payload.department_id,
        academic_year_id=payload.academic_year_id,
        name=payload.name.strip(),
        semester=payload.semester.strip() if payload.semester else None,
    )
    db.add(batch)
    db.flush()
    record_audit(db, actor_id=current_user.id, action="BATCH_CREATED", target_type="batch", target_id=str(batch.id), old_value=None, new_value={"name": batch.name, "department_id": str(batch.department_id)})
    db.commit()
    db.refresh(batch)
    return BatchPublic.model_validate(batch)


@router.get("/audit-logs", response_model=list[AuditLogPublic])
def list_audit_logs(
    limit: int = 50,
    current_user: User = Depends(require_permission("audit.read")),
    db: Session = Depends(get_db),
) -> list[AuditLogPublic]:
    capped_limit = min(max(limit, 1), 200)
    logs = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(capped_limit)).all()
    return [AuditLogPublic.model_validate(item) for item in logs]


class ProposalSettingsOut(BaseModel):
    min_proposals: int = 3
    max_proposals: int = 3
    max_pdf_size_kb: int = 200
    edit_window_hours: int = 48
    college_name: str = "Prakalp Institute of Technology"
    email_enabled: bool = False


class ProposalSettingsUpdate(BaseModel):
    min_proposals: int | None = Field(default=None, ge=1, le=3)
    max_proposals: int | None = Field(default=None, ge=1, le=3)
    max_pdf_size_kb: int | None = Field(default=None, ge=150, le=200)
    edit_window_hours: int | None = Field(default=None, ge=1, le=720)
    college_name: str | None = Field(default=None, min_length=2, max_length=160)
    email_enabled: bool | None = None


@router.get("/settings", response_model=ProposalSettingsOut)
def get_system_settings(
    current_user: User = Depends(require_permission("settings.read")),
    db: Session = Depends(get_db),
) -> ProposalSettingsOut:
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == "proposal_config"))
    val = row.value if row and isinstance(row.value, dict) else {}
    return ProposalSettingsOut(**val)


@router.patch("/settings", response_model=ProposalSettingsOut)
def update_system_settings(
    payload: ProposalSettingsUpdate,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> ProposalSettingsOut:
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == "proposal_config"))
    val = dict(row.value) if row and isinstance(row.value, dict) else ProposalSettingsOut().model_dump()
    if payload.min_proposals is not None:
        val["min_proposals"] = payload.min_proposals
    if payload.max_proposals is not None:
        val["max_proposals"] = payload.max_proposals
    if val["min_proposals"] > val["max_proposals"]:
        raise HTTPException(status_code=400, detail="min_proposals cannot exceed max_proposals.")
    if payload.max_pdf_size_kb is not None:
        if payload.max_pdf_size_kb not in {150, 200}:
            raise HTTPException(status_code=400, detail="max_pdf_size_kb must be 150 or 200.")
        val["max_pdf_size_kb"] = payload.max_pdf_size_kb
    if payload.edit_window_hours is not None:
        val["edit_window_hours"] = payload.edit_window_hours
    if payload.college_name is not None:
        val["college_name"] = payload.college_name.strip()
    if payload.email_enabled is not None:
        val["email_enabled"] = payload.email_enabled

    if not row:
        row = SystemSetting(key="proposal_config", value=val, updated_by=current_user.id)
        db.add(row)
    else:
        row.value = val
        row.updated_by = current_user.id
    record_audit(db, actor_id=current_user.id, action="SETTINGS_UPDATED", target_type="system_setting", target_id="proposal_config", new_value=val)
    db.commit()
    return ProposalSettingsOut(**val)
