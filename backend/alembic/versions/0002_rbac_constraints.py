"""Add RBAC and group integrity constraints.

Revision ID: 0002_rbac_constraints
Revises: 0001_initial_schema
Create Date: 2026-12-10
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_rbac_constraints"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _dedupe_rbac(connection: sa.Connection) -> None:
    is_postgres = connection.dialect.name == "postgresql"
    false = "FALSE" if is_postgres else "0"
    true = "TRUE" if is_postgres else "1"
    op.execute(
        f"""
        UPDATE user_roles SET is_primary = {false} WHERE id IN (
            SELECT id FROM (
                SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at, id) AS rn
                FROM user_roles WHERE is_primary = {true}
            ) ranked WHERE rn > 1
        )
        """
    )
    op.execute(
        """
        DELETE FROM group_members WHERE id IN (
            SELECT id FROM (
                SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY is_leader DESC, created_at, id) AS rn
                FROM group_members
            ) ranked WHERE rn > 1
        )
        """
    )
    op.execute(
        f"""
        UPDATE guide_allocations SET is_primary = {false} WHERE id IN (
            SELECT id FROM (
                SELECT id, ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY created_at, id) AS rn
                FROM guide_allocations WHERE is_primary = {true}
            ) ranked WHERE rn > 1
        )
        """
    )
    op.execute(
        """
        DELETE FROM guide_allocations WHERE id IN (
            SELECT id FROM (
                SELECT id, ROW_NUMBER() OVER (PARTITION BY group_id, faculty_id ORDER BY is_primary DESC, created_at, id) AS rn
                FROM guide_allocations
            ) ranked WHERE rn > 1
        )
        """
    )


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    _dedupe_rbac(bind)

    group_columns = {column["name"]: column for column in inspector.get_columns("groups")}
    if not group_columns["leader_id"]["nullable"]:
        with op.batch_alter_table("groups") as batch:
            batch.alter_column("leader_id", existing_type=sa.Uuid(), nullable=True)
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE groups DROP CONSTRAINT IF EXISTS groups_leader_id_fkey")
        op.create_foreign_key("groups_leader_id_fkey", "groups", "users", ["leader_id"], ["id"], ondelete="SET NULL")

    member_constraints = {item["name"] for item in sa.inspect(bind).get_unique_constraints("group_members")}
    if "uq_group_member_single_group" not in member_constraints:
        with op.batch_alter_table("group_members") as batch:
            batch.create_unique_constraint("uq_group_member_single_group", ["user_id"])

    guide_constraints = {item["name"] for item in sa.inspect(bind).get_unique_constraints("guide_allocations")}
    if "uq_guide_group_faculty" not in guide_constraints:
        with op.batch_alter_table("guide_allocations") as batch:
            batch.create_unique_constraint("uq_guide_group_faculty", ["group_id", "faculty_id"])

    role_indexes = {item["name"] for item in sa.inspect(bind).get_indexes("user_roles")}
    if "uq_user_primary_role" not in role_indexes:
        op.create_index(
            "uq_user_primary_role",
            "user_roles",
            ["user_id"],
            unique=True,
            sqlite_where=sa.text("is_primary = 1"),
            postgresql_where=sa.text("is_primary"),
        )

    guide_indexes = {item["name"] for item in sa.inspect(bind).get_indexes("guide_allocations")}
    if "uq_group_primary_guide" not in guide_indexes:
        op.create_index(
            "uq_group_primary_guide",
            "guide_allocations",
            ["group_id"],
            unique=True,
            sqlite_where=sa.text("is_primary = 1"),
            postgresql_where=sa.text("is_primary"),
        )


def downgrade() -> None:
    guide_indexes = {item["name"] for item in sa.inspect(op.get_bind()).get_indexes("guide_allocations")}
    if "uq_group_primary_guide" in guide_indexes:
        op.drop_index("uq_group_primary_guide", table_name="guide_allocations")

    role_indexes = {item["name"] for item in sa.inspect(op.get_bind()).get_indexes("user_roles")}
    if "uq_user_primary_role" in role_indexes:
        op.drop_index("uq_user_primary_role", table_name="user_roles")

    guide_constraints = {item["name"] for item in sa.inspect(op.get_bind()).get_unique_constraints("guide_allocations")}
    if "uq_guide_group_faculty" in guide_constraints:
        with op.batch_alter_table("guide_allocations") as batch:
            batch.drop_constraint("uq_guide_group_faculty", type_="unique")

    member_constraints = {item["name"] for item in sa.inspect(op.get_bind()).get_unique_constraints("group_members")}
    if "uq_group_member_single_group" in member_constraints:
        with op.batch_alter_table("group_members") as batch:
            batch.drop_constraint("uq_group_member_single_group", type_="unique")
