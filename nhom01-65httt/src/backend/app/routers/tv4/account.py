
"""API quản lý hồ sơ cá nhân - TV4."""

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import text

from app import db
from app.core.deps import InvestorUser
from app.core.errors import ApiError
from app.routers.core_auth import UserOut

router = APIRouter(
    prefix="/api/auth",
    tags=["TV4: Tài khoản"],
)


class UpdateProfileRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(
        min_length=1,
        max_length=120,
    )

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError(
                "Họ tên không được để trống"
            )

        return value


@router.patch("/me", response_model=UserOut)
def update_profile(
    body: UpdateProfileRequest,
    user: InvestorUser,
):
    """Cập nhật hồ sơ của tài khoản đang đăng nhập."""

    with db.get_engine().begin() as conn:
        row = conn.execute(
            text(
                """
                UPDATE app.users
                SET full_name = :full_name
                WHERE id = :user_id
                  AND is_active = true
                RETURNING
                    id,
                    email,
                    full_name,
                    role,
                    created_at
                """
            ),
            {
                "full_name": body.full_name,
                "user_id": user.id,
            },
        ).mappings().first()

        if row is None:
            raise ApiError(
                401,
                "invalid_token",
                "Tài khoản không tồn tại hoặc đã bị khóa",
            )

    return UserOut(**dict(row))
