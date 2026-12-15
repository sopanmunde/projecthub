"""Add ERP import workflow, faculty_profiles, marks_visibility, review_rounds, attendance, principal_queries, and export_logs.

Revision ID: 0005_cpms_erp_reviews_queries
Revises: 0004_proj_reg_workflow
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_cpms_erp_reviews_queries"
down_revision: Union[str, None] = "0004_proj_reg_workflow"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(insp, name: str) -> bool:
    return name in insp.get_table_names()


def _col_exists(insp, table: str, col: str) -> bool:
    return any(c["name"] == col for c in insp.get_columns(table))


def _idx_exists(insp, table: str, idx: str) -> bool:
    return any(i["name"] == idx for i in insp.get_indexes(table))


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    if _table_exists(insp, "user_roles") and not _col_exists(insp, "user_roles", "academic_year_id"):
        op.add_column("user_roles", sa.Column("academic_year_id", sa.Uuid(), sa.ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True))
    if _table_exists(insp, "user_roles") and not _idx_exists(insp, "user_roles", "ix_user_roles_academic_year_id"):
        op.create_index("ix_user_roles_academic_year_id", "user_roles", ["academic_year_id"])

    if _table_exists(insp, "student_profiles"):
        if not _col_exists(insp, "student_profiles", "erp_id"):
            op.add_column("student_profiles", sa.Column("erp_id", sa.String(64), nullable=True))
        if not _col_exists(insp, "student_profiles", "admission_status"):
            op.add_column("student_profiles", sa.Column("admission_status", sa.String(40), server_default="REGULAR", nullable=True))
        if not _idx_exists(insp, "student_profiles", "ix_student_profiles_erp_id"):
            op.create_index("ix_student_profiles_erp_id", "student_profiles", ["erp_id"])

    if not _table_exists(insp, "faculty_profiles"):
        op.create_table(
            "faculty_profiles",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
            sa.Column("faculty_code", sa.String(64), nullable=True),
            sa.Column("designation", sa.String(100), nullable=True),
            sa.Column("employment_status", sa.String(40), server_default="ACTIVE", nullable=False),
            sa.Column("max_groups", sa.Integer(), server_default="4", nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_faculty_profiles_faculty_code", "faculty_profiles", ["faculty_code"])

    if not _table_exists(insp, "upload_batches"):
        op.create_table(
            "upload_batches",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("uploaded_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("import_type", sa.String(24), nullable=False),
            sa.Column("file_name", sa.String(255), nullable=False),
            sa.Column("academic_year_id", sa.Uuid(), sa.ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True),
            sa.Column("status", sa.String(24), server_default="PREVIEW", nullable=False),
            sa.Column("total_rows", sa.Integer(), server_default="0", nullable=False),
            sa.Column("valid_rows", sa.Integer(), server_default="0", nullable=False),
            sa.Column("invalid_rows", sa.Integer(), server_default="0", nullable=False),
            sa.Column("duplicate_rows", sa.Integer(), server_default="0", nullable=False),
            sa.Column("inserted_rows", sa.Integer(), server_default="0", nullable=False),
            sa.Column("updated_rows", sa.Integer(), server_default="0", nullable=False),
            sa.Column("failed_rows", sa.Integer(), server_default="0", nullable=False),
            sa.Column("column_mapping", sa.JSON(), nullable=True),
            sa.Column("preview_rows", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_upload_batches_uploaded_by", "upload_batches", ["uploaded_by"])

    if not _table_exists(insp, "upload_errors"):
        op.create_table(
            "upload_errors",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("batch_id", sa.Uuid(), sa.ForeignKey("upload_batches.id", ondelete="CASCADE"), nullable=False),
            sa.Column("row_number", sa.Integer(), nullable=False),
            sa.Column("field_name", sa.String(100), nullable=True),
            sa.Column("error_message", sa.Text(), nullable=False),
            sa.Column("raw_row", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_upload_errors_batch_id", "upload_errors", ["batch_id"])

    if not _table_exists(insp, "duplicate_candidates"):
        op.create_table(
            "duplicate_candidates",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("batch_id", sa.Uuid(), sa.ForeignKey("upload_batches.id", ondelete="CASCADE"), nullable=False),
            sa.Column("row_number", sa.Integer(), nullable=False),
            sa.Column("existing_user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
            sa.Column("incoming_data", sa.JSON(), nullable=False),
            sa.Column("match_reasons", sa.JSON(), nullable=False),
            sa.Column("resolution_status", sa.String(24), server_default="PENDING", nullable=False),
            sa.Column("resolved_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("resolution_note", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_duplicate_candidates_batch_id", "duplicate_candidates", ["batch_id"])

    if not _table_exists(insp, "marks_visibility"):
        op.create_table(
            "marks_visibility",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("department_id", sa.Uuid(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=True),
            sa.Column("academic_year_id", sa.Uuid(), sa.ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=True),
            sa.Column("is_visible", sa.Boolean(), server_default="false", nullable=False),
            sa.Column("hod_requested_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("hod_requested_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("hod_request_note", sa.Text(), nullable=True),
            sa.Column("updated_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_marks_visibility_department_id", "marks_visibility", ["department_id"])

    if not _table_exists(insp, "review_rounds"):
        op.create_table(
            "review_rounds",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("name", sa.String(120), nullable=False),
            sa.Column("round_number", sa.Integer(), server_default="1", nullable=False),
            sa.Column("department_id", sa.Uuid(), sa.ForeignKey("departments.id", ondelete="SET NULL"), nullable=True),
            sa.Column("academic_year_id", sa.Uuid(), sa.ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True),
            sa.Column("max_marks", sa.Integer(), server_default="100", nullable=False),
            sa.Column("start_date", sa.DateTime(timezone=True), nullable=True),
            sa.Column("end_date", sa.DateTime(timezone=True), nullable=True),
            sa.Column("instructions", sa.Text(), nullable=True),
            sa.Column("created_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_review_rounds_department_id", "review_rounds", ["department_id"])

    if not _table_exists(insp, "attendance"):
        op.create_table(
            "attendance",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("review_id", sa.Uuid(), sa.ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False),
            sa.Column("student_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("status", sa.String(20), server_default="PRESENT", nullable=False),
            sa.Column("marked_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("remarks", sa.String(255), nullable=True),
            sa.Column("marked_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("review_id", "student_id", name="uq_review_student_attendance"),
        )
        op.create_index("ix_attendance_review_id", "attendance", ["review_id"])
        op.create_index("ix_attendance_student_id", "attendance", ["student_id"])

    if not _table_exists(insp, "principal_queries"):
        op.create_table(
            "principal_queries",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("created_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("target_user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("department_id", sa.Uuid(), sa.ForeignKey("departments.id", ondelete="SET NULL"), nullable=True),
            sa.Column("group_id", sa.Uuid(), sa.ForeignKey("groups.id", ondelete="SET NULL"), nullable=True),
            sa.Column("subject", sa.String(200), nullable=False),
            sa.Column("message", sa.Text(), nullable=False),
            sa.Column("status", sa.String(24), server_default="OPEN", nullable=False),
            sa.Column("response", sa.Text(), nullable=True),
            sa.Column("responded_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_principal_queries_created_by", "principal_queries", ["created_by"])
        op.create_index("ix_principal_queries_target_user_id", "principal_queries", ["target_user_id"])

    if not _table_exists(insp, "export_logs"):
        op.create_table(
            "export_logs",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("export_type", sa.String(64), nullable=False),
            sa.Column("file_format", sa.String(20), nullable=False),
            sa.Column("filters", sa.JSON(), nullable=True),
            sa.Column("record_count", sa.Integer(), server_default="0", nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_export_logs_user_id", "export_logs", ["user_id"])


def downgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    for tbl in (
        "export_logs",
        "principal_queries",
        "attendance",
        "review_rounds",
        "marks_visibility",
        "duplicate_candidates",
        "upload_errors",
        "upload_batches",
        "faculty_profiles",
    ):
        if _table_exists(insp, tbl):
            op.drop_table(tbl)
    if _table_exists(insp, "student_profiles") and _col_exists(insp, "student_profiles", "admission_status"):
        op.drop_column("student_profiles", "admission_status")
    if _table_exists(insp, "student_profiles") and _col_exists(insp, "student_profiles", "erp_id"):
        op.drop_column("student_profiles", "erp_id")
    if _table_exists(insp, "user_roles") and _col_exists(insp, "user_roles", "academic_year_id"):
        op.drop_column("user_roles", "academic_year_id")
