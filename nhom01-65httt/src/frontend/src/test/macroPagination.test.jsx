import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import MacroPage from "../pages/tv5/MacroPage.jsx";

afterEach(() => vi.unstubAllGlobals());

it("chia chuỗi thành trang 20 kỳ, giữ thứ tự mới nhất trước và khóa nút ở hai đầu", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => ({
    ok: true, status: 200,
    json: async () => url.pathname === "/api/macro/correlation" ? { items: [] } : {
      series: [{ code: "DXY", name_vi: "DXY", unit: "%", points:
        Array.from({ length: 25 }, (_, i) => ({
          date: `2026-10-${String(i + 1).padStart(2, "0")}`, value: i, pct_change_prev: null,
        })),
      }],
    },
  })));
  const user = userEvent.setup();
  render(<MacroPage />);
  const table = await screen.findByRole("table");
  const coverage = screen.getByText(/Dữ liệu có trong khoảng 2026-10-01 đến 2026-10-25/);
  expect(coverage).toBeVisible();
  expect(table.querySelectorAll("tbody tr")).toHaveLength(20);
  expect(within(table).getByText(/1–20\/25 kỳ/)).toBeVisible();
  expect(within(table).getByText("2026-10-25")).toBeVisible();
  expect(within(table).getByRole("navigation", { name: "Phân trang DXY" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Trang trước DXY" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Trang đầu DXY" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Trang sau DXY" }));
  expect(table.querySelectorAll("tbody tr")).toHaveLength(5);
  expect(coverage).toBeVisible();
  expect(within(table).getByText(/21–25\/25 kỳ/)).toBeVisible();
  expect(within(table).getByText("2026-10-01")).toBeVisible();
  expect(within(table).queryByText("2026-10-25")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Trang sau DXY" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Trang trước DXY" }));
  expect(within(table).getByText("2026-10-25")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Trang sau DXY" }));
  await user.click(screen.getByRole("button", { name: "Trang đầu DXY" }));
  expect(within(table).getByText(/1–20\/25 kỳ/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Trang đầu DXY" })).toBeDisabled();
  expect(globalThis.fetch).toHaveBeenCalledTimes(2);
});
