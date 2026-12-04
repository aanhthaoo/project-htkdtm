"""Unit test cho module quản trị TV2 (chặn tự hạ quyền/tự khóa tài khoản)."""

from types import SimpleNamespace

import pytest

from app.core.errors import ApiError
from app.routers.tv2 import admin as admin_mod


def test_patch_user_blocks_self_demotion_and_self_lock():
    current_admin = SimpleNamespace(id=10, email="admin@example.com", role="admin")

    with pytest.raises(ApiError) as exc1:
        admin_mod.patch_user(
            user_id=10,
            body=admin_mod.AdminUserPatch(role="investor"),
            admin=current_admin,
        )
    assert exc1.value.status_code == 400
    assert exc1.value.detail["code"] == "self_demotion"

    with pytest.raises(ApiError) as exc2:
        admin_mod.patch_user(
            user_id=10,
            body=admin_mod.AdminUserPatch(is_active=False),
            admin=current_admin,
        )
    assert exc2.value.status_code == 400
    assert exc2.value.detail["code"] == "self_demotion"
