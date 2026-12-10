"""Idempotent seed helper for roles, permissions, demo users, and sample data."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    AcademicYear,
    AuditLog,
    Batch,
    Department,
    Group,
    GroupMember,
    GuideAllocation,
    Permission,
    Project,
    ProjectStatus,
    Role,
    RolePermission,
    StudentProfile,
    User,
    UserRoleAssignment,
    UserStatus,
)
from app.security import hash_password

DEMO_PASSWORD = "Password123!"

ROLE_NAMES = ["ADMIN", "PRINCIPAL", "HOD", "COORDINATOR", "FACULTY", "STUDENT"]

# Minimal permission codes used by middleware/guards; matrix enforced in code + this table.
PERMISSIONS = [
    "users.manage", "users.read", "departments.manage", "departments.read",
    "groups.manage", "groups.read", "groups.approve",
    "projects.manage", "projects.read", "projects.approve",
    "guides.manage", "guides.approve",
    "milestones.manage", "milestones.read",
    "submissions.manage", "submissions.read",
    "reviews.manage", "reviews.read",
    "marks.manage", "marks.read", "marks.lock", "marks.publish",
    "rubrics.manage", "rubrics.read",
    "announcements.manage", "announcements.read",
    "reports.read", "audit.read",
]

ROLE_PERMS = {
    "ADMIN": PERMISSIONS,
    "PRINCIPAL": ["users.read","departments.read","groups.read","projects.read","projects.approve","guides.approve","milestones.read","submissions.read","reviews.read","marks.read","marks.publish","rubrics.read","announcements.manage","announcements.read","reports.read","audit.read"],
    "HOD": ["users.read","departments.read","groups.read","groups.approve","projects.read","projects.approve","guides.approve","milestones.read","submissions.read","reviews.read","reviews.manage","marks.read","marks.lock","rubrics.read","rubrics.manage","announcements.manage","announcements.read","reports.read"],
    "COORDINATOR": ["users.read","departments.read","groups.manage","groups.read","groups.approve","projects.read","guides.manage","milestones.read","submissions.read","reviews.manage","reviews.read","marks.manage","marks.read","rubrics.read","announcements.manage","announcements.read","reports.read"],
    "FACULTY": ["users.read","departments.read","groups.read","projects.read","projects.approve","milestones.manage","milestones.read","submissions.read","reviews.read","marks.manage","marks.read","rubrics.read","announcements.read","reports.read"],
    "STUDENT": ["departments.read","groups.manage","groups.read","projects.manage","projects.read","milestones.manage","milestones.read","submissions.manage","submissions.read","reviews.read","marks.read","announcements.read","reports.read"],
}


def _get_or_create_role(db: Session, name: str) -> Role:
    role = db.scalar(select(Role).where(Role.name == name))
    if role:
        return role
    role = Role(name=name, description=f"{name.title()} role")
    db.add(role)
    db.flush()
    return role


def _get_or_create_perm(db: Session, code: str) -> Permission:
    p = db.scalar(select(Permission).where(Permission.code == code))
    if p:
        return p
    p = Permission(code=code, description=code)
    db.add(p)
    db.flush()
    return p


def ensure_rbac(db: Session) -> dict[str, Role]:
    roles = {name: _get_or_create_role(db, name) for name in ROLE_NAMES}
    perms = {code: _get_or_create_perm(db, code) for code in PERMISSIONS}
    for role_name, codes in ROLE_PERMS.items():
        role = roles[role_name]
        existing = {rp.permission_id for rp in db.scalars(select(RolePermission).where(RolePermission.role_id == role.id)).all()}
        for code in codes:
            perm = perms[code]
            if perm.id not in existing:
                db.add(RolePermission(role_id=role.id, permission_id=perm.id))
    db.flush()
    return roles


def _assign_role(db: Session, user: User, role: Role, department: Department | None = None, *, primary: bool = False) -> None:
    existing = db.scalar(select(UserRoleAssignment).where(UserRoleAssignment.user_id == user.id, UserRoleAssignment.role_id == role.id, UserRoleAssignment.department_id == (department.id if department else None)))
    if existing:
        if primary:
            existing.is_primary = True
        return
    db.add(UserRoleAssignment(user_id=user.id, role_id=role.id, department_id=department.id if department else None, is_primary=primary))


def seed_demo_data(db: Session) -> None:
    roles = ensure_rbac(db)
    existing = db.scalar(select(User).where(User.email == "admin@projecthub.edu"))
    if existing:
        db.commit()
        return

    cse = Department(name="Computer Science & Engineering", code="CSE")
    db.add(cse)
    db.flush()
    ay = AcademicYear(name="2025-2026", is_active=True)
    db.add(ay)
    db.flush()
    batch = Batch(department_id=cse.id, academic_year_id=ay.id, name="CSE-2026", semester="VIII")
    db.add(batch)
    db.flush()

    def mk(email, name, role_name, dept=None, roll=None, status=UserStatus.ACTIVE, primary=True):
        u = User(email=email.lower(), full_name=name, password_hash=hash_password(DEMO_PASSWORD), status=status, department_id=dept.id if dept else None, is_email_verified=True)
        db.add(u)
        db.flush()
        _assign_role(db, u, roles[role_name], dept if role_name in {"HOD","COORDINATOR","FACULTY","STUDENT"} else None, primary=primary)
        if roll and dept:
            db.add(StudentProfile(user_id=u.id, roll_number=roll, department_id=dept.id, batch_id=batch.id))
        return u

    admin = mk("admin@projecthub.edu", "System Administrator", "ADMIN", None)
    principal = mk("principal@projecthub.edu", "Dr. Rajesh Deshmukh", "PRINCIPAL", None)
    hod = mk("hod.cse@projecthub.edu", "Dr. Meera Kulkarni", "HOD", cse)
    coord = mk("coordinator.cse@projecthub.edu", "Prof. Suresh Patil", "COORDINATOR", cse)
    # Coordinator is also a faculty member (multi-role) per spec example
    _assign_role(db, coord, roles["FACULTY"], cse, primary=False)
    faculty = mk("faculty@projecthub.edu", "Prof. Ananya Kulkarni", "FACULTY", cse)
    student = mk("student@projecthub.edu", "Sopan Munde", "STUDENT", cse, roll="CSE-2026-014")
    student2 = mk("student2@projecthub.edu", "Aarav Patil", "STUDENT", cse, roll="CSE-2026-022")

    group = Group(name="Alpha Neural Builders", department_id=cse.id, batch_id=batch.id, status="APPROVED", leader_id=student.id, max_members=4)
    db.add(group)
    db.flush()
    db.add(GroupMember(group_id=group.id, user_id=student.id, is_leader=True))
    db.add(GroupMember(group_id=group.id, user_id=student2.id, is_leader=False))
    db.add(GuideAllocation(group_id=group.id, faculty_id=faculty.id, is_primary=True, approved_by_hod=True))

    db.add(Project(group_id=group.id, title="AI-Assisted Academic Project Management", abstract="A role-governed platform for managing college project lifecycles from proposal to publication with audits and approvals.", domain="Software Systems", status=ProjectStatus.APPROVED))

    db.add(AuditLog(actor_id=admin.id, action="SEED", target_type="system", target_id="bootstrap", details="Seeded demo RBAC data"))
    db.commit()
