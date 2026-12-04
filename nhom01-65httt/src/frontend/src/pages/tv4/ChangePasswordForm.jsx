
import { useState } from "react";
import { api } from "../../api/client.js";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";

export default function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();

    setError(null);
    setSuccess(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Vui lòng nhập đầy đủ thông tin.");
      return;
    }

    if (newPassword.length < 8 || !newPassword.trim()) {
      setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }

    if (new TextEncoder().encode(newPassword).length > 72) {
      setError("Mật khẩu mới vượt quá giới hạn 72 byte.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Xác nhận mật khẩu không khớp.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setSaving(true);

    try {
      const data = await api(
        "/api/auth/change-password",
        {
          method: "POST",
          body: {
            current_password: currentPassword,
            new_password: newPassword,
          },
        }
      );

      setSuccess(
        data.message || "Đổi mật khẩu thành công."
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPassword(false);
    } catch (err) {
      setError(
        err.message || "Đổi mật khẩu thất bại."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setError(null);
    setSuccess(null);
  }

  const inputClass =
    "w-full rounded-md border border-slate-300 px-3 py-2 text-sm";

  return (
    <Card title="Đổi mật khẩu">
      <form
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {error && (
          <Alert kind="error">{error}</Alert>
        )}

        {success && (
          <Alert kind="success">{success}</Alert>
        )}

        {/* Mật khẩu hiện tại */}
        <div>
          <label
            htmlFor="current-password"
            className="mb-1 block text-sm font-medium"
          >
            Mật khẩu hiện tại
          </label>

          <input
            id="current-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={currentPassword}
            disabled={saving}
            required
            onChange={(e) =>
              setCurrentPassword(e.target.value)
            }
            className={inputClass}
          />
        </div>

        {/* Mật khẩu mới */}
        <div>
          <label
            htmlFor="new-password"
            className="mb-1 block text-sm font-medium"
          >
            Mật khẩu mới
          </label>

          <input
            id="new-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={newPassword}
            disabled={saving}
            minLength={8}
            maxLength={72}
            required
            onChange={(e) =>
              setNewPassword(e.target.value)
            }
            className={inputClass}
          />

          <p className="mt-1 text-xs text-slate-500">
            Mật khẩu mới phải có ít nhất 8 ký tự.
          </p>
        </div>

        {/* Xác nhận mật khẩu */}
        <div>
          <label
            htmlFor="confirm-password"
            className="mb-1 block text-sm font-medium"
          >
            Xác nhận mật khẩu mới
          </label>

          <input
            id="confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            disabled={saving}
            required
            onChange={(e) =>
              setConfirmPassword(e.target.value)
            }
            className={inputClass}
          />

          {confirmPassword &&
            newPassword !== confirmPassword && (
              <p className="mt-1 text-xs text-red-600">
                Mật khẩu xác nhận chưa khớp.
              </p>
            )}
        </div>

        {/* Hiện mật khẩu */}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(e) =>
              setShowPassword(e.target.checked)
            }
          />

          Hiển thị mật khẩu
        </label>

        {/* Nút chức năng */}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleReset}
            disabled={saving}
          >
            Hủy
          </Button>

          <Button
            type="submit"
            disabled={saving}
          >
            {saving
              ? "Đang cập nhật..."
              : "Đổi mật khẩu"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
