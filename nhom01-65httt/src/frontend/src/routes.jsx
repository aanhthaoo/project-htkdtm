// Danh sách trang của hệ thống. Giữ nguyên path, element, minRole, label; bổ sung metadata nhóm cho Sidebar.
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Account from "./pages/Account.jsx";
import Admin from "./pages/Admin.jsx";
import StocksPage from "./pages/tv2/StocksPage.jsx";
import StockDetailPage from "./pages/tv2/StockDetailPage.jsx";
import SectorsPage from "./pages/tv3/SectorsPage.jsx";
import ForecastPage from "./pages/tv4/ForecastPage.jsx";
import NewsPage from "./pages/tv5/NewsPage.jsx";
import MacroPage from "./pages/tv5/MacroPage.jsx";

export const ROUTES = [
  // Luồng 4 bước chính (Toàn cảnh -> Ngành -> Dự báo AI -> Cổ phiếu)
  {
    path: "/",
    element: <Home />,
    minRole: "guest",
    label: "Tổng quan",
    group: "workflow",
    step: 1,
    icon: "compass",
    hint: "Bức tranh 60 giây & điểm nhấn phiên",
  },
  {
    path: "/sectors",
    element: <SectorsPage />,
    minRole: "investor",
    label: "Phân tích ngành",
    group: "workflow",
    step: 2,
    icon: "layers",
    hint: "Bản đồ nhiệt & luân chuyển 19 ngành",
  },
  {
    path: "/forecast",
    element: <ForecastPage />,
    minRole: "investor",
    label: "Dự báo",
    group: "workflow",
    step: 3,
    icon: "sparkles",
    badge: "AI",
    hint: "Dự báo dòng tiền & giải trình lý do",
  },
  {
    path: "/stocks",
    element: <StocksPage />,
    minRole: "investor",
    label: "Cổ phiếu",
    group: "workflow",
    step: 4,
    icon: "trending",
    hint: "Sàng lọc mã gom/xả & hồ sơ 360°",
  },
  { path: "/stocks/:symbol", element: <StockDetailPage />, minRole: "investor" },

  // Bối cảnh & BI chuyên sâu
  {
    path: "/macro",
    element: <MacroPage />,
    minRole: "investor",
    label: "Vĩ mô",
    group: "context",
    icon: "globe",
    hint: "Tỷ giá, DXY, lãi suất & tương quan",
  },
  {
    path: "/news",
    element: <NewsPage />,
    minRole: "guest",
    label: "Tin tức",
    group: "context",
    icon: "newspaper",
    hint: "Tin thị trường & điểm cảm xúc",
  },
  {
    path: "/dashboard",
    element: <Dashboard />,
    minRole: "investor",
    label: "Luân chuyển ngành",
    group: "context",
    icon: "chart",
    badge: "BI",
    hint: "Báo cáo Superset đa chiều",
  },

  // Cá nhân & Quản trị
  {
    path: "/account",
    element: <Account />,
    minRole: "investor",
    label: "Tài khoản",
    group: "personal",
    icon: "user",
    hint: "Danh sách theo dõi & cảnh báo",
  },
  {
    path: "/admin",
    element: <Admin />,
    minRole: "admin",
    label: "Quản trị",
    group: "admin",
    icon: "shield",
    hint: "ETL, chất lượng dữ liệu & mô hình",
  },

  // Xác thực
  { path: "/login", element: <Login />, minRole: "guest" },
  { path: "/register", element: <Register />, minRole: "guest" },
];

export const NAV_ITEMS = ROUTES.filter((r) => r.label);
