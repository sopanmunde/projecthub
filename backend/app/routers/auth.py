"""Authentication endpoints: student registration, access requests, login, and profile."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_role_names, get_user_primary_group, record_audit, serialize_user
from app.models import Department, Role, StudentProfile, User, UserRoleAssignment, UserStatus
from app.schemas import AuthResponse, DepartmentPublic, LoginRequest, RegisterStudentRequest, RequestElevatedAccountRequest, UserPublic
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


def _assign_role(db: Session, user: User, role_name: str, department_id=None, *, primary: bool = False) -> None:
    role = db.scalar(select(Role).where(Role.name == role_name))
    if not role:
        raise HTTPException(status_code=500, detail=f"Role {role_name} is not configured.")
    existing = db.scalar(select(UserRoleAssignment).where(UserRoleAssignment.user_id == user.id, UserRoleAssignment.role_id == role.id, UserRoleAssignment.department_id == department_id))
    if existing:
        if primary:
            existing.is_primary = True
        return
    db.add(UserRoleAssignment(user_id=user.id, role_id=role.id, department_id=department_id, is_primary=primary))


@router.get("/departments", response_model=list[DepartmentPublic])
def list_public_departments(db: Session = Depends(get_db)) -> list[DepartmentPublic]:
    return list(db.scalars(select(Department).order_by(Department.name.asc())).all())


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_student(payload: RegisterStudentRequest, db: Session = Depends(get_db)) -> AuthResponse:
    normalized_email = payload.email.lower().strip()
    if db.scalar(select(User).where(User.email == normalized_email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    if payload.department_id and not db.get(Department, payload.department_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found.")

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        status=UserStatus.ACTIVE,
        department_id=payload.department_id,
        phone=payload.phone.strip() if payload.phone else None,
        is_email_verified=False,
    )
    db.add(user)
    db.flush()
    _assign_role(db, user, "STUDENT", payload.department_id, primary=True)

    if payload.roll_number:
        db.add(StudentProfile(user_id=user.id, roll_number=payload.roll_number.strip(), department_id=payload.department_id))

    record_audit(db, actor_id=user.id, action="STUDENT_REGISTERED", target_type="user", target_id=str(user.id), details=f"Registered {user.email}")
    db.commit()
    db.refresh(user)

    group = get_user_primary_group(db, user)
    token = create_access_token(
        user_id=str(user.id), email=user.email, name=user.full_name,
        roles=get_role_names(db, user), primary_role="STUDENT",
        department_id=str(user.department_id) if user.department_id else None,
        status=user.status.value,
    )
    return AuthResponse(access_token=token, user=serialize_user(db, user))


@router.post("/request-access", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
def request_elevated_access(payload: RequestElevatedAccountRequest, db: Session = Depends(get_db)) -> UserPublic:
    if payload.requested_role not in {"FACULTY", "PRINCIPAL", "HOD", "COORDINATOR"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Requested role is not allowed for self-service.")
    normalized_email = payload.email.lower().strip()
    if db.scalar(select(User).where(User.email == normalized_email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    if payload.department_id and not db.get(Department, payload.department_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found.")

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        status=UserStatus.PENDING,
        department_id=payload.department_id,
        phone=payload.phone.strip() if payload.phone else None,
        is_email_verified=False,
    )
    db.add(user)
    db.flush()
    _assign_role(db, user, payload.requested_role, payload.department_id, primary=True)
    record_audit(db, actor_id=user.id, action="ELEVATED_ACCESS_REQUESTED", target_type="user", target_id=str(user.id), details=f"Requested {payload.requested_role} access")
    db.commit()
    db.refresh(user)
    return serialize_user(db, user)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    normalized_email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if user.status == UserStatus.PENDING:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your account is pending Admin approval.")
    if user.status != UserStatus.ACTIVE:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Account is {user.status.value.lower()}. Contact an administrator.")

    role_names = get_role_names(db, user)
    primary = next((r.role.name for r in user.role_assignments if r.is_primary), (role_names[0] if role_names else None))
    group = get_user_primary_group(db, user) if "STUDENT" in role_names else None
    token = create_access_token(
        user_id=str(user.id), email=user.email, name=user.full_name,
        roles=role_names, primary_role=primary,
        department_id=str(user.department_id) if user.department_id else None,
        status=user.status.value,
    )
    return AuthResponse(access_token=token, user=serialize_user(db, user))


@router.get("/me", response_model=UserPublic)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserPublic:
    return serialize_user(db, current_user)
