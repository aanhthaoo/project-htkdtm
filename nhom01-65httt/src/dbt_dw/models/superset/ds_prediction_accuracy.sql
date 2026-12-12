{#- Dataset Superset: độ chính xác dự báo chiều dòng tiền theo tuần mục tiêu, CẠNH mô hình cơ sở "tuần sau giống tuần này" (R7).
    Cùng công thức với GET /api/predictions/accuracy: mô hình dự báo mới nhất, chân trời 1 tuần, chỉ tuần đã có thực tế. -#}
{{ config(materialized='view') }}

with latest as (
    select model_key from {{ ref('dim_model') }} where task = 'forecast' order by trained_at desc limit 1
),
r as (
    select
        p.target_week_start_date_key as k,
        p.sector_key,
        p.predicted_class = p.actual_class as hit,
        lag(p.actual_class) over (partition by p.sector_key order by p.target_week_start_date_key) as prev_actual,
        p.actual_class
    from {{ ref('fact_prediction') }} p
    join latest using (model_key)
    where p.horizon_weeks = 1 and p.actual_class is not null
)
select
    t.date as target_week_start,
    avg(r.hit::int) as accuracy,
    avg((r.prev_actual = r.actual_class)::int) as baseline_accuracy,
    count(*) as n_sectors,
    count(r.prev_actual) as n_baseline
from r
join {{ ref('dim_time') }} t on t.date_key = r.k
group by t.date
