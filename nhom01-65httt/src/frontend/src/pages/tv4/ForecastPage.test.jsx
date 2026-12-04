
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import ForecastPage from "./ForecastPage.jsx";
import useApi from "../../components/useApi.js";

vi.mock("../../components/useApi.js", () => ({
  default: vi.fn(),
}));

const disclaimer =
  "Thông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư.";

const mockData = {
  "/api/predictions": {
    stub: false,
    target_week_start: "2026-11-23",
    horizon_weeks: 1,
    model: {
      name: "XGBoost",
      version: "0.2",
    },
    evaluated: true,
    items: [
      {
        icb_l2_code: "8300",
        name_vi: "Ngân hàng",
        predicted_class: "INFLOW",
        prob_inflow: 0.7,
        predicted_net_bn: 120,
        rank: 1,
        actual_class: "INFLOW",
        actual_net_bn: 100,
      },
    ],
    disclaimer,
  },

  "/api/predictions/accuracy": {
    stub: false,
    weeks: 2,
    overall_accuracy: 0.634,
    overall_baseline_accuracy: 0.626,
    points: [
      {
        week_start_date: "2026-11-16",
        accuracy: 0.65,
        baseline_accuracy: 0.60,
        n_sectors: 19,
      },
      {
        week_start_date: "2026-11-23",
        accuracy: 0.62,
        baseline_accuracy: 0.65,
        n_sectors: 19,
      },
    ],
    disclaimer,
  },

  "/api/recommendations": {
    stub: false,
    week: "2026-11-23",
    rule_version: "1.0",
    items: [
      {
        icb_l2_code: "8300",
        name_vi: "Ngân hàng",
        action: "hold",
        confidence: "low",
        score: 0.25,
        signal: "none",
        signals: [],
        reason: "Dữ liệu kiểm thử",
        prob_inflow: 0.7,
      },
    ],
    disclaimer,
  },

  "/api/market/overview": {
    date: "2026-11-27",
  },
};

function renderForecast() {
  useApi.mockImplementation((path) => ({
    data: mockData[path] ?? null,
    loading: false,
    error: null,
    reload: vi.fn(),
  }));

  return render(
    <MemoryRouter>
      <ForecastPage />
    </MemoryRouter>
  );
}

describe("Trang du bao TV4", () => {
  it("hien thi du lieu du bao gia lap", () => {
    renderForecast();

    expect(
      screen.getAllByText("Ngân hàng").length
    ).toBeGreaterThan(0);

    expect(
      screen.getAllByText(/70[.,]00%/).length
    ).toBeGreaterThan(0);
  });

  it("hien thi duong mo hinh co so", () => {
    const { container } = renderForecast();

    expect(
      screen.getAllByText(/Baseline|mô hình cơ sở/i).length
    ).toBeGreaterThan(0);

    const baselineLine = container.querySelector(
      'polyline[stroke-dasharray="7 4"]'
    );

    expect(baselineLine).not.toBeNull();

    expect(
      baselineLine.getAttribute("points").trim().split(/\s+/)
    ).toHaveLength(2);
  });

  it("hien thi Disclaimer", () => {
    renderForecast();

    expect(
      screen.getByRole("contentinfo")
    ).toHaveTextContent(
      /không phải khuyến nghị đầu tư/i
    );
  });
});
