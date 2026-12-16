{#- Dataset Superset: mua/bán của nhà đầu tư cá nhân trong nước theo tuần (nhập tay từ báo cáo tuần, TV4), tỷ đồng,
    đặt cạnh khối ngoại ròng và tổng giá trị giao dịch cổ phiếu cùng tuần trong kho để đối chiếu
    (giao dịch cá nhân không thể vượt tổng giá trị giao dịch). Chỉ các tuần có số liệu thật, không nội suy. -#}
{{ config(materialized='view') }}

with market as (
    select
        date_trunc('week', trade_date)::date as week_start_date,
        sum(stock_value_bn) as market_value_bn,
        sum(foreign_net_bn) as foreign_net_bn,
        count(*) as n_sessions
    from {{ ref('mv_market_daily_kpi') }}
    group by 1
)
select
    w.week_start_date,
    w.buy_value_bn,
    w.sell_value_bn,
    w.net_value_bn,
    m.foreign_net_bn,
    m.market_value_bn,
    m.n_sessions,
    (w.buy_value_bn + w.sell_value_bn) / nullif(2 * m.market_value_bn, 0) as individual_share,
    w.source
from {{ ref('fact_individual_flow_weekly') }} w
left join market m on m.week_start_date = w.week_start_date
