import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { ROLE_LABEL } from "../auth/roles.js";
import { NAV_ITEMS } from "../routes.jsx";
import Button from "./Button.jsx";
import ChatWidget from "./ChatWidget.jsx";
import Disclaimer from "./Disclaimer.jsx";
import {
  IconChartBar,
  IconCompass,
  IconGlobe,
  IconLayers,
  IconMenu,
  IconNewspaper,
  IconSearch,
  IconShield,
  IconSparkles,
  IconTrendingUp,
  IconUser,
  IconX,
} from "./icons.jsx";

const ICONS = {
  compass: IconCompass,
  layers: IconLayers,
  sparkles: IconSparkles,
  trending: IconTrendingUp,
  globe: IconGlobe,
  newspaper: IconNewspaper,
  chart: IconChartBar,
  user: IconUser,
  shield: IconShield,
};

const GROUPS = [
  { key: "workflow", title: "Phễu phân tích & dự báo" },
  { key: "context", title: "Bối cảnh & BI chuyên sâu" },
  { key: "personal", title: "Cá nhân" },
  { key: "admin", title: "Hệ thống" },
];

export default function Layout() {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");

  const items = NAV_ITEMS.filter((item) => can(item.minRole));

  function handleQuickSearch(event) {
    event.preventDefault();
    const cleaned = quickQuery.trim();
    if (!cleaned) return;
    setMobileOpen(false);
    if (/^[a-zA-Z0-9]{3}$/.test(cleaned)) {
      navigate(`/stocks/${cleaned.toUpperCase()}`);
    } else {
      navigate(`/stocks?q=${encodeURIComponent(cleaned)}`);
    }
    setQuickQuery("");
  }

  function renderNavGroup(group) {
    const groupItems = items.filter((item) => (item.group || "context") === group.key);
    if (!groupItems.length) return null;
    return (
      <div key={group.key} className="space-y-1">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {group.title}
        </p>
        <div className="space-y-1">
          {groupItems.map((item) => {
            const Icon = ICONS[item.icon] || IconCompass;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                    isActive
                      ? "bg-brand-600 font-semibold text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs ${
                        isActive
                          ? "bg-white/15 text-white"
                          : "bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-brand-600"
                      }`}
                    >
                      {item.step ? (
                        <span className="font-bold">{item.step}</span>
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate">{item.label}</span>
                        {item.badge && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              isActive
                                ? "bg-white/20 text-white"
                                : "bg-brand-50 text-brand-700"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </span>
                      {item.hint && (
                        <span
                          className={`block truncate text-[11px] font-normal ${
                            isActive ? "text-brand-100" : "text-slate-400"
                          }`}
                        >
                          {item.hint}
                        </span>
                      )}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-4">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-700 text-sm font-bold text-white shadow-sm">
            FS
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
              FlowSense BI
            </span>
            <span className="block truncate text-[11px] text-slate-500">
              Dòng tiền &amp; Luân chuyển ngành
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Đóng menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <IconX className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Điều hướng chính"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {GROUPS.map(renderNavGroup)}
      </nav>

      <div className="border-t border-slate-200/80 p-3">
        <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-800">Mới làm quen?</p>
          <p className="mt-1 leading-relaxed text-slate-500">
            Bấm vào biểu tượng <strong>?</strong> bên cạnh các chỉ số để xem giải thích nhanh ý nghĩa &amp; cách đọc.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Sidebar Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Sidebar Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Khung nội dung chính */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Mở menu điều hướng"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <IconMenu className="h-5 w-5" />
              </button>

              <form
                onSubmit={handleQuickSearch}
                className="relative w-full max-w-md"
                role="search"
              >
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Tìm nhanh mã CP (VD: FPT, VNM) hoặc tên công ty..."
                  aria-label="Tìm nhanh cổ phiếu"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </form>
            </div>

            {user ? (
              <div className="flex items-center gap-3 text-sm">
                <Link
                  to="/account"
                  className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-slate-700 hover:bg-slate-100 sm:flex"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                    {(user.full_name || user.email || "N").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="max-w-[160px] truncate font-medium">
                    {user.full_name || user.email}
                  </span>
                  <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] text-slate-500 shadow-xs">
                    {ROLE_LABEL[user.role]}
                  </span>
                </Link>
                <Button
                  variant="secondary"
                  onClick={() => {
                    logout();
                    navigate("/");
                  }}
                >
                  Đăng xuất
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <Button variant="secondary" onClick={() => navigate("/login")}>
                  Đăng nhập
                </Button>
                <Button onClick={() => navigate("/register")}>Đăng ký</Button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
        <Disclaimer />
      </div>

      <ChatWidget />
    </div>
  );
}
