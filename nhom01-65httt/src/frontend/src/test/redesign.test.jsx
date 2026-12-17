import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tokenStore } from "../api/client.js";
import { AuthProvider } from "../auth/AuthContext.jsx";
import GlossaryTip from "../components/GlossaryTip.jsx";
import Home from "../pages/Home.jsx";
import SectorsPage from "../pages/tv3/SectorsPage.jsx";

afterEach(() => {
  tokenStore.clear();
  vi.unstubAllGlobals();
});

const json = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

describe("Giao diện mới theo phễu quyết định", () => {
  it("GlossaryTip mở và đóng giải thích thuật ngữ khi bấm", async () => {
    const user = userEvent.setup();
    render(<GlossaryTip term="foreign_net" />);

    const btn = screen.getByRole("button", { name: "Giải thích Khối ngoại ròng" });
    expect(btn).toHaveAttribute("aria-expanded", "false");

    await user.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", { name: "Khối ngoại ròng" });
    expect(dialog).toHaveTextContent("Là gì:");
    expect(dialog).toHaveTextContent("Dùng để làm gì:");

    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    expect(screen.queryByRole("dialog", { name: "Khối ngoại ròng" })).not.toBeInTheDocument();
  });

  it("Home hiển thị diễn giải tự động, spotlight ngành AI và top mã khi đã đăng nhập", async () => {
    tokenStore.set("investor-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const path = new URL(String(url), "http://localhost").pathname;
        if (path === "/api/auth/me") {
          return json({ id: 1, full_name: "Nhà đầu tư", email: "nd@t.vn", role: "investor" });
        }
        if (path === "/api/market/overview") {
          return json({
            date: "2026-12-15",
            vnindex: { close: 1280.5, change: 10.2, change_pct: 0.8 },
            total_value_bn: 18500,
            foreign: { buy_bn: 1500, sell_bn: 1180, net_bn: 320 },
            prop: { buy_bn: 400, sell_bn: 485, net_bn: -85 },
          });
        }
        if (path === "/api/recommendations") {
          return json({
            week: "2026-12-21",
            items: [
              {
                icb_l2_code: "8300",
                name_vi: "Ngân hàng",
                action: "increase",
                signal: "none",
                reason: "AI dự báo mua ròng mạnh và tin tức tích cực.",
                confidence: "high",
                score: 1.5,
                signals: ["forecast_inflow", "sentiment_up"],
                prob_inflow: 0.78,
              },
            ],
          });
        }
        if (path === "/api/stocks/top-net") {
          return json({
            items: [
              {
                symbol: "FPT",
                name_vi: "CTCP FPT",
                icb_l2_name_vi: "Công nghệ thông tin",
                net_bn: 145.3,
                n_days: 5,
              },
            ],
          });
        }
        if (path === "/api/watchlist") {
          return json([{ id: 1, entity_type: "STOCK", entity_code: "VNM" }]);
        }
        if (path === "/api/news/highlights") {
          return json({ items: [] });
        }
        return json({ error: { message: "Chưa bật Superset" } }, 503);
      }),
    );

    render(
      <MemoryRouter>
        <AuthProvider>
          <Home />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/hai dòng tiền lớn đang phân kỳ/i)).toBeVisible();
    expect(await screen.findByText("Ngân hàng")).toBeVisible();
    expect(screen.getByText("Tăng tỷ trọng")).toBeVisible();
    expect(screen.getByText("78%")).toBeVisible();
    expect(await screen.findByText("FPT")).toBeVisible();
    expect(await screen.findByText("VNM")).toBeVisible();
  });

  it("SectorsPage hiển thị bản đồ nhiệt và cập nhật panel 360° khi chọn ngành khác", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const path = new URL(String(url), "http://localhost").pathname;
        if (path === "/api/sectors/flow") {
          return json({
            investor_type: "FOREIGN",
            granularity: "week",
            periods: ["2026-12-01", "2026-12-08"],
            sectors: [
              { icb_l2_code: "8300", name_vi: "Ngân hàng", net_bn: [120, 210] },
              { icb_l2_code: "9500", name_vi: "Công nghệ thông tin", net_bn: [-40, 95] },
            ],
          });
        }
        if (path === "/api/recommendations") {
          return json({
            week: "2026-12-15",
            items: [
              {
                icb_l2_code: "9500",
                name_vi: "Công nghệ thông tin",
                action: "increase",
                signal: "reversal",
                reason: "Dòng tiền đảo chiều hút vốn.",
                prob_inflow: 0.72,
              },
            ],
          });
        }
        if (path === "/api/predictions") {
          return json({
            items: [
              {
                icb_l2_code: "9500",
                name_vi: "Công nghệ thông tin",
                predicted_class: "INFLOW",
                prob_inflow: 0.72,
                predicted_net_bn: 88,
                rank: 1,
              },
            ],
          });
        }
        if (path === "/api/sectors/8300") {
          return json({
            icb_l2_code: "8300",
            name_vi: "Ngân hàng",
            net_bn_by_week: [{ week_start_date: "2026-12-08", net_bn: 210 }],
            sentiment_label: "positive",
            top_stocks: [{ symbol: "VCB", net_bn: 90 }],
            disclaimer: "Thông tin tham khảo.",
          });
        }
        if (path === "/api/sectors/9500") {
          return json({
            icb_l2_code: "9500",
            name_vi: "Công nghệ thông tin",
            net_bn_by_week: [{ week_start_date: "2026-12-08", net_bn: 95 }],
            sentiment_label: "positive",
            top_stocks: [{ symbol: "FPT", net_bn: 85 }],
            disclaimer: "Thông tin tham khảo.",
          });
        }
        return json({}, 404);
      }),
    );

    render(
      <MemoryRouter>
        <SectorsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Ngân hàng (8300)")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Công nghệ thông tin" }));
    expect(await screen.findByText("Công nghệ thông tin (9500)")).toBeVisible();
    expect(screen.getByText(/Dòng tiền đảo chiều hút vốn/)).toBeVisible();
    expect(screen.getByRole("button", { name: /FPT/ })).toBeVisible();
  });
});
