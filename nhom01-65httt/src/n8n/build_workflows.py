"""Sinh các workflow n8n lõi (JSON) vào src/n8n/workflows/. Chạy từ thư mục nhom01-65httt/:

    python src/n8n/build_workflows.py

Workflow gọi bộ chạy ETL (etl-runner) và backend qua biến môi trường của n8n (xem docker-compose.yml):
ETL_RUNNER_URL, BACKEND_URL, SERVICE_KEY. Import: docker compose exec n8n n8n import:workflow --separate --input=/workflows
"""

import json
from pathlib import Path

OUT = Path(__file__).parent / "workflows"
KEY_HEADER = {"parameters": [{"name": "X-Service-Key", "value": "={{ $env.SERVICE_KEY }}"}]}


def http(
    name, x, y, method, url, *, query=None, body=None, never_error=True, continue_on_error=True
):
    params = {
        "method": method,
        "url": url,
        "sendHeaders": True,
        "headerParameters": KEY_HEADER,
        "options": {
            "response": {"response": {"fullResponse": True, "neverError": never_error}},
            "timeout": 30000,
        },
    }
    if query:
        params["sendQuery"] = True
        params["queryParameters"] = {
            "parameters": [{"name": k, "value": v} for k, v in query.items()]
        }
    if body:
        params["sendBody"] = True
        params["specifyBody"] = "json"
        params["jsonBody"] = body
    node = {
        "parameters": params,
        "name": name,
        "type": "n8n-nodes-base.httpRequest",
        "typeVersion": 4.2,
        "position": [x, y],
    }
    if continue_on_error:
        node["onError"] = "continueRegularOutput"
    return node


def fetch_alert_triggers(name, x, y, date):
    return http(
        name,
        x,
        y,
        "GET",
        BACKEND + "/api/internal/alerts/triggers",
        query={"date": date},
        never_error=False,
        continue_on_error=False,
    )


def dispatch_alert(name, x, y, trigger, date_node):
    """Tra người nhận; business_date lấy từ ngày của bước lấy điều kiện để chống gửi trùng đúng ngày tín hiệu
    (kể cả khi ETL chạy lại sau nửa đêm)."""
    return http(
        name,
        x,
        y,
        "POST",
        BACKEND + "/api/internal/alerts/dispatch",
        body=(
            "={{ JSON.stringify({"
            f" alert_type: {trigger}.alert_type,"
            f" entity_type: {trigger}.entity_type,"
            f" entity_code: {trigger}.entity_code,"
            f" business_date: $('{date_node}').first().json.body.date"
            " }) }}"
        ),
        never_error=False,
        continue_on_error=False,
    )


def if_node(name, x, y, expression):
    return {
        "parameters": {"conditions": {"boolean": [{"value1": expression, "value2": True}]}},
        "name": name,
        "type": "n8n-nodes-base.if",
        "typeVersion": 1,
        "position": [x, y],
    }


def simple(name, x, y, type_, params=None, version=1):
    return {
        "parameters": params or {},
        "name": name,
        "type": type_,
        "typeVersion": version,
        "position": [x, y],
    }


def execute_workflow(name, x, y, workflow_id):
    node = simple(
        name,
        x,
        y,
        "n8n-nodes-base.executeWorkflow",
        {
            "source": "database",
            "workflowId": workflow_id,
            "options": {"waitForSubWorkflow": False},
        },
    )
    node["onError"] = "continueRegularOutput"
    return node


def send_email(name, x, y, *, to, subject, message):
    """Tạo nút Send Email. Chọn credential SMTP trên n8n sau khi import."""
    return simple(
        name,
        x,
        y,
        "n8n-nodes-base.emailSend",
        {
            "resource": "email",
            "operation": "send",
            "fromEmail": "={{ $env.SMTP_FROM_EMAIL }}",
            "toEmail": to,
            "subject": subject,
            "emailFormat": "text",
            "text": message,
            "options": {"appendAttribution": False},
        },
        2.1,
    )


def link(*pairs):
    """link(("A", "B"), ("B", "C", 1)) -> connections; phần tử thứ 3 là chỉ số cổng ra (0 = đúng, 1 = sai)."""
    out: dict = {}
    for p in pairs:
        src, dst = p[0], p[1]
        port = p[2] if len(p) > 2 else 0
        slots = out.setdefault(src, {"main": []})["main"]
        while len(slots) <= port:
            slots.append([])
        slots[port].append({"node": dst, "type": "main", "index": 0})
    return out


def workflow(wid, name, nodes, connections):
    return {
        "id": wid,
        "name": name,
        "active": False,
        "nodes": nodes,
        "connections": connections,
        "settings": {"executionOrder": "v1", "timezone": "Asia/Ho_Chi_Minh"},
        "pinData": {},
    }


RUNNER = "={{ $env.ETL_RUNNER_URL }}"
BACKEND = "={{ $env.BACKEND_URL }}"
ALERT_TRIGGERS_WORKFLOW = "alert-triggers-after-close"
WEEKLY_DIGEST_WORKFLOW = "weekly-digest-after-close"
ETL_FAILURE_WORKFLOW = "etl-failure-notification"
ETL_START_LOCAL = "DateTime.fromISO($json.started_at).setZone('Asia/Ho_Chi_Minh')"
ETL_BUSINESS_DATE = "={{ " + ETL_START_LOCAL + ".toISODate() }}"
OK_START = "={{ [202, 409].includes($json.statusCode) }}"  # 202 đã nhận, 409 đang bận (bình thường với lịch theo giờ)


def failure_event(job_expr: str, message_expr: str) -> str:
    return (
        "={{ JSON.stringify({ job: "
        + job_expr
        + ", status: 'failed', message: "
        + message_expr
        + " }) }}"
    )


def notify_etl_failure(x, y, *, job, stage, run_id="={{ null }}"):
    label = {"start": "khởi động", "run": "thực thi"}[stage]
    fields = (
        ("job", job, "string"),
        ("stage", stage, "string"),
        ("run_id", run_id, "number"),
        ("event_id", "={{ $json.statusCode === 201 ? $json.body?.run_id ?? null : null }}", "number"),
    )
    payload = simple(
        f"Chuẩn bị báo lỗi {label}",
        x,
        y,
        "n8n-nodes-base.set",
        {
            "assignments": {
                "assignments": [
                    {"id": name, "name": name, "value": value, "type": field_type}
                    for name, value, field_type in fields
                ]
            },
            "options": {},
        },
        3.4,
    )
    caller = execute_workflow(f"Báo lỗi {label} ETL", x + 260, y, ETL_FAILURE_WORKFLOW)
    return payload, caller


MSG_START_FAIL = (
    "String($json.error ? $json.error.message : JSON.stringify($json.body)).slice(0, 500)"
)


def hourly():
    failure_payload, failure_notice = notify_etl_failure(1040, 200, job="rss", stage="start")
    nodes = [
        simple(
            "Mỗi giờ",
            0,
            0,
            "n8n-nodes-base.scheduleTrigger",
            {"rule": {"interval": [{"field": "hours", "hoursInterval": 1}]}},
            1.2,
        ),
        simple("Chạy thủ công", 0, 200, "n8n-nodes-base.manualTrigger"),
        http(
            "Thu thập RSS",
            260,
            100,
            "POST",
            RUNNER + "/jobs/rss",
            query={"trigger": "n8n", "requested_by": "n8n-hourly"},
        ),
        if_node("Đã nhận hoặc đang bận?", 520, 100, OK_START),
        simple("Xong", 780, 20, "n8n-nodes-base.noOp"),
        http(
            "Ghi lỗi vào nhật ký",
            780,
            200,
            "POST",
            BACKEND + "/api/internal/etl/events",
            body=failure_event("'rss'", MSG_START_FAIL),
        ),
        failure_payload,
        failure_notice,
    ]
    links = link(
        ("Mỗi giờ", "Thu thập RSS"),
        ("Chạy thủ công", "Thu thập RSS"),
        ("Thu thập RSS", "Đã nhận hoặc đang bận?"),
        ("Đã nhận hoặc đang bận?", "Xong", 0),
        ("Đã nhận hoặc đang bận?", "Ghi lỗi vào nhật ký", 1),
        ("Ghi lỗi vào nhật ký", failure_payload["name"]),
        (failure_payload["name"], failure_notice["name"]),
    )
    return workflow("etl-hourly", "ETL - Thu thập tin RSS theo giờ", nodes, links)


def after_close():
    alerts = execute_workflow("Lấy điều kiện cảnh báo sau phiên", 2600, 20, ALERT_TRIGGERS_WORKFLOW)
    digest = execute_workflow("Chạy bản tin cuối tuần", 2860, -160, WEEKLY_DIGEST_WORKFLOW)
    start_payload, start_notice = notify_etl_failure(1040, 260, job="after_close", stage="start")
    run_payload, run_notice = notify_etl_failure(
        2600,
        200,
        job="after_close",
        stage="run",
        run_id="={{ $('Lưu mã lần chạy').first().json.run_id }}",
    )
    nodes = [
        simple(
            "15h30 các ngày làm việc",
            0,
            0,
            "n8n-nodes-base.scheduleTrigger",
            {"rule": {"interval": [{"field": "cronExpression", "expression": "30 15 * * 1-5"}]}},
            1.2,
        ),
        simple("Chạy thủ công", 0, 200, "n8n-nodes-base.manualTrigger"),
        http(
            "Chạy chuỗi sau phiên",
            260,
            100,
            "POST",
            RUNNER + "/jobs/after_close",
            query={"trigger": "n8n", "requested_by": "n8n-after-close"},
        ),
        if_node("Đã nhận?", 520, 100, "={{ $json.statusCode === 202 }}"),
        simple(
            "Lưu mã lần chạy",
            780,
            20,
            "n8n-nodes-base.set",
            {
                "assignments": {
                    "assignments": [
                        {
                            "id": "a1",
                            "name": "run_id",
                            "value": "={{ $json.body.run_id }}",
                            "type": "number",
                        }
                    ]
                },
                "options": {},
            },
            3.4,
        ),
        simple(
            "Chờ 60 giây", 1040, 20, "n8n-nodes-base.wait", {"amount": 60, "unit": "seconds"}, 1.1
        ),
        http(
            "Xem trạng thái",
            1300,
            20,
            "GET",
            "={{ $env.ETL_RUNNER_URL + '/jobs/' + $json.run_id }}",
        ),
        simple(
            "Đọc trạng thái",
            1560,
            20,
            "n8n-nodes-base.set",
            {
                "assignments": {
                    "assignments": [
                        {
                            "id": "b1",
                            "name": "run_id",
                            "value": "={{ $json.body.id }}",
                            "type": "number",
                        },
                        {
                            "id": "b2",
                            "name": "status",
                            "value": "={{ $json.body.status }}",
                            "type": "string",
                        },
                        {
                            "id": "b3",
                            "name": "log_tail",
                            "value": "={{ $json.body.log_tail }}",
                            "type": "string",
                        },
                        {
                            "id": "b4",
                            "name": "started_at",
                            "value": "={{ $json.body.started_at }}",
                            "type": "string",
                        },
                    ]
                },
                "options": {},
            },
            3.4,
        ),
        if_node("Còn chạy?", 1820, 20, "={{ $json.status === 'running' }}"),
        if_node("Thành công?", 2080, 100, "={{ $json.status === 'success' }}"),
        simple("Xong", 2340, 20, "n8n-nodes-base.noOp"),
        alerts,
        if_node("ETL thứ Sáu?", 2600, -160, "={{ " + ETL_START_LOCAL + ".weekday === 5 }}"),
        digest,
        http(
            "Ghi lỗi vào nhật ký (chuỗi lỗi)",
            2340,
            200,
            "POST",
            BACKEND + "/api/internal/etl/events",
            body=failure_event(
                "'after_close'",
                "String($json.log_tail || 'Chuỗi sau phiên thất bại').slice(0, 500)",
            ),
        ),
        http(
            "Ghi lỗi vào nhật ký (không khởi động được)",
            780,
            220,
            "POST",
            BACKEND + "/api/internal/etl/events",
            body=failure_event("'after_close'", MSG_START_FAIL),
        ),
        start_payload,
        start_notice,
        run_payload,
        run_notice,
    ]
    links = link(
        ("15h30 các ngày làm việc", "Chạy chuỗi sau phiên"),
        ("Chạy thủ công", "Chạy chuỗi sau phiên"),
        ("Chạy chuỗi sau phiên", "Đã nhận?"),
        ("Đã nhận?", "Lưu mã lần chạy", 0),
        ("Đã nhận?", "Ghi lỗi vào nhật ký (không khởi động được)", 1),
        ("Lưu mã lần chạy", "Chờ 60 giây"),
        ("Chờ 60 giây", "Xem trạng thái"),
        ("Xem trạng thái", "Đọc trạng thái"),
        ("Đọc trạng thái", "Còn chạy?"),
        ("Còn chạy?", "Chờ 60 giây", 0),
        ("Còn chạy?", "Thành công?", 1),
        ("Thành công?", "Xong", 0),
        ("Xong", alerts["name"]),
        ("Xong", "ETL thứ Sáu?"),
        ("ETL thứ Sáu?", digest["name"], 0),
        ("Thành công?", "Ghi lỗi vào nhật ký (chuỗi lỗi)", 1),
        ("Ghi lỗi vào nhật ký (không khởi động được)", start_payload["name"]),
        (start_payload["name"], start_notice["name"]),
        ("Ghi lỗi vào nhật ký (chuỗi lỗi)", run_payload["name"]),
        (run_payload["name"], run_notice["name"]),
    )
    return workflow(
        "etl-after-close",
        "ETL - Chuỗi sau phiên 15h30 (giá, quốc tế, dbt, chất lượng)",
        nodes,
        links,
    )


def alert_triggers():
    trigger = "$('Tách từng điều kiện').item.json.trigger"
    # "Tên ngành (mã)"; backend cũ không có entity_name thì chỉ hiện mã
    label = (
        f"({trigger}.entity_name ? {trigger}.entity_name + ' (' + {trigger}.entity_code + ')'"
        f" : {trigger}.entity_code)"
    )
    email_details = (
        "'Ngày tín hiệu: ' + $('Lấy điều kiện cảnh báo').item.json.body.date,"
        f"'Lý do: ' + ({trigger}.reason || 'Chưa có mô tả.'),"
        "'Xem thêm: ' + $env.APP_PUBLIC_URL,"
        "'Thông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư.'"
    )
    reversal_email = send_email(
        "Gửi email đảo chiều dòng tiền",
        2080,
        20,
        to="={{ $json.recipient.email }}",
        subject="={{ 'Cảnh báo đảo chiều dòng tiền: ' + " + label + " }}",
        message=(
            "={{ ["
            f"'Đã ghi nhận tín hiệu đảo chiều dòng tiền cho ' + {label},"
            + email_details
            + "].join('\\n') }}"
        ),
    )
    negative_news_email = send_email(
        "Gửi email tin tiêu cực",
        2080,
        180,
        to="={{ $json.recipient.email }}",
        subject="={{ 'Cảnh báo tin tiêu cực: ' + " + label + " }}",
        message=(
            "={{ ["
            f"'Đã ghi nhận tín hiệu tin tiêu cực cho ' + {label},"
            "'Cảm xúc phản ánh nội dung tin trong phiên và không dự báo biến động giá.',"
            + email_details
            + "].join('\\n') }}"
        ),
    )
    reversal_email["disabled"] = negative_news_email["disabled"] = True
    nodes = [
        simple("ETL cuối phiên thành công", 0, 100, "n8n-nodes-base.executeWorkflowTrigger"),
        fetch_alert_triggers("Lấy điều kiện cảnh báo", 260, 100, ETL_BUSINESS_DATE),
        simple(
            "Tách từng điều kiện",
            520,
            100,
            "n8n-nodes-base.splitOut",
            {"fieldToSplitOut": "body.items", "options": {"destinationFieldName": "trigger"}},
        ),
        if_node(
            "Cảnh báo theo phiên?",
            780,
            100,
            "={{ ['flow_reversal', 'negative_news'].includes($json.trigger.alert_type) }}",
        ),
        dispatch_alert("Tra người nhận cảnh báo", 1040, 100, "$json.trigger", "Lấy điều kiện cảnh báo"),
        if_node("Có người nhận?", 1300, 100, "={{ $json.body.recipients.length > 0 }}"),
        simple(
            "Tách người nhận cảnh báo",
            1560,
            100,
            "n8n-nodes-base.splitOut",
            {"fieldToSplitOut": "body.recipients", "options": {"destinationFieldName": "recipient"}},
        ),
        if_node(
            "Đảo chiều dòng tiền?",
            1820,
            100,
            "={{ " + trigger + ".alert_type === 'flow_reversal' }}",
        ),
        reversal_email,
        negative_news_email,
    ]
    return workflow(
        ALERT_TRIGGERS_WORKFLOW,
        "Cảnh báo - Lấy điều kiện sau phiên",
        nodes,
        link(
            ("ETL cuối phiên thành công", "Lấy điều kiện cảnh báo"),
            ("Lấy điều kiện cảnh báo", "Tách từng điều kiện"),
            ("Tách từng điều kiện", "Cảnh báo theo phiên?"),
            ("Cảnh báo theo phiên?", "Tra người nhận cảnh báo", 0),
            ("Tra người nhận cảnh báo", "Có người nhận?"),
            ("Có người nhận?", "Tách người nhận cảnh báo", 0),
            ("Tách người nhận cảnh báo", "Đảo chiều dòng tiền?"),
            ("Đảo chiều dòng tiền?", reversal_email["name"], 0),
            ("Đảo chiều dòng tiền?", negative_news_email["name"], 1),
        ),
    )


def weekly_digest():
    split = "Tách từng đối tượng bản tin"
    linked_trigger = f"$('{split}').item.json.trigger"
    email = send_email(
        "Gửi email bản tin",
        2600,
        100,
        to="={{ $json.to }}",
        subject="={{ $json.subject }}",
        message=(
            "={{ $json.message + '\\n\\nXem thêm: ' + $env.APP_PUBLIC_URL"
            " + '\\nThông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư.' }}"
        ),
    )
    email["disabled"] = True
    nodes = [
        simple("ETL thứ Sáu thành công", 0, 100, "n8n-nodes-base.executeWorkflowTrigger"),
        simple(
            "Ghi ngày bản tin",
            260,
            100,
            "n8n-nodes-base.set",
            {
                "assignments": {
                    "assignments": [
                        {
                            "id": "digest-date",
                            "name": "date",
                            "value": ETL_BUSINESS_DATE,
                            "type": "string",
                        }
                    ]
                },
                "options": {},
            },
            3.4,
        ),
        fetch_alert_triggers("Lấy điều kiện bản tin", 520, 100, "={{ $json.date }}"),
        simple(
            split,
            780,
            100,
            "n8n-nodes-base.splitOut",
            {"fieldToSplitOut": "body.items", "options": {"destinationFieldName": "trigger"}},
        ),
        if_node("Bản tin tuần?", 1040, 100, "={{ $json.trigger.alert_type === 'weekly_digest' }}"),
        http(
            "Lấy nội dung bản tin",
            1300,
            100,
            "GET",
            BACKEND + "/api/internal/digest",
            query={
                "entity_type": "={{ $json.trigger.entity_type }}",
                "entity_code": "={{ $json.trigger.entity_code }}",
            },
            never_error=False,
            continue_on_error=False,
        ),
        dispatch_alert("Tra người nhận bản tin", 1560, 100, linked_trigger, "Lấy điều kiện bản tin"),
        if_node("Có người nhận bản tin?", 1820, 100, "={{ $json.body.recipients.length > 0 }}"),
        simple(
            "Tách người nhận bản tin",
            2080,
            100,
            "n8n-nodes-base.splitOut",
            {"fieldToSplitOut": "body.recipients", "options": {"destinationFieldName": "recipient"}},
        ),
        simple(
            "Soạn email bản tin",
            2340,
            100,
            "n8n-nodes-base.code",
            {
                "mode": "runOnceForAllItems",
                "jsCode": Path(__file__).with_name("weekly_digest_email.js").read_text(encoding="utf-8"),
            },
            2,
        ),
        email,
    ]
    return workflow(
        WEEKLY_DIGEST_WORKFLOW,
        "Bản tin cuối tuần - Sau ETL thứ Sáu",
        nodes,
        link(
            ("ETL thứ Sáu thành công", "Ghi ngày bản tin"),
            ("Ghi ngày bản tin", "Lấy điều kiện bản tin"),
            ("Lấy điều kiện bản tin", split),
            (split, "Bản tin tuần?"),
            ("Bản tin tuần?", "Lấy nội dung bản tin", 0),
            ("Lấy nội dung bản tin", "Tra người nhận bản tin"),
            ("Tra người nhận bản tin", "Có người nhận bản tin?"),
            ("Có người nhận bản tin?", "Tách người nhận bản tin", 0),
            ("Tách người nhận bản tin", "Soạn email bản tin"),
            ("Soạn email bản tin", email["name"]),
        ),
    )


def rerun_webhook():
    job = "$json.body.job"
    failure_payload, failure_notice = notify_etl_failure(
        1300,
        200,
        job=(
            "={{ String($('Webhook chạy lại ETL').item.json.body.job ?? 'không rõ')"
            ".replace(/[\\r\\n]+/g, ' ').trim().slice(0, 80) }}"
        ),
        stage="start",
    )
    nodes = [
        simple(
            "Webhook chạy lại ETL",
            0,
            100,
            "n8n-nodes-base.webhook",
            {
                "httpMethod": "POST",
                "path": "etl-run",
                "responseMode": "responseNode",
                "options": {},
            },
            2,
        ),
        http(
            "Gọi bộ chạy ETL",
            260,
            100,
            "POST",
            "={{ $env.ETL_RUNNER_URL + '/jobs/' + encodeURIComponent(" + job + ") }}",
            query={"trigger": "n8n", "requested_by": "n8n-webhook"},
        ),
        if_node("Đã nhận?", 520, 100, "={{ $json.statusCode === 202 }}"),
        simple(
            "Trả kết quả",
            780,
            20,
            "n8n-nodes-base.respondToWebhook",
            {
                "respondWith": "json",
                "responseBody": "={{ JSON.stringify($json.body) }}",
                "options": {"responseCode": 202},
            },
            1.1,
        ),
        http(
            "Ghi lỗi vào nhật ký",
            780,
            200,
            "POST",
            BACKEND + "/api/internal/etl/events",
            body=failure_event(
                "String($('Webhook chạy lại ETL').item.json.body.job)",
                MSG_START_FAIL,
            ),
        ),
        simple(
            "Trả lỗi",
            1040,
            200,
            "n8n-nodes-base.respondToWebhook",
            {
                "respondWith": "json",
                "responseBody": "={{ JSON.stringify({ error: { code: 'etl_start_failed', message: 'Không khởi động được ETL, đã ghi nhật ký' } }) }}",
                "options": {"responseCode": 502},
            },
            1.1,
        ),
        failure_payload,
        failure_notice,
    ]
    links = link(
        ("Webhook chạy lại ETL", "Gọi bộ chạy ETL"),
        ("Gọi bộ chạy ETL", "Đã nhận?"),
        ("Đã nhận?", "Trả kết quả", 0),
        ("Đã nhận?", "Ghi lỗi vào nhật ký", 1),
        ("Ghi lỗi vào nhật ký", "Trả lỗi"),
        ("Trả lỗi", failure_payload["name"]),
        (failure_payload["name"], failure_notice["name"]),
    )
    wf = workflow("etl-rerun-webhook", "ETL - Chạy lại thủ công qua webhook", nodes, links)
    nodes[0]["webhookId"] = "etl-run-webhook"
    return wf


def etl_failure_notification():
    trigger = simple("Nhận thông tin lỗi ETL", 0, 100, "n8n-nodes-base.executeWorkflowTrigger")
    email = send_email(
        "Gửi email lỗi ETL",
        260,
        100,
        to="={{ $env.ETL_ALERT_EMAIL_TO }}",
        subject="={{ '[ETL] Job thất bại: ' + $json.job }}",
        message=(
            "={{ ["
            "'Job: ' + $json.job,"
            "'Giai đoạn: ' + (({ start: 'Khởi động job', run: 'Thực thi job' })[$json.stage] || 'Chưa xác định'),"
            "'Mã lần chạy: ' + ($json.run_id ?? 'Chưa có'),"
            "'Mã nhật ký lỗi: ' + ($json.event_id ?? 'Chưa có'),"
            "'Xem nhật ký tại: ' + $env.APP_PUBLIC_URL.replace(/\\/+$/, '') + '/admin',"
            "'Thông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư.'"
            "].join('\\n') }}"
        ),
    )
    email["disabled"] = True
    return workflow(
        ETL_FAILURE_WORKFLOW,
        "ETL - Báo lỗi cho quản trị viên",
        [trigger, email],
        link((trigger["name"], email["name"])),
    )


def alert_sample():
    email = send_email(
        "Gửi email SMTP",
        780,
        100,
        to="={{ $json.recipient.email }}",
        subject="Bản thử cảnh báo đầu tư",
        message=(
            "={{ 'Đây là email kiểm thử cảnh báo.\\n'"
            " + $env.APP_PUBLIC_URL"
            " + '\\nThông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư.' }}"
        ),
    )
    email["disabled"] = True
    nodes = [
        simple(
            "Webhook cảnh báo",
            0,
            100,
            "n8n-nodes-base.webhook",
            {
                "httpMethod": "POST",
                "path": "alert-dispatch",
                "responseMode": "responseNode",
                "options": {},
            },
            2,
        ),
        http(
            "Lấy người đăng ký",
            260,
            100,
            "POST",
            BACKEND + "/api/internal/alerts/dispatch",
            body="={{ JSON.stringify({ alert_type: $json.body.alert_type, entity_type: $json.body.entity_type, entity_code: $json.body.entity_code }) }}",
            continue_on_error=False,
            never_error=False,
        ),
        simple(
            "Tách từng người nhận",
            520,
            100,
            "n8n-nodes-base.splitOut",
            {"fieldToSplitOut": "body.recipients", "options": {"destinationFieldName": "recipient"}},
            1,
        ),
        email,
        simple(
            "Trả kết quả",
            1040,
            100,
            "n8n-nodes-base.respondToWebhook",
            {
                "respondWith": "json",
                "responseBody": "={{ JSON.stringify({ dispatched: $input.all().length }) }}",
                "options": {"responseCode": 200},
            },
            1.1,
        ),
    ]
    links = link(
        ("Webhook cảnh báo", "Lấy người đăng ký"),
        ("Lấy người đăng ký", "Tách từng người nhận"),
        ("Tách từng người nhận", email["name"]),
        (email["name"], "Trả kết quả"),
    )
    wf = workflow(
        "alert-dispatch-sample", "Mẫu - Gửi cảnh báo email (TV5 hoàn thiện)", nodes, links
    )
    nodes[0]["webhookId"] = "alert-dispatch-webhook"
    return wf


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for wf in (
        hourly(),
        after_close(),
        rerun_webhook(),
        alert_sample(),
        alert_triggers(),
        weekly_digest(),
        etl_failure_notification(),
    ):
        path = OUT / f"{wf['id']}.json"
        path.write_text(json.dumps(wf, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Đã ghi {path.name}: {len(wf['nodes'])} nút")


if __name__ == "__main__":
    main()
