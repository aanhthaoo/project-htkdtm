import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MacroPage from "../pages/tv5/MacroPage.jsx";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (url) => ({
    ok: true, status: 200,
    json: async () => url.pathname === "/api/macro/series" ? { series: [] } : { items: [] },
  })));
});
afterEach(() => vi.unstubAllGlobals());

const seriesCalls = () => globalThis.fetch.mock.calls.filter(([url]) => url.pathname === "/api/macro/series");
const lastParams = () => seriesCalls().at(-1)[0].searchParams;
function setDate(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it("áp dụng ngày khi bấm lọc, giữ ngày khi đổi kỳ và chỉ số, xóa về mặc định", async () => {
  const user = userEvent.setup();
  render(<MacroPage />);
  await screen.findByText("Chưa có dữ liệu chỉ số theo ngày.");
  setDate("Từ ngày", "2026-09-01");
  setDate("Đến ngày", "2026-10-31");
  expect(seriesCalls()).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Lọc chuỗi vĩ mô" }));
  await waitFor(() => expect(lastParams().get("from")).toBe("2026-09-01"));
  expect(lastParams().get("to")).toBe("2026-10-31");
  await user.selectOptions(screen.getByLabelText("Kỳ dữ liệu"), "monthly");
  await user.selectOptions(screen.getByLabelText("Chỉ số"), "CPI_YOY");
  await waitFor(() => expect(lastParams().get("codes")).toBe("CPI_YOY"));
  expect(lastParams().get("frequency")).toBe("monthly");
  expect(lastParams().get("from")).toBe("2026-09-01");
  expect(lastParams().get("to")).toBe("2026-10-31");
  const beforeRefresh = seriesCalls().length;
  const appliedParams = lastParams().toString();
  await user.click(screen.getByRole("button", { name: "Làm mới chuỗi vĩ mô" }));
  await waitFor(() => expect(seriesCalls()).toHaveLength(beforeRefresh + 1));
  expect(lastParams().toString()).toBe(appliedParams);
  // Xóa cả ngày đang nhập chưa áp dụng và khoảng ngày đang áp dụng.
  setDate("Từ ngày", "2026-08-01");
  await user.click(screen.getByRole("button", { name: "Xóa khoảng ngày" }));
  await waitFor(() => expect(lastParams().has("from")).toBe(false));
  expect(lastParams().has("to")).toBe(false);
  expect(lastParams().get("codes")).toBe("CPI_YOY");
  expect(screen.getByLabelText("Từ ngày")).toHaveValue("");
  expect(screen.getByLabelText("Đến ngày")).toHaveValue("");
  expect(globalThis.fetch.mock.calls.filter(([url]) => url.pathname === "/api/macro/correlation")).toHaveLength(1);
});

it("chặn ngày đảo ngược, cho phép cùng ngày và xóa lỗi cùng khoảng ngày", async () => {
  const user = userEvent.setup();
  render(<MacroPage />);
  await screen.findByText("Chưa có dữ liệu chỉ số theo ngày.");
  setDate("Từ ngày", "2026-10-31");
  setDate("Đến ngày", "2026-09-01");
  await user.click(screen.getByRole("button", { name: "Lọc chuỗi vĩ mô" }));
  expect(screen.getByText("Đến ngày phải bằng hoặc sau Từ ngày.")).toBeVisible();
  expect(screen.getByLabelText("Đến ngày")).toHaveFocus();
  expect(screen.getByLabelText("Đến ngày")).toHaveAttribute("aria-invalid", "true");
  expect(seriesCalls()).toHaveLength(1);
  setDate("Đến ngày", "2026-10-31");
  await user.click(screen.getByRole("button", { name: "Lọc chuỗi vĩ mô" }));
  await waitFor(() => expect(lastParams().get("to")).toBe("2026-10-31"));
  expect(lastParams().get("from")).toBe("2026-10-31");
  expect(screen.queryByText("Đến ngày phải bằng hoặc sau Từ ngày.")).not.toBeInTheDocument();
  setDate("Đến ngày", "2026-09-01");
  await user.click(screen.getByRole("button", { name: "Lọc chuỗi vĩ mô" }));
  await user.click(screen.getByRole("button", { name: "Xóa khoảng ngày" }));
  expect(screen.queryByText("Đến ngày phải bằng hoặc sau Từ ngày.")).not.toBeInTheDocument();
});

it("cho phép chỉ nhập một đầu khoảng ngày", async () => {
  const user = userEvent.setup();
  render(<MacroPage />);
  await screen.findByText("Chưa có dữ liệu chỉ số theo ngày.");
  setDate("Từ ngày", "2026-09-01");
  await user.click(screen.getByRole("button", { name: "Lọc chuỗi vĩ mô" }));
  await waitFor(() => expect(lastParams().get("from")).toBe("2026-09-01"));
  expect(lastParams().has("to")).toBe(false);
  setDate("Từ ngày", "");
  setDate("Đến ngày", "2026-10-31");
  await user.click(screen.getByRole("button", { name: "Lọc chuỗi vĩ mô" }));
  await waitFor(() => expect(lastParams().get("to")).toBe("2026-10-31"));
  expect(lastParams().has("from")).toBe(false);
});
