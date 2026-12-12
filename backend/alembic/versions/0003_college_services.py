"""College services and department modules.

Revision ID: 0003_college_services
Revises: 0002_rbac_constraints
Create Date: 2026-12-10
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0003_college_services"
down_revision: Union[str, None] = "0002_rbac_constraints"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
