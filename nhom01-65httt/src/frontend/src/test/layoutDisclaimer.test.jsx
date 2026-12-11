import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "../App.jsx";
import { tokenStore } from "../api/client.js";

const disclaimer = "Thông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư.";
const responses = {
  "/api/auth/me": { id: 1, full_name: "Nhà đầu tư thử", role: "investor" },
  "/api/news": { items: [], total: 0 },
  "/api/news/highlights": { items: [] },
  "/api/macro/series": { series: [] },
  "/api/macro/correlation": { items: [] },
  "/api/predictions": { items: [], disclaimer },
};

afterEach(() => {
  tokenStore.clear();
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

it.each([
  { path: "/news", heading: "Tin tức liên quan chứng khoán", readyText: "Chưa có tin tức.", signedIn: false },
  { path: "/macro", heading: "Vĩ mô", readyText: "Chưa có dữ liệu chỉ số theo ngày.", signedIn: true },
  { path: "/forecast", heading: "Dự báo và khuyến nghị", readyText: "Không có dữ liệu dự báo cho tuần này.", signedIn: true },
])("hiện lưu ý đầu tư trong chân trang của $path", async ({ path, heading, readyText, signedIn }) => {
  window.history.replaceState(null, "", path);
  if (signedIn) tokenStore.set("token-thu");
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const data = responses[url.pathname];
    return { ok: data !== undefined, status: data === undefined ? 404 : 200, json: async () => data };
  }));

  render(<App />);

  const main = within(screen.getByRole("main"));
  expect(await main.findByRole("heading", { name: heading })).toBeVisible();
  expect(await main.findByText(readyText)).toBeVisible();
  const footer = screen.getByRole("contentinfo");
  expect(footer).toBeVisible();
  expect(footer).toHaveTextContent(disclaimer);
});
