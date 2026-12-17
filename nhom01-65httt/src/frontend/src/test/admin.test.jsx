import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Admin from "../pages/Admin.jsx";

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("Admin page", () => {
  it("hiển thị bảng hiệu năng mô hình với accuracy và cơ sở, bộ lọc dq_log và trạng thái đang chạy", async () => {
    globalThis.fetch = vi.fn(async (url) => {
      const u = String(url);
      let body = { items: [], page: 1, page_size: 10, total: 0 };
      if (u.includes("/api/admin/etl/runs")) {
        body = {
          items: [
            {
              id: 1,
              job: "after_close",
              trigger_type: "admin",
              status: "running",
              started_at: "2026-12-01T10:00:00Z",
            },
          ],
          page: 1,
          page_size: 10,
          total: 1,
        };
      } else if (u.includes("/api/admin/sources")) {
        body = [{ code: "cafef", name: "CafeF", kind: "api", is_enabled: true, note: "" }];
      } else if (u.includes("/api/admin/models")) {
        body = {
          stub: false,
          items: [
            // Cấu trúc đúng như dw.dim_model.metrics trong kho thật (accuracy lồng trong "model")
            {
              model_key: 1,
              name: "xgb_sector_flow",
              task: "forecast",
              version: "0.2.0",
              trained_at: "2026-12-15T00:00:00Z",
              train_range: "2020-2026",
              metrics: {
                n: 3876,
                weeks: 204,
                note: "dự báo ngoài mẫu walk-forward; độ chính xác xấp xỉ mô hình cơ sở",
                model: { auc: 0.66045, accuracy: 0.62926, f1_macro: 0.60925, log_loss: 0.6437 },
                baseline_same_as_last_week: { accuracy: 0.62332, f1_macro: 0.61433 },
                baseline_majority: { accuracy: 0.51 },
              },
            },
            {
              model_key: 2,
              name: "tfidf_e5_ensemble_sentiment",
              task: "sentiment",
              version: "0.2.0",
              trained_at: "2026-12-14T00:00:00Z",
              train_range: "2020-2024",
              metrics: {
                test_n: 352,
                model: { n: 352, accuracy: 0.69602, f1_macro: 0.68888 },
                baseline_majority: { class: "neutral", accuracy: 0.36648 },
              },
            },
            {
              model_key: 3,
              name: "kmeans_stock_flow",
              task: "cluster",
              version: "0.2.0",
              trained_at: "2026-12-13T00:00:00Z",
              train_range: "2020-2026",
              metrics: { k: 4, silhouette: 0.243, n_clustered: 389 },
            },
            {
              model_key: 4,
              name: "weekly_sector_rules",
              task: "recommendation",
              version: "1.0",
              trained_at: "2026-12-12T00:00:00Z",
              train_range: "2020-2026",
              metrics: { rule_version: "1.0" },
            },
          ],
        };
      }
      return { ok: true, status: 200, json: async () => body };
    });

    render(<Admin />);

    await waitFor(() => {
      expect(screen.getByText("62.9%")).toBeInTheDocument();
    });
    // dự báo: accuracy lấy từ metrics.model, cơ sở là "tuần sau giống tuần này"
    expect(screen.getByText("62.3%")).toBeInTheDocument();
    expect(screen.getByText("tuần sau giống tuần này")).toBeInTheDocument();
    // cảm xúc: có accuracy mô hình, cơ sở là chọn lớp phổ biến nhất (nói rõ, không giả làm cơ sở theo tuần)
    expect(screen.getByText("69.6%")).toBeInTheDocument();
    expect(screen.getByText("36.6%")).toBeInTheDocument();
    expect(screen.getByText("luôn chọn lớp phổ biến nhất")).toBeInTheDocument();
    // chỉ số khác lấy auc/f1 từ metrics.model; ghi chú dài được thu gọn thay vì chiếm cả bảng
    expect(screen.getByText(/auc: 0\.660 · f1_macro: 0\.609 · log_loss: 0\.644 · n: 3876 · weeks: 204/)).toBeInTheDocument();
    expect(screen.getAllByText("Ghi chú").length).toBe(1);
    // cụm và luật: không có accuracy nên vẫn là "—", nhưng có chỉ số riêng của chúng
    expect(screen.getByText(/silhouette: 0\.243 · k: 4 · n_clustered: 389/)).toBeInTheDocument();
    expect(screen.getByText("rule_version: 1.0")).toBeInTheDocument();
    expect(screen.getByText("Accuracy mô hình")).toBeInTheDocument();
    expect(screen.getByText("Accuracy cơ sở")).toBeInTheDocument();
    expect(screen.getByText("Đang chạy...")).toBeDisabled();
    expect(screen.getByText("Chỉ hiện chưa đạt")).toBeInTheDocument();
  });
});
