import { describe, expect, it } from "vitest";
import getClusterLabel from "../pages/tv2/clusterLabels";

describe("getClusterLabel", () => {
  it("có mô tả cho cả tên cũ và tên mới của cụm tự doanh (chạy lại 14/12/2026)", () => {
    expect(getClusterLabel("tu_doanh_chu_dao+thanh_khoan_cao").label).toBe("Tự doanh chủ đạo, thanh khoản cao");
    expect(getClusterLabel("tu_doanh_chu_dao+ngoai_chu_dao").label).toBe("Tự doanh và khối ngoại chủ đạo");
  });

  it("nhãn lạ hiện nguyên văn, nhãn rỗng báo chưa có nhãn", () => {
    expect(getClusterLabel("cum_moi+abc").label).toBe("cum_moi+abc");
    expect(getClusterLabel(null).label).toBe("Chưa có nhãn");
  });
});
