{{ config(materialized='view', grants={'select': ['bi_readonly', 'bi_app']}) }}

select month_start_date, etf_name, net_flow_bn
from {{ ref('fact_etf_flow_monthly') }}
