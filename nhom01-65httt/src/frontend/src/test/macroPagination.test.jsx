import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import MacroPage from "../pages/tv5/MacroPage.jsx";

afterEach(() => vi.unstubAllGlobals());

const dailyPoints = Array.from({ length: 45 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 8, i + 1)).toISOString().slice(0, 10),
  value: i, pct_change_prev: null,
}));

it("chia chuỗi thành trang 20 kỳ, giữ thứ tự mới nhất trước và khóa nút ở hai đầu", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => ({
    ok: true, status: 200,
    json: async () => url.pathname === "/api/macro/correlation" ? { items: [] } : {
      series: [{ code: "DXY", name_vi: "DXY", unit: "%", points: dailyPoints }],
    },
  })));
  const user = userEvent.setup();
  render(<MacroPage />);
  const table = await screen.findByRole("table");
  const coverage = screen.getByText(/Dữ liệu có trong khoảng 2026-09-01 đến 2026-10-15/);
  expect(coverage).toBeVisible();
  expect(table.querySelectorAll("tbody tr")).toHaveLength(20);
  expect(within(table).getByText(/1–20\/45 kỳ/)).toBeVisible();
  expect(within(table).getByText("2026-10-15")).toBeVisible();
  expect(within(table).getByRole("navigation", { name: "Phân trang DXY" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Trang trước DXY" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Trang đầu DXY" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Trang sau DXY" }));
  expect(within(table).getByText(/21–40\/45 kỳ/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Trang trước DXY" }));
  expect(within(table).getByText("2026-10-15")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Trang cuối DXY" }));
  expect(table.querySelectorAll("tbody tr")).toHaveLength(5);
  expect(coverage).toBeVisible();
  expect(within(table).getByText(/41–45\/45 kỳ/)).toBeVisible();
  expect(within(table).getByText("2026-09-01")).toBeVisible();
  expect(within(table).queryByText("2026-10-15")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Trang sau DXY" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Trang cuối DXY" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Trang đầu DXY" }));
  expect(within(table).getByText(/1–20\/45 kỳ/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Trang đầu DXY" })).toBeDisabled();
  // phân trang không gọi lại API dữ liệu (chỉ series + correlation; lượt gọi nhúng Superset không tính)
  const macroCalls = globalThis.fetch.mock.calls.filter(([url]) => String(url.pathname ?? url).startsWith("/api/macro/"));
  expect(macroCalls).toHaveLength(2);
});

it.each([
  {
    filter: "chỉ số",
    apply: (user) => user.selectOptions(screen.getByLabelText("Chỉ số"), "DXY"),
    query: ["codes", "DXY"],
    code: "DXY",
    newestDate: "2026-10-15",
    total: 45,
  },
  {
    filter: "kỳ dữ liệu",
    apply: (user) => user.selectOptions(screen.getByLabelText("Kỳ dữ liệu"), "monthly"),
    query: ["frequency", "monthly"],
    code: "CPI_YOY",
    newestDate: "2026-09-30",
    total: 45,
  },
  {
    filter: "khoảng ngày",
    apply: (user) => {
      fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-10-01" } });
      expect(screen.getByText(/Trang 2\/3/)).toBeVisible();
      return user.click(screen.getByRole("button", { name: "Lọc chuỗi vĩ mô" }));
    },
    query: ["to", "2026-10-01"],
    code: "DXY",
    newestDate: "2026-10-01",
    total: 31,
  },
])("quay về trang đầu khi đổi $filter", async ({ apply, query, code, newestDate, total }) => {
  const fetchMock = vi.fn(async (url) => {
    if (url.pathname === "/api/macro/correlation") {
      return { ok: true, status: 200, json: async () => ({ items: [] }) };
    }

    const monthly = url.searchParams.get("frequency") === "monthly";
    const seriesCode = monthly ? "CPI_YOY" : "DXY";
    const to = url.searchParams.get("to");
    const points = monthly
      ? dailyPoints.map((point, i) => ({
        ...point, date: new Date(Date.UTC(2023, i + 1, 0)).toISOString().slice(0, 10),
      }))
      : dailyPoints.filter((point) => !to || point.date <= to);
    return {
      ok: true, status: 200,
      json: async () => ({ series: [{ code: seriesCode, name_vi: seriesCode, points }] }),
    };
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<MacroPage />);

  await user.click(await screen.findByRole("button", { name: "Trang sau DXY" }));
  expect(screen.getByText(/Trang 2\/3/)).toBeVisible();
  await apply(user);

  const navigation = await screen.findByRole("navigation", { name: `Phân trang ${code}` });
  const pageCount = Math.ceil(total / 20);
  expect(within(navigation).getByText(`Trang 1/${pageCount} · 1–20/${total} kỳ · Mới nhất trước`)).toBeVisible();
  expect(within(navigation).getByRole("button", { name: `Trang trước ${code}` })).toBeDisabled();
  expect(screen.getByText(newestDate, { selector: "time" })).toBeVisible();
  const seriesRequests = fetchMock.mock.calls.filter(([url]) => url.pathname === "/api/macro/series");
  expect(seriesRequests).toHaveLength(2);
  expect(seriesRequests.at(-1)[0].searchParams.get(query[0])).toBe(query[1]);
});
