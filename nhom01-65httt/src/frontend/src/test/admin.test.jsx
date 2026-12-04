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
            {
              model_key: 1,
              name: "xgb_sector_flow",
              task: "forecast",
              version: "v1",
              trained_at: "2026-11-27T00:00:00Z",
              train_range: "2020-2026",
              metrics: {
                accuracy: 0.634,
                accuracy_baseline_same_as_last_week: 0.626,
                auc: 0.65,
              },
            },
          ],
        };
      }
      return { ok: true, status: 200, json: async () => body };
    });

    render(<Admin />);

    await waitFor(() => {
      expect(screen.getByText("63.4%")).toBeInTheDocument();
      expect(screen.getByText("62.6%")).toBeInTheDocument();
    });
    expect(screen.getByText("Accuracy mô hình")).toBeInTheDocument();
    expect(screen.getByText("Accuracy cơ sở")).toBeInTheDocument();
    expect(screen.getByText("Đang chạy...")).toBeDisabled();
    expect(screen.getByText("Chỉ hiện chưa đạt")).toBeInTheDocument();
  });
});
