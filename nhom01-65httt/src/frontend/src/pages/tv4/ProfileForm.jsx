
import { useEffect, useState } from "react";
import { api } from "../../api/client.js";
import { ROLE_LABEL } from "../../auth/roles.js";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import Spinner from "../../components/Spinner.jsx";

export default function ProfileForm() {
  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Lấy thông tin tài khoản
  useEffect(() => {
    let cancelled = false;

    api("/api/auth/me")
      .then((data) => {
        if (!cancelled) {
          setProfile(data);
          setFullName(data.full_name || "");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Cập nhật họ tên
  async function handleSubmit(event) {
    event.preventDefault();

    setError(null);
    setSuccess(null);

    const name = fullName.trim();

    if (!name) {
      setError("Họ tên không được để trống.");
      return;
    }

    if (name.length > 120) {
      setError("Họ tên không được vượt quá 120 ký tự.");
      return;
    }

    setSaving(true);

    try {
      const data = await api("/api/auth/me", {
        method: "PATCH",
        body: {
          full_name: name,
        },
      });

      setProfile(data);
      setFullName(data.full_name || "");
      setSuccess("Cập nhật hồ sơ thành công.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Hủy thay đổi
  function handleReset() {
    setFullName(profile?.full_name || "");
    setError(null);
    setSuccess(null);
  }

  return (
    <Card title="Thông tin cá nhân">
      {loading && <Spinner />}

      <div className="space-y-3">
        {error && (
          <Alert kind="error">{error}</Alert>
        )}

        {success && (
          <Alert kind="success">{success}</Alert>
        )}
      </div>

      {!loading && profile && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-4"
        >
          {/* Thông tin đại diện */}
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-2xl font-bold text-blue-600">
              {(profile.full_name || profile.email || "?")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <h3 className="text-lg font-semibold">
                {profile.full_name || "Người dùng"}
              </h3>

              <p className="text-sm text-slate-500">
                {ROLE_LABEL[profile.role] || profile.role}
              </p>
            </div>
          </div>

          {/* Họ tên */}
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1 block text-sm font-medium"
            >
              Họ và tên
            </label>

            <input
              id="profile-name"
              type="text"
              required
              maxLength={120}
              value={fullName}
              disabled={saving}
              onChange={(e) => {
                setFullName(e.target.value);
                setSuccess(null);
              }}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Email chỉ đọc */}
          <div>
            <label
              htmlFor="profile-email"
              className="mb-1 block text-sm font-medium"
            >
              Email
            </label>

            <input
              id="profile-email"
              type="email"
              value={profile.email || ""}
              readOnly
              className="w-full cursor-not-allowed rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-sm"
            />

            <p className="mt-1 text-xs text-slate-500">
              Email đăng nhập không thể thay đổi.
            </p>
          </div>

          {/* Vai trò chỉ đọc */}
          <div>
            <label
              htmlFor="profile-role"
              className="mb-1 block text-sm font-medium"
            >
              Vai trò
            </label>

            <input
              id="profile-role"
              type="text"
              value={
                ROLE_LABEL[profile.role] || profile.role
              }
              readOnly
              className="w-full cursor-not-allowed rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-sm"
            />
          </div>

          {/* Nút chức năng */}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleReset}
              disabled={saving}
            >
              Hủy thay đổi
            </Button>

            <Button
              type="submit"
              disabled={
                saving ||
                fullName.trim() ===
                  (profile.full_name || "")
              }
            >
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
