"""Add project registration workflow, proposal PDFs, guide preferences, deadlines, and settings.

Revision ID: 0004_project_registration_workflow
Revises: 0003_college_services
Create Date: 2026-12-14
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_proj_reg_workflow"
down_revision: Union[str, None] = "0003_college_services"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(insp, name: str) -> bool:
    return name in insp.get_table_names()


def _col_exists(insp, table: str, col: str) -> bool:
    return any(c["name"] == col for c in insp.get_columns(table))


def _idx_exists(insp, table: str, idx: str) -> bool:
    return any(i["name"] == idx for i in insp.get_indexes(table))


def _uq_exists(insp, table: str, uq: str) -> bool:
    return any(u["name"] == uq for u in insp.get_unique_constraints(table))


def _add_col_if_missing(insp, table: str, col: sa.Column) -> None:
    if not _col_exists(insp, table, col.name):
        op.add_column(table, col)


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    if not _table_exists(insp, "project_cycles"):
        op.create_table(
            "project_cycles",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("name", sa.String(length=120), nullable=False, unique=True),
            sa.Column("academic_year_id", sa.Uuid(), sa.ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )

    if not _table_exists(insp, "system_settings"):
        op.create_table(
            "system_settings",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("key", sa.String(length=64), nullable=False, unique=True),
            sa.Column("value", sa.JSON(), nullable=False),
            sa.Column("updated_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
    insp = sa.inspect(bind)
    if not _idx_exists(insp, "system_settings", "ix_system_settings_key"):
        op.create_index("ix_system_settings_key", "system_settings", ["key"], unique=True)

    for col in [
        sa.Column("college_name", sa.String(length=160), nullable=True),
        sa.Column("class_name", sa.String(length=32), nullable=True),
        sa.Column("semester", sa.String(length=16), nullable=True),
        sa.Column("section", sa.String(length=8), nullable=True),
    ]:
        _add_col_if_missing(insp, "student_profiles", col)

    for col in [
        sa.Column("registration_id", sa.String(length=32), nullable=True),
        sa.Column("group_number", sa.String(length=32), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("academic_year_id", sa.Uuid(), sa.ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True),
        sa.Column("project_cycle_id", sa.Uuid(), sa.ForeignKey("project_cycles.id", ondelete="SET NULL"), nullable=True),
        sa.Column("class_name", sa.String(length=32), nullable=True),
        sa.Column("semester", sa.String(length=16), nullable=True),
        sa.Column("section", sa.String(length=8), nullable=True),
        sa.Column("workflow_stage", sa.String(length=48), nullable=False, server_default="Draft"),
        sa.Column("final_decision", sa.String(length=32), nullable=False, server_default="Pending"),
        sa.Column("selected_proposal_id", sa.Uuid(), nullable=True),
        sa.Column("coordinator_comments", sa.Text(), nullable=True),
        sa.Column("hod_decision_reason", sa.Text(), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("edit_deadline", sa.DateTime(timezone=True), nullable=True),
    ]:
        _add_col_if_missing(insp, "groups", col)

    insp = sa.inspect(bind)
    if not _idx_exists(insp, "groups", "ix_groups_registration_id"):
        op.create_index("ix_groups_registration_id", "groups", ["registration_id"], unique=True)
    if not _idx_exists(insp, "groups", "ix_groups_project_cycle_id"):
        op.create_index("ix_groups_project_cycle_id", "groups", ["project_cycle_id"], unique=False)

    _add_col_if_missing(insp, "group_members", sa.Column("project_cycle_id", sa.Uuid(), sa.ForeignKey("project_cycles.id", ondelete="SET NULL"), nullable=True))
    insp = sa.inspect(bind)
    if not _idx_exists(insp, "group_members", "ix_group_members_project_cycle_id"):
        op.create_index("ix_group_members_project_cycle_id", "group_members", ["project_cycle_id"], unique=False)
    if _uq_exists(insp, "group_members", "uq_group_member_single_group"):
        op.drop_constraint("uq_group_member_single_group", "group_members", type_="unique")
    if not _uq_exists(insp, "group_members", "uq_group_member_user_cycle"):
        op.create_unique_constraint("uq_group_member_user_cycle", "group_members", ["user_id", "project_cycle_id"])

    _add_col_if_missing(insp, "guide_allocations", sa.Column("assigned_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True))
    _add_col_if_missing(insp, "guide_allocations", sa.Column("reason", sa.Text(), nullable=True))

    for col in [
        sa.Column("preference_order", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("visibility", sa.String(length=16), nullable=False, server_default="PRIVATE"),
        sa.Column("is_selected", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("pdf_file_name", sa.String(length=255), nullable=True),
        sa.Column("pdf_file_path", sa.String(length=512), nullable=True),
        sa.Column("pdf_file_size", sa.Integer(), nullable=True),
        sa.Column("pdf_mime_type", sa.String(length=64), nullable=True),
        sa.Column("pdf_uploaded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duplicate_override_reason", sa.Text(), nullable=True),
        sa.Column("guide_decision", sa.String(length=32), nullable=True),
        sa.Column("guide_comment", sa.Text(), nullable=True),
        sa.Column("guide_reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("hod_decision", sa.String(length=32), nullable=True),
        sa.Column("hod_comment", sa.Text(), nullable=True),
        sa.Column("hod_reviewed_at", sa.DateTime(timezone=True), nullable=True),
    ]:
        _add_col_if_missing(insp, "projects", col)

    if not _table_exists(insp, "guide_preferences"):
        op.create_table(
            "guide_preferences",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("group_id", sa.Uuid(), sa.ForeignKey("groups.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("faculty_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("preference_order", sa.Integer(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("group_id", "faculty_id", name="uq_guide_pref_group_faculty"),
            sa.UniqueConstraint("group_id", "preference_order", name="uq_guide_pref_group_order"),
        )

    if not _table_exists(insp, "guide_assignment_history"):
        op.create_table(
            "guide_assignment_history",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("group_id", sa.Uuid(), sa.ForeignKey("groups.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("faculty_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("assigned_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("action", sa.String(length=32), nullable=False),
            sa.Column("reason", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )

    if not _table_exists(insp, "deadline_history"):
        op.create_table(
            "deadline_history",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("group_id", sa.Uuid(), sa.ForeignKey("groups.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("previous_deadline", sa.DateTime(timezone=True), nullable=True),
            sa.Column("new_deadline", sa.DateTime(timezone=True), nullable=False),
            sa.Column("changed_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("reason", sa.Text(), nullable=False),
            sa.Column("reopened", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )

    if not _table_exists(insp, "workflow_events"):
        op.create_table(
            "workflow_events",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("group_id", sa.Uuid(), sa.ForeignKey("groups.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("project_id", sa.Uuid(), sa.ForeignKey("projects.id", ondelete="SET NULL"), nullable=True),
            sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("stage", sa.String(length=64), nullable=False),
            sa.Column("action", sa.String(length=64), nullable=False),
            sa.Column("comment", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )


def downgrade() -> None:
    op.drop_table("workflow_events")
    op.drop_table("deadline_history")
    op.drop_table("guide_assignment_history")
    op.drop_table("guide_preferences")
    for col in [
        "hod_reviewed_at", "hod_comment", "hod_decision",
        "guide_reviewed_at", "guide_comment", "guide_decision",
        "duplicate_override_reason", "pdf_uploaded_at", "pdf_mime_type",
        "pdf_file_size", "pdf_file_path", "pdf_file_name",
        "is_selected", "visibility", "preference_order",
    ]:
        op.drop_column("projects", col)
    op.drop_column("guide_allocations", "reason")
    op.drop_column("guide_allocations", "assigned_by")
    op.drop_constraint("uq_group_member_user_cycle", "group_members", type_="unique")
    op.create_unique_constraint("uq_group_member_single_group", "group_members", ["user_id"])
    op.drop_index("ix_group_members_project_cycle_id", table_name="group_members")
    op.drop_column("group_members", "project_cycle_id")
    op.drop_index("ix_groups_project_cycle_id", table_name="groups")
    op.drop_index("ix_groups_registration_id", table_name="groups")
    for col in [
        "edit_deadline", "submitted_at", "hod_decision_reason",
        "coordinator_comments", "selected_proposal_id", "final_decision",
        "workflow_stage", "section", "semester", "class_name",
        "project_cycle_id", "academic_year_id", "description",
        "group_number", "registration_id",
    ]:
        op.drop_column("groups", col)
    for col in ["section", "semester", "class_name", "college_name"]:
        op.drop_column("student_profiles", col)
    op.drop_index("ix_system_settings_key", table_name="system_settings")
    op.drop_table("system_settings")
    op.drop_table("project_cycles")
