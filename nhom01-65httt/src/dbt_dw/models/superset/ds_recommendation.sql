{#- Dataset Superset: khuyến nghị tăng/giảm/giữ tỷ trọng ngành theo tuần (quy tắc cố định, docs/ml_ket_qua.md mục 5).
    Chỉ lần chạy quy tắc mới nhất (giống /api/recommendations). Không phải lời khuyên đầu tư (R7). -#}
{{ config(materialized='view') }}

with latest as (
    select model_key from {{ ref('dim_model') }} where task = 'recommendation' order by trained_at desc limit 1
)
select
    t.date as week_start,
    s.icb_l2_code,
    s.icb_l2_name_vi,
    r.action,
    case r.action
        when 'increase' then 'Tăng tỷ trọng'
        when 'decrease' then 'Giảm tỷ trọng'
        else 'Giữ tỷ trọng'
    end as action_vi,
    r.confidence,
    r.score,
    r.signals,
    (r.signals like '%reversal%')::int as has_reversal,
    (r.signals like '%positive_news_outflow%' or r.signals like '%negative_news_inflow%')::int as has_mismatch,
    r.reason,
    r.prob_inflow,
    r.made_at
from {{ ref('fact_recommendation') }} r
join latest using (model_key)
join {{ ref('dim_time') }} t on t.date_key = r.week_start_date_key
join {{ ref('dim_sector') }} s on s.sector_key = r.sector_key
