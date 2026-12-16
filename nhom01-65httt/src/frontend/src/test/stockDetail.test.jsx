import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import StockDetailPage from "../pages/tv2/StockDetailPage.jsx";

afterEach(() => vi.unstubAllGlobals());

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

function stubApi(routes) {
  const fetchMock = vi.fn(async (url) => {
    const path = new URL(String(url), "http://localhost").pathname;
    const hit = routes[path];
    return hit ? json(hit.body, hit.status) : json({ error: { code: "not_found", message: "Not Found" } }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAt(symbol) {
  return render(
    <MemoryRouter initialEntries={[`/stocks/${symbol}`]}>
      <Routes>
        <Route path="/stocks/:symbol" element={<StockDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

const VNM = {
  symbol: "VNM", name_vi: "Vinamilk", exchange: "HOSE", icb_l2_code: "3500", icb_l2_name_vi: "Thực phẩm và đồ uống",
  icb_l4_name: "Sữa", market_cap_bn: 112000, cap_group: "large", is_vn30: true,
  cluster_label: "tu_doanh_chu_dao+thanh_khoan_cao", listing_date: "2006-01-19",
};

it("hiển thị thông tin, giá bằng đồng, dòng tiền và tin của mã", async () => {
  stubApi({
    "/api/stocks/VNM": { body: VNM },
    "/api/stocks/VNM/prices": {
      body: { symbol: "VNM", items: [{ date: "2026-11-30", close_vnd: 54000, pct_change: 2.86, total_value_bn: 150.2 }] },
    },
    "/api/stocks/VNM/flow": {
      body: { symbol: "VNM", items: [
        { date: "2026-11-30", investor_type: "FOREIGN", net_bn: 12.5 },
        { date: "2026-11-30", investor_type: "PROP", net_bn: -3.1 },
      ] },
    },
    "/api/news": {
      body: { items: [{ title: "Vinamilk báo lãi", source: "cafef", session_date: "2026-11-30", sentiment_label: "positive", url: "https://x/1" }], total: 1 },
    },
  });
  renderAt("vnm");

  expect(await screen.findByRole("heading", { name: "VNM – Vinamilk" })).toBeInTheDocument();
  // giá 54.000 đồng (không nhân thêm 1.000) và phần trăm định dạng được
  expect(await screen.findByText("54.000 đ")).toBeInTheDocument();
  expect(screen.getByText("+2.86%")).toBeInTheDocument();
  expect(await screen.findByText("Vinamilk báo lãi")).toBeInTheDocument();
  expect(screen.getByText(/Nhãn gốc: tu_doanh_chu_dao\+thanh_khoan_cao/)).toBeInTheDocument();
});

it("mã không có hiện thông báo thân thiện thay vì sập trang", async () => {
  stubApi({});
  renderAt("KHONGCO");
  expect(await screen.findByText(/Không tìm thấy mã "KHONGCO"/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Quay lại danh sách/ })).toBeInTheDocument();
});
