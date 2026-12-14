import sqlalchemy as sa
from alembic import op

revision = "003"
down_revision = "002"


def upgrade():
    op.add_column("accounts", sa.Column("nickname", sa.String(32)))
    op.add_column("accounts", sa.Column("avatar", sa.Text()))


def downgrade():
    op.drop_column("accounts", "avatar")
    op.drop_column("accounts", "nickname")
