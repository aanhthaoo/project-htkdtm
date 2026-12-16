"""N9: số liệu cho bản nháp insight (docs/insight_nhap.md). Mọi con số trong bản nháp lấy từ đây hoặc từ dim_model.metrics.

Chỉ đọc dw. In JSON để dán vào tài liệu và để nhóm kiểm tra lại. Bản chốt ở docs/insight_nhap.md (giai đoạn 3).

Chạy (từ src/):  python -m ml.insights
"""

import json
import logging

import pandas as pd

from ml import common

log = logging.getLogger("ml.insights")

SECTOR_YEAR_SQL = """
SELECT year, icb_l2_code, icb_l2_name_vi, sum(net_value_bn) AS net_bn
FROM dw.ds_flow_daily WHERE investor_type = 'FOREIGN' AND icb_l2_code ~ '^[0-9]{4}$'
GROUP BY 1, 2, 3
"""
MARKET_YEAR_SQL = """
SELECT extract(year FROM trade_date)::int AS year, sum(foreign_net_bn) AS foreign_net_bn,
       round(avg(vnindex_pct_change)::numeric, 3) AS avg_daily_vnindex_pct
FROM dw.mv_market_daily_kpi GROUP BY 1 ORDER BY 1
"""
# Cá nhân trong nước (HOSE, bản tin SSI) so với khối ngoại cả thị trường theo tuần; chuỗi cá nhân gãy từ 05/05/2025 (KRX)
INDIVIDUAL_VS_FOREIGN_SQL = """
WITH f AS (SELECT date_trunc('week', trade_date)::date AS wk, sum(foreign_net_bn) AS fn, sum(prop_net_bn) AS pn
           FROM dw.mv_market_daily_kpi GROUP BY 1)
SELECT CASE WHEN i.week_start_date < DATE '2025-05-05' THEN 'before_krx' ELSE 'after_krx' END AS period,
       i.net_value_bn::float AS ind, f.fn::float AS fn, f.pn::float AS pn
FROM dw.fact_individual_flow_weekly i JOIN f ON f.wk = i.week_start_date
"""
# 5 quỹ ETF lớn (bản tin SSI, từ 10/2024) so với khối ngoại cả thị trường theo tháng; chỉ tháng đủ 5 quỹ
ETF_VS_FOREIGN_SQL = """
WITH e AS (SELECT month_start_date AS m, sum(net_flow_bn) AS en, count(DISTINCT etf_name) AS nf
           FROM dw.fact_etf_flow_monthly
           WHERE month_start_date >= DATE '2024-10-01' AND source LIKE '%%ssi.com.vn%%' GROUP BY 1),
     f AS (SELECT date_trunc('month', trade_date)::date AS m, sum(foreign_net_bn) AS fn FROM dw.mv_market_daily_kpi GROUP BY 1)
SELECT e.m, e.en::float AS en, f.fn::float AS fn FROM e JOIN f USING (m) WHERE e.nf = 5 ORDER BY 1
"""
ETF_BY_FUND_SQL = """
SELECT etf_name, sum(net_flow_bn)::float AS net_bn FROM dw.fact_etf_flow_monthly
WHERE month_start_date >= DATE '2024-10-01' AND source LIKE '%%ssi.com.vn%%' GROUP BY 1 ORDER BY 2
"""
MODEL_SQL = "SELECT task, name, version, metrics FROM dw.dim_model WHERE (task, trained_at) IN (SELECT task, max(trained_at) FROM dw.dim_model GROUP BY task)"


def top_bottom(sector_year: pd.DataFrame, year: int, k: int = 3) -> dict:
    g = sector_year[sector_year["year"] == year].sort_values("net_bn", ascending=False)
    row = lambda r: {"sector": r.icb_l2_name_vi, "net_bn": round(float(r.net_bn), 0)}  # noqa: E731
    return {
        "top_buy": [row(r) for r in g.head(k).itertuples()],
        "top_sell": [row(r) for r in g.tail(k).iloc[::-1].itertuples()],
    }


def rotation(sector_year: pd.DataFrame) -> list[dict]:
    """Ngành đổi chiều dòng tiền khối ngoại giữa hai năm liền kề (mua ròng năm trước, bán ròng năm sau hoặc ngược lại), kèm biên độ."""
    p = sector_year.pivot(index="icb_l2_name_vi", columns="year", values="net_bn")
    out = []
    years = sorted(p.columns)
    for a, b in zip(years[:-1], years[1:], strict=True):
        flip = p[(p[a] * p[b]) < 0].dropna(subset=[a, b])
        for name, r in flip.iterrows():
            out.append(
                {
                    "from": int(a),
                    "to": int(b),
                    "sector": name,
                    "net_from_bn": round(float(r[a])),
                    "net_to_bn": round(float(r[b])),
                }
            )
    return out


def individual_vs_foreign(df: pd.DataFrame) -> dict:
    """Tương quan và tỷ lệ tuần ngược chiều giữa cá nhân trong nước và khối ngoại (cả chuỗi và trước/sau KRX)."""

    def stats(g: pd.DataFrame) -> dict:
        return {
            "weeks": len(g),
            "corr_individual_foreign": round(float(g["ind"].corr(g["fn"])), 3),
            "corr_individual_prop": round(float(g["ind"].corr(g["pn"])), 3),
            "share_weeks_opposite_sign": round(float((g["ind"] * g["fn"] < 0).mean()), 3),
            "sum_individual_bn": round(float(g["ind"].sum())),
            "sum_foreign_bn": round(float(g["fn"].sum())),
        }

    return {"all": stats(df), **{p: stats(g) for p, g in df.groupby("period")}}


def etf_vs_foreign(df: pd.DataFrame, by_fund: pd.DataFrame) -> dict:
    return {
        "months": len(df),
        "from": str(df["m"].min()),
        "to": str(df["m"].max()),
        "etf5_net_bn": round(float(df["en"].sum())),
        "foreign_net_bn": round(float(df["fn"].sum())),
        "etf_share_of_foreign_net": round(float(df["en"].sum() / df["fn"].sum()), 3),
        "corr_monthly": round(float(df["en"].corr(df["fn"])), 3),
        "etf_outflow_months": int((df["en"] < 0).sum()),
        "by_fund_bn": {r.etf_name: round(float(r.net_bn)) for r in by_fund.itertuples()},
    }


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    with common.connect() as conn:
        sy = common.read_sql(conn, SECTOR_YEAR_SQL)
        market = common.read_sql(conn, MARKET_YEAR_SQL)
        models = common.read_sql(conn, MODEL_SQL)
        indiv = common.read_sql(conn, INDIVIDUAL_VS_FOREIGN_SQL)
        etf = common.read_sql(conn, ETF_VS_FOREIGN_SQL)
        etf_fund = common.read_sql(conn, ETF_BY_FUND_SQL)
    sy["net_bn"] = sy["net_bn"].astype(float)
    sy["year"] = sy["year"].astype(int)
    market["foreign_net_bn"] = market["foreign_net_bn"].astype(float).round(0)
    metrics = {r.task: r.metrics for r in models.itertuples()}
    years = sorted(sy["year"].unique())
    out = {
        "foreign_net_by_year_market_bn": market.set_index("year")["foreign_net_bn"].to_dict(),
        "sector_extremes": {int(y): top_bottom(sy, int(y)) for y in years[-3:]},
        "sector_flips_between_years": rotation(sy[sy["year"].isin(years[-4:])]),
        "individual_vs_foreign_weekly": individual_vs_foreign(indiv) if not indiv.empty else None,
        "etf5_vs_foreign_monthly": etf_vs_foreign(etf, etf_fund) if not etf.empty else None,
        "forecast": {
            k: metrics["forecast"].get(k)
            for k in ("baseline_same_as_last_week", "model", "abnormal", "bootstrap", "ranking")
        }
        if "forecast" in metrics
        else None,
        "clustering": {
            k: metrics["cluster"].get(k)
            for k in (
                "k",
                "silhouette",
                "features_dropped_not_persistent",
                "cluster_sizes",
                "n_clustered",
                "n_tail_clustered",
                "rule_labeled",
            )
        }
        if "cluster" in metrics
        else None,
        "sentiment": {
            k: metrics["sentiment"].get(k) for k in ("model", "baseline_tfidf_only", "test_n")
        }
        if "sentiment" in metrics
        else None,
        "recommendation": {
            k: metrics["recommendation"].get(k)
            for k in ("by_action", "backtest_test_2024_plus", "stats")
        }
        if "recommendation" in metrics
        else None,
    }
    print(json.dumps(common.to_jsonable(out), indent=1, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
