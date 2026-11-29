// @vitest-environment jsdom
// Test thư viện biểu đồ chung (TV3): định dạng số kiểu Việt và trạng thái tải/lỗi/rỗng.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import BarChart from "../components/charts/BarChart";
import TimeSeriesChart from "../components/charts/TimeSeriesChart";
import {
  COLOR_DOWN,
  COLOR_UP,
  formatBn,
  formatDate,
  formatNumber,
  formatPct,
  signColor,
} from "../components/charts/format";

afterEach(cleanup);

describe("định dạng số kiểu Việt", () => {
  it("dùng dấu chấm hàng nghìn và dấu phẩy thập phân", () => {
    expect(formatNumber(1234.5)).toBe("1.234,5");
    expect(formatNumber(1234.56, 2)).toBe("1.234,56");
  });

  it("trả về gạch ngang khi không có giá trị", () => {
    expect(formatNumber(null)).toBe("—");
    expect(formatNumber(undefined)).toBe("—");
    expect(formatBn(null)).toBe("—");
  });

  it("thêm đơn vị tỷ và phần trăm", () => {
    expect(formatBn(12.34)).toBe("12,3 tỷ");
    expect(formatPct(5)).toBe("5%");
  });

  it("đổi ngày sang dd/mm/yyyy", () => {
    expect(formatDate("2026-11-27")).toBe("27/11/2026");
    expect(formatDate("")).toBe("");
  });

  it("tô xanh khi dương, đỏ khi âm", () => {
    expect(signColor(10)).toBe(COLOR_UP);
    expect(signColor(0)).toBe(COLOR_UP);
    expect(signColor(-3)).toBe(COLOR_DOWN);
  });
});

describe("TimeSeriesChart", () => {
  const series = [{ key: "foreign", label: "Khối ngoại" }];

  it("hiện trạng thái đang tải", () => {
    render(<TimeSeriesChart data={[]} series={series} loading />);
    expect(screen.getByRole("status").textContent).toContain("Đang tải");
  });

  it("hiện lỗi", () => {
    render(<TimeSeriesChart data={[]} series={series} error="mất kết nối" />);
    expect(screen.getByRole("alert").textContent).toContain("mất kết nối");
  });

  it("hiện trạng thái rỗng khi không có dữ liệu", () => {
    render(<TimeSeriesChart title="Dòng tiền" data={[]} series={series} />);
    expect(screen.getByText("Dòng tiền")).toBeTruthy();
    expect(screen.getByText("Chưa có dữ liệu cho bộ lọc này")).toBeTruthy();
  });
});

describe("BarChart", () => {
  it("hiện trạng thái đang tải", () => {
    render(<BarChart data={[]} xKey="symbol" yKey="net_value_bn" loading />);
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("hiện lỗi", () => {
    render(<BarChart data={[]} xKey="symbol" yKey="net_value_bn" error />);
    expect(screen.getByRole("alert").textContent).toContain("Không tải được dữ liệu");
  });

  it("hiện trạng thái rỗng khi thiếu dữ liệu", () => {
    render(<BarChart data={[]} xKey="symbol" yKey="net_value_bn" />);
    expect(screen.getByText("Chưa có dữ liệu cho bộ lọc này")).toBeTruthy();
  });
});
