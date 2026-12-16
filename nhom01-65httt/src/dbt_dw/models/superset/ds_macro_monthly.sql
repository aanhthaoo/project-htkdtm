{{ config(materialized='view', grants={'select': ['bi_readonly', 'bi_app']}) }}

select m.trade_date as period_end, t.date as published_date,
       i.code as indicator_code, i.name_vi as indicator_name, i.unit, m.value
from {{ ref('fact_macro_indicator') }} m
join {{ ref('dim_indicator') }} i using (indicator_key)
join {{ ref('dim_time') }} t on t.date_key = m.published_date_key
where m.source = 'manual_csv' and t.date <= current_date
