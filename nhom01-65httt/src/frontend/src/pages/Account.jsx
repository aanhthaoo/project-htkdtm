import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import Alert from "../components/Alert.jsx";
import Button from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import DataTable from "../components/DataTable.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Spinner from "../components/Spinner.jsx";
import useApi from "../components/useApi.js";
import WatchlistPanel from "./tv2/WatchlistPanel.jsx";
import ProfileForm from "./tv4/ProfileForm.jsx";
import ChangePasswordForm from "./tv4/ChangePasswordForm.jsx";

export default function Account() {
  const watch = useApi("/api/watchlist");
  const [symbol, setSymbol] = useState("");
  const [error, setError] = useState(null);

  async function add(event) {
    event.preventDefault();
    setError(null);
    try {
      await api("/api/watchlist", {
        method: "POST",
        body: { entity_type: "STOCK", entity_code: symbol.trim().toUpperCase() },
      });
      setSymbol("");
      watch.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    await api(`/api/watchlist/${id}`, { method: "DELETE" });
    watch.reload();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cá nhân hóa & Theo dõi"
        title="Tài khoản"
        subtitle="Quản lý danh sách theo dõi mã/ngành, cảnh báo tự động và thông tin bảo mật"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="Danh sách theo dõi"
          subtitle="Theo dõi nhanh mã cổ phiếu hoặc ngành ICB để hiển thị trên Trang chủ"
        >
          <form onSubmit={add} className="mb-4 flex gap-2">
            <input
              required
              placeholder="Mã cổ phiếu, ví dụ VNM"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm uppercase focus:border-brand-500 focus:bg-white focus:outline-none"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
            />
            <Button type="submit">Thêm</Button>
          </form>
          {error && <Alert kind="error" className="mb-3">{error}</Alert>}
          {watch.loading && <Spinner />}
          {watch.data && (
            <DataTable
              rows={watch.data}
              empty="Chưa theo dõi mã nào"
              columns={[
                {
                  key: "entity_code",
                  label: "Mã / ngành",
                  render: (row) => (
                    <Link
                      to={
                        row.entity_type === "SECTOR"
                          ? `/sectors?code=${row.entity_code}`
                          : `/stocks/${row.entity_code}`
                      }
                      className="font-bold text-brand-700 hover:underline"
                    >
                      {row.entity_code}
                    </Link>
                  ),
                },
                {
                  key: "entity_type",
                  label: "Loại",
                  render: (row) => (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {row.entity_type === "SECTOR" ? "Ngành ICB" : "Cổ phiếu"}
                    </span>
                  ),
                },
                {
                  key: "actions",
                  label: "",
                  align: "right",
                  render: (row) => (
                    <Button variant="secondary" onClick={() => remove(row.id)}>
                      Bỏ theo dõi
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </Card>

        <Card
          title="Đăng ký cảnh báo tự động"
          subtitle="Nhận thông báo khi dòng tiền đảo chiều, có tin tiêu cực hoặc bản tin tuần"
        >
          <WatchlistPanel />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ProfileForm />
        <ChangePasswordForm />
      </div>
    </div>
  );
}
