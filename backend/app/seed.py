"""Idempotent seed helper for roles, permissions, demo users, and sample data."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    AcademicYear,
    Announcement,
    AuditLog,
    Batch,
    Department,
    Group,
    GroupMember,
    GroupStatus,
    GuideAllocation,
    GuidePreference,
    Milestone,
    Permission,
    Project,
    ProjectCycle,
    ProjectStatus,
    Result,
    Review,
    ReviewStatus,
    Role,
    RolePermission,
    RubricTemplate,
    StudentProfile,
    SystemSetting,
    Task,
    User,
    UserRoleAssignment,
    UserStatus,
    WorkflowEvent,
)
from app.rbac import PERMISSIONS, ROLE_NAMES, ROLE_PERMISSIONS
from app.security import hash_password

DEMO_PASSWORD = "Password123!"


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
    for role_name, codes in ROLE_PERMISSIONS.items():
        role = roles[role_name]
        desired_ids = {perms[code].id for code in codes}
        existing = list(db.scalars(select(RolePermission).where(RolePermission.role_id == role.id)).all())
        for link in existing:
            if link.permission_id not in desired_ids:
                db.delete(link)
        existing_ids = {link.permission_id for link in existing}
        for permission_id in desired_ids - existing_ids:
            db.add(RolePermission(role_id=role.id, permission_id=permission_id))
    db.flush()
    return roles


def ensure_default_settings(db: Session) -> None:
    defaults = {
        "proposal_config": {
            "min_proposals": 3,
            "max_proposals": 3,
            "max_pdf_size_kb": 200,
            "edit_window_hours": 48,
            "college_name": "Prakalp Institute of Technology",
            "email_enabled": False,
        }
    }
    for key, val in defaults.items():
        if not db.scalar(select(SystemSetting).where(SystemSetting.key == key)):
            db.add(SystemSetting(key=key, value=val))
    db.flush()


def _assign_role(db: Session, user: User, role: Role, department: Department | None = None, *, primary: bool = False) -> None:
    if primary:
        for assignment in db.scalars(select(UserRoleAssignment).where(UserRoleAssignment.user_id == user.id, UserRoleAssignment.is_primary.is_(True))).all():
            assignment.is_primary = False
    existing = db.scalar(select(UserRoleAssignment).where(UserRoleAssignment.user_id == user.id, UserRoleAssignment.role_id == role.id, UserRoleAssignment.department_id == (department.id if department else None)))
    if existing:
        if primary:
            existing.is_primary = True
        return
    db.add(UserRoleAssignment(user_id=user.id, role_id=role.id, department_id=department.id if department else None, is_primary=primary))


DEFAULT_DEPARTMENTS: tuple[tuple[str, str], ...] = (
    ("CSE", "Computer Science and Engineering"),
    ("CE", "Computer Engineering"),
    ("IT", "Information Technology"),
    ("AI", "Artificial Intelligence"),
    ("AIDS", "Artificial Intelligence and Data Science"),
    ("AIML", "Artificial Intelligence and Machine Learning"),
    ("CSBS", "Computer Science and Business Systems"),
    ("ECE", "Electronics and Communication Engineering"),
    ("ENTC", "Electronics and Telecommunication Engineering"),
    ("ECM", "Electronics and Computer Engineering"),
    ("EE", "Electrical Engineering"),
    ("EEE", "Electrical and Electronics Engineering"),
    ("EIE", "Electronics and Instrumentation Engineering"),
    ("ME", "Mechanical Engineering"),
    ("MCT", "Mechatronics Engineering"),
    ("ARB", "Automation and Robotics"),
    ("AU", "Automobile Engineering"),
    ("IPE", "Industrial and Production Engineering"),
    ("CIV", "Civil Engineering"),
    ("EV", "Environmental Engineering"),
    ("CH", "Chemical Engineering"),
    ("MMT", "Metallurgical and Materials Engineering"),
    ("MIN", "Mining Engineering"),
    ("BT", "Biotechnology"),
    ("BM", "Biomedical Engineering"),
    ("AG", "Agricultural Engineering"),
    ("AE", "Aeronautical Engineering"),
    ("AO", "Aerospace Engineering"),
)


def ensure_departments(db: Session) -> None:
    existing = list(db.scalars(select(Department)).all())
    existing_codes = {d.code.strip().upper() for d in existing}
    existing_names = {d.name.strip().lower() for d in existing}
    for code, name in DEFAULT_DEPARTMENTS:
        if code.upper() in existing_codes or name.lower() in existing_names:
            continue
        db.add(Department(name=name, code=code))
        existing_codes.add(code.upper())
        existing_names.add(name.lower())
    db.flush()


def seed_demo_data(db: Session) -> None:
    roles = ensure_rbac(db)
    ensure_default_settings(db)
    existing = db.scalar(select(User).where(User.email == "admin@prakalp.edu"))
    if existing:
        ensure_departments(db)
        db.commit()
        return

    cse = Department(name="Computer Science & Engineering", code="CSE")
    ece = Department(name="Electronics & Communication", code="ECE")
    mech = Department(name="Mechanical Engineering", code="MECH")
    db.add_all([cse, ece, mech])
    db.flush()

    ay = AcademicYear(name="2025-2026", is_active=True)
    db.add(ay)
    db.flush()

    cycle = ProjectCycle(name="2025-2026 Final Year Capstone", academic_year_id=ay.id, is_active=True)
    db.add(cycle)
    db.flush()

    batch_cse = Batch(department_id=cse.id, academic_year_id=ay.id, name="CSE-2026", semester="8")
    batch_ece = Batch(department_id=ece.id, academic_year_id=ay.id, name="ECE-2026", semester="8")
    db.add_all([batch_cse, batch_ece])
    db.flush()

    def mk(
        email: str,
        name: str,
        role_name: str,
        dept: Department | None = None,
        roll: str | None = None,
        batch: Batch | None = None,
        class_name: str | None = "Final Year",
        semester: str | None = "8",
        section: str | None = "A",
        status: UserStatus = UserStatus.ACTIVE,
        primary: bool = True,
    ) -> User:
        u = User(
            email=email.lower(),
            full_name=name,
            password_hash=hash_password(DEMO_PASSWORD),
            status=status,
            department_id=dept.id if dept else None,
            is_email_verified=True,
        )
        db.add(u)
        db.flush()
        _assign_role(db, u, roles[role_name], dept if role_name in {"HOD", "COORDINATOR", "FACULTY", "STUDENT"} else None, primary=primary)
        if roll and dept:
            db.add(
                StudentProfile(
                    user_id=u.id,
                    roll_number=roll,
                    college_name="Prakalp Institute of Technology",
                    department_id=dept.id,
                    batch_id=batch.id if batch else None,
                    class_name=class_name,
                    semester=semester,
                    section=section,
                )
            )
        return u

    admin = mk("admin@prakalp.edu", "System Administrator", "ADMIN", None)
    principal = mk("principal@prakalp.edu", "Dr. Rajesh Deshmukh", "PRINCIPAL", None)
    hod = mk("hod.cse@prakalp.edu", "Dr. Meera Kulkarni", "HOD", cse)
    hod_ece = mk("hod.ece@prakalp.edu", "Dr. Vikram Joshi", "HOD", ece)
    coord = mk("coordinator.cse@prakalp.edu", "Prof. Suresh Patil", "COORDINATOR", cse)
    _assign_role(db, coord, roles["FACULTY"], cse, primary=False)
    batch_cse.coordinator_id = coord.id

    faculty = mk("faculty@prakalp.edu", "Prof. Ananya Kulkarni", "FACULTY", cse)
    faculty2 = mk("faculty2@prakalp.edu", "Dr. Rohan Deshpande", "FACULTY", cse)
    faculty3 = mk("faculty3@prakalp.edu", "Prof. Sneha Nair", "FACULTY", ece)

    student = mk("student@prakalp.edu", "Sopan Munde", "STUDENT", cse, roll="CSE-2026-014", batch=batch_cse)
    student2 = mk("student2@prakalp.edu", "Aarav Patil", "STUDENT", cse, roll="CSE-2026-022", batch=batch_cse)
    mk("student3@prakalp.edu", "Priya Sharma", "STUDENT", ece, roll="ECE-2026-009", batch=batch_ece)
    mk("student4@prakalp.edu", "Kabir Verma", "STUDENT", mech, roll="MECH-2026-011")

    now = datetime.now(timezone.utc)

    # Group 1: Alpha Neural Builders (CSE, Approved project with milestones, rubric, guide)
    group = Group(
        name="Alpha Neural Builders",
        registration_id="REG-2026-ALPHA1",
        group_number="G-01",
        description="AI-assisted academic project management & workflow automation",
        department_id=cse.id,
        batch_id=batch_cse.id,
        academic_year_id=ay.id,
        project_cycle_id=cycle.id,
        class_name="Final Year",
        semester="8",
        section="A",
        status=GroupStatus.APPROVED,
        workflow_stage="Completed",
        final_decision="Approved",
        submitted_at=now - timedelta(days=10),
        edit_deadline=now - timedelta(days=8),
        leader_id=student.id,
        max_members=4,
    )
    db.add(group)
    db.flush()
    db.add(GroupMember(group_id=group.id, user_id=student.id, project_cycle_id=cycle.id, is_leader=True))
    db.add(GroupMember(group_id=group.id, user_id=student2.id, project_cycle_id=cycle.id, is_leader=False))
    db.add(GuideAllocation(group_id=group.id, faculty_id=faculty.id, assigned_by=coord.id, is_primary=True, approved_by_hod=True))
    db.add_all([
        GuidePreference(group_id=group.id, faculty_id=faculty.id, preference_order=1),
        GuidePreference(group_id=group.id, faculty_id=faculty2.id, preference_order=2),
        GuidePreference(group_id=group.id, faculty_id=faculty3.id, preference_order=3),
    ])

    proj1 = Project(
        group_id=group.id,
        title="AI-Assisted Academic Project Management",
        abstract="A role-governed platform for managing college project lifecycles from proposal to publication with audits and approvals.",
        domain="Software Systems",
        preference_order=1,
        visibility="PUBLIC",
        is_selected=True,
        guide_decision="RECOMMENDED",
        guide_comment="Strong architecture and clear RBAC scope.",
        guide_reviewed_at=now - timedelta(days=6),
        hod_decision="APPROVED",
        hod_comment="Approved for capstone execution.",
        hod_reviewed_at=now - timedelta(days=5),
        guide_approved_by=faculty.id,
        hod_approved_by=hod.id,
        status=ProjectStatus.APPROVED,
    )
    db.add(proj1)
    db.flush()
    group.selected_proposal_id = proj1.id

    db.add_all([
        WorkflowEvent(group_id=group.id, project_id=proj1.id, actor_id=student.id, stage="Group Registration", action="SUBMITTED", comment="Group registered with 2 members"),
        WorkflowEvent(group_id=group.id, project_id=proj1.id, actor_id=coord.id, stage="Proposal Selection", action="PROPOSAL_SELECTED", comment="Selected Proposal 1"),
        WorkflowEvent(group_id=group.id, project_id=proj1.id, actor_id=coord.id, stage="Guide Assignment", action="GUIDE_ASSIGNED", comment="Assigned Prof. Ananya Kulkarni"),
        WorkflowEvent(group_id=group.id, project_id=proj1.id, actor_id=faculty.id, stage="Faculty Review", action="RECOMMENDED", comment="Recommended for HOD approval"),
        WorkflowEvent(group_id=group.id, project_id=proj1.id, actor_id=hod.id, stage="HOD Final Approval", action="APPROVED", comment="Approved"),
    ])

    ms1 = Milestone(
        project_id=proj1.id,
        title="System Design & Architecture",
        description="Complete ER diagram, API contract, and RBAC matrix.",
        due_date=now + timedelta(days=14),
        status="IN_PROGRESS",
    )
    db.add(ms1)
    db.flush()
    db.add(Task(milestone_id=ms1.id, title="Finalize PostgreSQL schema", status="DONE", assigned_to=student.id))
    db.add(Task(milestone_id=ms1.id, title="Implement PDF validation service", status="TODO", assigned_to=student2.id))

    rubric_cse = RubricTemplate(
        department_id=cse.id,
        name="Final Year Capstone Rubric",
        criteria={"Innovation": 25, "Architecture": 25, "Implementation": 30, "Documentation": 20},
    )
    db.add(rubric_cse)
    db.flush()

    # Group 2: ECE group with a locked result awaiting Principal publication
    ece_student = db.scalar(select(User).where(User.email == "student3@prakalp.edu"))
    if ece_student:
        grp_ece = Group(
            name="Quantum Signal Pioneers",
            registration_id="REG-2026-ECE001",
            group_number="G-02",
            department_id=ece.id,
            batch_id=batch_ece.id,
            academic_year_id=ay.id,
            project_cycle_id=cycle.id,
            class_name="Final Year",
            semester="8",
            section="A",
            status=GroupStatus.APPROVED,
            workflow_stage="Completed",
            final_decision="Approved",
            leader_id=ece_student.id,
            max_members=4,
        )
        db.add(grp_ece)
        db.flush()
        db.add(GroupMember(group_id=grp_ece.id, user_id=ece_student.id, project_cycle_id=cycle.id, is_leader=True))
        db.add(GuideAllocation(group_id=grp_ece.id, faculty_id=faculty3.id, assigned_by=hod_ece.id, is_primary=True, approved_by_hod=True))
        proj_ece = Project(
            group_id=grp_ece.id,
            title="Smart Grid Edge Telemetry Node",
            abstract="Low-power FPGA and RF telemetry node for real-time smart grid fault detection.",
            domain="Embedded Systems",
            preference_order=1,
            visibility="PUBLIC",
            is_selected=True,
            status=ProjectStatus.LOCKED,
            hod_approved_by=hod_ece.id,
        )
        db.add(proj_ece)
        db.flush()
        grp_ece.selected_proposal_id = proj_ece.id
        db.add(Review(project_id=proj_ece.id, title="Final Jury", scheduled_at=now - timedelta(days=2), panel="ECE Panel", room="ECE-201", status=ReviewStatus.COMPLETED, approved_by_hod=True, approved_by_id=hod_ece.id))
        db.add(Result(project_id=proj_ece.id, total_marks=88, grade="A", submitted_to_hod=True, locked_by_hod=True, remarks="Ready for publication"))

    db.add(Announcement(author_id=principal.id, title="Capstone Registration Open", body="All Final Year groups must submit 3 proposals with PDFs before the cycle deadline.", scope="COLLEGE"))
    db.add(AuditLog(actor_id=admin.id, action="SEED", target_type="system", target_id="bootstrap", details="Seeded demo RBAC data"))
    db.commit()
