import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import Alert from "../components/Alert.jsx";
import Button from "../components/Button.jsx";
import Card from "../components/Card.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(form.email, form.password);
      navigate(location.state?.from ?? "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6 py-4 md:grid-cols-12 md:items-center">
      <div className="space-y-4 md:col-span-6">
        <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          FlowSense BI · Nhà đầu tư
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Nhìn rõ dòng tiền lớn, hiểu nguồn gốc dự báo AI
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Đăng nhập để truy cập phễu phân tích 4 bước liên kết từ toàn cảnh phiên, bản đồ nhiệt
          19 ngành, dự báo dòng tiền ngoại kèm giải trình và hồ sơ cổ phiếu 360°.
        </p>
        <ul className="space-y-2 text-xs text-slate-600">
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Bản đồ nhiệt luân chuyển dòng tiền Khối ngoại &amp; Tự doanh
          </li>
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            Dự báo tuần tới kèm tín hiệu đảo chiều &amp; cảnh báo lệch pha
          </li>
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Trợ lý AI truy vấn trực tiếp số liệu &amp; giải thích cho người mới
          </li>
        </ul>
      </div>

      <div className="md:col-span-6">
        <Card title="Đăng nhập" subtitle="Tiếp tục phiên làm việc của bạn">
          <form onSubmit={submit} className="space-y-4">
            {error && <Alert kind="error">{error}</Alert>}
            <label className="block text-xs font-semibold text-slate-600">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Mật khẩu
              <input
                type="password"
                required
                autoComplete="current-password"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            <Button type="submit" disabled={busy} className="w-full py-2.5">
              {busy ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
            <p className="text-center text-sm text-slate-500">
              Chưa có tài khoản?{" "}
              <Link to="/register" className="font-semibold text-brand-600 hover:underline">
                Đăng ký
              </Link>
            </p>
          </form>
        </Card>
      </div>
    </div>
  );
}
