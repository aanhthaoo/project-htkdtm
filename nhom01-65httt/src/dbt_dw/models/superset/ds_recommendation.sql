{{ config(materialized='view', grants={'select': ['bi_readonly', 'bi_app']}) }}

select t.date as week_start_date, s.icb_l2_name_vi, r.action, r.confidence,
       r.score, r.signals::text as signals, r.prob_inflow
from {{ ref('fact_recommendation') }} r
join {{ ref('dim_time') }} t on t.date_key = r.week_start_date_key
join {{ ref('dim_sector') }} s using (sector_key)
