{#- Dataset Superset: chỉ số vĩ mô THEO THÁNG nhập tay (CPI, SXCN, xuất khẩu, nhập khẩu; nguồn manual_csv, TV4).
    Luôn kèm ngày công bố thật (published_date): số liệu chỉ "được biết" từ ngày này, không đọc như số có từ cuối kỳ (R6). -#}
{{ config(materialized='view') }}

select
    to_date(m.period_start_date_key::text, 'YYYYMMDD') as period_start,
    m.trade_date as period_end,
    to_date(m.published_date_key::text, 'YYYYMMDD') as published_date,
    i.code as indicator_code,
    i.name_vi as indicator_name,
    i.unit,
    m.value,
    m.pct_change_prev
from {{ ref('fact_macro_indicator') }} m
join {{ ref('dim_indicator') }} i on i.indicator_key = m.indicator_key
where m.source = 'manual_csv'
