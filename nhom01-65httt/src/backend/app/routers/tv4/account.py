
"""API quản lý hồ sơ cá nhân - TV4."""

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import text

from app import db
from app.core.deps import InvestorUser
from app.core.errors import ApiError
from app.core.security import hash_password, verify_password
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

class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(
        min_length=1,
        max_length=128,
        repr=False,
    )

    new_password: str = Field(
        min_length=8,
        max_length=72,
        repr=False,
    )

    @field_validator("new_password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if not value.strip():
            raise ValueError(
                "Mật khẩu không được để trống"
            )

        if len(value.encode("utf-8")) > 72:
            raise ValueError(
                "Mật khẩu vượt quá giới hạn 72 byte"
            )

        return value


class ChangePasswordResponse(BaseModel):
    message: str


@router.post(
    "/change-password",
    response_model=ChangePasswordResponse,
)
def change_password(
    body: ChangePasswordRequest,
    user: InvestorUser,
):
    """Đổi mật khẩu của tài khoản đang đăng nhập."""

    with db.get_engine().begin() as conn:
        row = conn.execute(
            text(
                """
                SELECT password_hash
                FROM app.users
                WHERE id = :user_id
                  AND is_active = true
                FOR UPDATE
                """
            ),
            {"user_id": user.id},
        ).mappings().first()

        if row is None:
            raise ApiError(
                401,
                "invalid_token",
                "Tài khoản không tồn tại hoặc đã bị khóa",
            )

        if not verify_password(
            body.current_password,
            row["password_hash"],
        ):
            raise ApiError(
                401,
                "invalid_credentials",
                "Mật khẩu hiện tại không chính xác",
            )

        if body.current_password == body.new_password:
            raise ApiError(
                400,
                "same_password",
                "Mật khẩu mới phải khác mật khẩu hiện tại",
            )

        new_hash = hash_password(body.new_password)

        conn.execute(
            text(
                """
                UPDATE app.users
                SET password_hash = :password_hash
                WHERE id = :user_id
                """
            ),
            {
                "password_hash": new_hash,
                "user_id": user.id,
            },
        )

    return ChangePasswordResponse(
        message="Đổi mật khẩu thành công"
    )
