import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import Dashboard from "../pages/Dashboard.jsx";

afterEach(() => vi.unstubAllGlobals());

it("liệt kê dashboard theo quyền từ backend và chuyển sang dashboard Vĩ mô", async () => {
  const fetchMock = vi.fn(async (url) => {
    const path = new URL(String(url), "http://localhost").pathname;
    if (path === "/api/superset/dashboards") {
      return { ok: true, status: 200, json: async () => [
        { key: "overview", title: "Tổng quan thị trường", min_role: "guest" },
        { key: "sector-rotation", title: "Luân chuyển ngành", min_role: "investor" },
        { key: "macro", title: "Vĩ mô và khối ngoại", min_role: "investor" },
      ] };
    }
    // không có Superset trong test: endpoint nhúng trả lỗi, trang hiện thông báo thay vì sập
    return { ok: false, status: 503, json: async () => ({ error: { code: "superset_unavailable", message: "Superset chưa chạy" } }) };
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/dashboard"]}><Dashboard /></MemoryRouter>);

  expect(await screen.findByRole("heading", { name: "Luân chuyển ngành" })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Luân chuyển ngành" })).toHaveAttribute("aria-selected", "true");
  await user.click(screen.getByRole("tab", { name: "Vĩ mô và khối ngoại" }));
  expect(await screen.findByRole("heading", { name: "Vĩ mô và khối ngoại" })).toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/api/superset/embed/macro"))).toBe(true);
});
