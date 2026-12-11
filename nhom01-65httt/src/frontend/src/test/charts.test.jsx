// @vitest-environment jsdom
// Test thư viện biểu đồ chung (TV3): định dạng số kiểu Việt và trạng thái tải/lỗi/rỗng.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import BarChart from "../components/charts/BarChart";
import TimeSeriesChart from "../components/charts/TimeSeriesChart";
import {
  COLOR_DOWN,
  COLOR_UP,
  SERIES_COLORS,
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

// Vẽ biểu đồ với dữ liệu thật: truyền width cố định và tắt hiệu ứng để jsdom vẽ ngay.
describe("vẽ biểu đồ với dữ liệu", () => {
  it("TimeSeriesChart vẽ đủ một đường cho mỗi chuỗi, đúng màu", () => {
    const data = [
      { trade_date: "2026-11-25", foreign: -120.5, prop: 30 },
      { trade_date: "2026-11-26", foreign: 45.2, prop: -12 },
      { trade_date: "2026-11-27", foreign: 10, prop: 8.5 },
    ];
    const { container } = render(
      <TimeSeriesChart
        data={data}
        series={[
          { key: "foreign", label: "Khối ngoại" },
          { key: "prop", label: "Tự doanh" },
        ]}
        width={600}
        animate={false}
      />,
    );
    const curves = container.querySelectorAll(".recharts-line-curve");
    expect(curves.length).toBe(2);
    const strokes = Array.from(curves).map((c) => c.getAttribute("stroke"));
    expect(strokes).toEqual([SERIES_COLORS[0], SERIES_COLORS[1]]);
  });

  it("BarChart tô xanh cột mua ròng và đỏ cột bán ròng", () => {
    const data = [
      { symbol: "FPT", net_value_bn: 85.2 },
      { symbol: "VNM", net_value_bn: -40.1 },
      { symbol: "HPG", net_value_bn: 12 },
    ];
    const { container } = render(
      <BarChart data={data} xKey="symbol" yKey="net_value_bn" width={600} animate={false} />,
    );
    const fills = Array.from(container.querySelectorAll(".recharts-bar-rectangle path")).map((p) =>
      p.getAttribute("fill"),
    );
    expect(fills).toEqual([COLOR_UP, COLOR_DOWN, COLOR_UP]);
  });
});
