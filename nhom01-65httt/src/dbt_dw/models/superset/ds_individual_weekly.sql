{{ config(materialized='view', grants={'select': ['bi_readonly', 'bi_app']}) }}

select week_start_date, buy_value_bn, sell_value_bn, net_value_bn
from {{ ref('fact_individual_flow_weekly') }}
