import sqlalchemy as sa
from alembic import op

revision = "002"
down_revision = "001"


def upgrade():
    op.add_column("accounts", sa.Column("verified_email", sa.String(), nullable=True))
    op.create_table(
        "email_codes",
        sa.Column("email", sa.String(), primary_key=True),
        sa.Column("purpose", sa.String(), primary_key=True),
        sa.Column("digest", sa.String(), nullable=False),
        sa.Column("subject", sa.String(), nullable=True),
        sa.Column("sent", sa.BigInteger(), nullable=False),
        sa.Column("remaining", sa.Integer(), nullable=False),
    )


def downgrade():
    op.drop_table("email_codes")
    op.drop_column("accounts", "verified_email")
