{#- Dataset Superset: dòng vốn ròng vào các quỹ ETF theo tháng (nhập tay từ báo cáo quỹ, TV4), tỷ đồng,
    đặt cạnh khối ngoại ròng toàn thị trường cùng tháng. -#}
{{ config(materialized='view') }}

with market as (
    select date_trunc('month', trade_date)::date as month_start_date, sum(foreign_net_bn) as foreign_net_bn
    from {{ ref('mv_market_daily_kpi') }}
    group by 1
)
select
    e.month_start_date,
    e.etf_name,
    e.net_flow_bn,
    m.foreign_net_bn as market_foreign_net_bn,
    e.source
from {{ ref('fact_etf_flow_monthly') }} e
left join market m on m.month_start_date = e.month_start_date
