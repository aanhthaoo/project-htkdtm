"""Workflow n8n, bộ chạy ETL và CSV mẫu: kiểm tra cấu trúc (không cần Docker)."""

import csv
import importlib.util
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / "src" / "n8n" / "workflows"
TEMPLATES = ROOT / "src" / "ingestion" / "templates"
TRIGGERS = {
    "n8n-nodes-base.scheduleTrigger",
    "n8n-nodes-base.manualTrigger",
    "n8n-nodes-base.webhook",
    "n8n-nodes-base.executeWorkflowTrigger",
}
SUBWORKFLOW_EMAIL_COUNTS = {
    "alert-triggers-after-close": 2,
    "weekly-digest-after-close": 1,
    "etl-failure-notification": 1,
}
WORKFLOW_IDS = {
    "etl-hourly",
    "etl-after-close",
    "etl-rerun-webhook",
    "alert-dispatch-sample",
    *SUBWORKFLOW_EMAIL_COUNTS,
}


def load_workflows():
    return {
        p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted(WORKFLOWS.glob("*.json"))
    }


def test_co_du_workflow():
    assert set(load_workflows()) == WORKFLOW_IDS


@pytest.mark.parametrize("wid", sorted(WORKFLOW_IDS))
def test_workflow_hop_le(wid):
    wf = load_workflows()[wid]
    names = [n["name"] for n in wf["nodes"]]
    assert wf["id"] == wid and len(names) == len(set(names)), "tên nút phải duy nhất"
    assert any(n["type"] in TRIGGERS for n in wf["nodes"]), "thiếu nút kích hoạt"
    for src, outs in wf["connections"].items():
        assert src in names, f"nút nguồn {src} không tồn tại"
        for branch in outs["main"]:
            for target in branch:
                assert target["node"] in names, f"{src} -> {target['node']} không tồn tại"
    for n in wf["nodes"]:
        if n["type"] == "n8n-nodes-base.httpRequest":
            headers = {
                h["name"]: h["value"] for h in n["parameters"]["headerParameters"]["parameters"]
            }
            assert (
                headers.get("X-Service-Key") == "={{ $env.SERVICE_KEY }}"
            ), f"{n['name']} thiếu khóa dịch vụ"
            assert (
                "$env." in n["parameters"]["url"]
            ), "địa chỉ phải lấy từ biến môi trường, không ghi cứng"


def test_workflow_khong_chua_bi_mat_ghi_cung():
    text = "".join(p.read_text(encoding="utf-8") for p in WORKFLOWS.glob("*.json"))
    assert "password" not in text.lower() and "localhost" not in text and "127.0.0.1" not in text


@pytest.mark.parametrize(("wid", "email_count"), SUBWORKFLOW_EMAIL_COUNTS.items())
def test_internal_email_workflow_has_reachable_nodes_and_disabled_smtp(wid, email_count):
    wf = load_workflows()[wid]
    nodes = wf["nodes"]
    triggers = [node for node in nodes if node["type"] in TRIGGERS]
    assert [node["type"] for node in triggers] == ["n8n-nodes-base.executeWorkflowTrigger"]
    assert wf["active"] is False
    assert wf["pinData"] == {}

    reachable = set()
    pending = [triggers[0]["name"]]
    while pending:
        name = pending.pop()
        if name in reachable:
            continue
        reachable.add(name)
        for branch in wf["connections"].get(name, {}).get("main", []):
            pending.extend(target["node"] for target in branch)
    assert reachable == {node["name"] for node in nodes}

    email_nodes = [node for node in nodes if node["type"] == "n8n-nodes-base.emailSend"]
    assert len(email_nodes) == email_count
    for node in email_nodes:
        assert node["disabled"] is True
        assert "credentials" not in node
        assert node["parameters"]["fromEmail"] == "={{ $env.SMTP_FROM_EMAIL }}"


def test_alert_sample_has_disabled_smtp_node_for_each_recipient():
    wf = load_workflows()["alert-dispatch-sample"]
    assert wf["active"] is False
    nodes = {node["name"]: node for node in wf["nodes"]}
    split = nodes["Tách từng người nhận"]
    email = nodes["Gửi email SMTP"]
    assert split["parameters"]["fieldToSplitOut"] == "body.recipients"
    assert split["parameters"]["options"]["destinationFieldName"] == "recipient"
    assert wf["connections"][split["name"]]["main"][0][0]["node"] == email["name"]
    assert email["type"] == "n8n-nodes-base.emailSend"
    assert email["typeVersion"] == 2.1
    assert email["disabled"] is True
    assert "credentials" not in email
    params = email["parameters"]
    assert params["fromEmail"] == "={{ $env.SMTP_FROM_EMAIL }}"
    assert params["toEmail"] == "={{ $json.recipient.email }}"
    assert "$env.APP_PUBLIC_URL" in params["text"]


def test_workflow_sau_phien_co_vong_cho_va_xu_ly_loi():
    wf = load_workflows()["etl-after-close"]
    conn = wf["connections"]
    assert "Chờ 60 giây" in {
        t["node"] for t in conn["Còn chạy?"]["main"][0]
    }, "phải có vòng chờ khi còn chạy"
    failed_calls = [n for n in wf["nodes"] if n["name"].startswith("Ghi lỗi vào nhật ký")]
    assert len(failed_calls) == 2, "lỗi khi khởi động và lỗi khi chạy đều phải ghi nhật ký"


@pytest.mark.parametrize(
    ("workflow_id", "gate", "logger", "label", "response_node"),
    [
        ("etl-hourly", "Đã nhận hoặc đang bận?", "Ghi lỗi vào nhật ký", "khởi động", None),
        ("etl-after-close", "Đã nhận?", "Ghi lỗi vào nhật ký (không khởi động được)", "khởi động", None),
        ("etl-after-close", "Thành công?", "Ghi lỗi vào nhật ký (chuỗi lỗi)", "thực thi", None),
        ("etl-rerun-webhook", "Đã nhận?", "Ghi lỗi vào nhật ký", "khởi động", "Trả lỗi"),
    ],
)
def test_etl_failure_notification_follows_logging(workflow_id, gate, logger, label, response_node):
    wf = load_workflows()[workflow_id]
    nodes = {node["name"]: node for node in wf["nodes"]}
    connections = wf["connections"]
    payload_name = f"Chuẩn bị báo lỗi {label}"
    caller_name = f"Báo lỗi {label} ETL"

    assert [target["node"] for target in connections[gate]["main"][1]] == [logger]
    assert nodes[logger]["parameters"]["method"] == "POST"
    assert nodes[logger]["parameters"]["url"].endswith("/api/internal/etl/events")
    if response_node:
        assert [target["node"] for target in connections[logger]["main"][0]] == [response_node]
        assert nodes[response_node]["parameters"]["options"]["responseCode"] == 502
    assert [target["node"] for target in connections[response_node or logger]["main"][0]] == [payload_name]
    assert [target["node"] for target in connections[payload_name]["main"][0]] == [caller_name]

    caller = nodes[caller_name]
    assert caller["type"] == "n8n-nodes-base.executeWorkflow"
    assert caller["parameters"]["workflowId"] == "etl-failure-notification"
    assert caller["parameters"]["options"]["waitForSubWorkflow"] is False
    assert caller["onError"] == "continueRegularOutput"


def test_alert_triggers_run_only_after_successful_etl():
    workflows = load_workflows()
    parent = workflows["etl-after-close"]
    child = workflows["alert-triggers-after-close"]
    success, failure = parent["connections"]["Thành công?"]["main"]
    assert [target["node"] for target in success] == ["Xong"]
    assert [target["node"] for target in failure] == ["Ghi lỗi vào nhật ký (chuỗi lỗi)"]

    caller = next(node for node in parent["nodes"] if node["name"] == "Lấy điều kiện cảnh báo sau phiên")
    assert caller["type"] == "n8n-nodes-base.executeWorkflow"
    assert caller["name"] in [target["node"] for target in parent["connections"]["Xong"]["main"][0]]
    assert caller["parameters"]["workflowId"] == child["id"]
    assert caller["parameters"]["options"]["waitForSubWorkflow"] is False
    assert caller["onError"] == "continueRegularOutput"
    status = next(node for node in parent["nodes"] if node["name"] == "Đọc trạng thái")
    assignments = status["parameters"]["assignments"]["assignments"]
    assert any(a["name"] == "started_at" and a["value"] == "={{ $json.body.started_at }}" for a in assignments)

    trigger = next(node for node in child["nodes"] if node["type"] == "n8n-nodes-base.executeWorkflowTrigger")
    request = next(node for node in child["nodes"] if node["name"] == "Lấy điều kiện cảnh báo")
    assert [target["node"] for target in child["connections"][trigger["name"]]["main"][0]] == [request["name"]]
    params = request["parameters"]
    assert params["method"] == "GET"
    assert params["url"].endswith("/api/internal/alerts/triggers")
    assert params["queryParameters"]["parameters"] == [
        {"name": "date", "value": "={{ DateTime.fromISO($json.started_at).setZone('Asia/Ho_Chi_Minh').toISODate() }}"}
    ]
    assert params["options"]["response"]["response"]["neverError"] is False
    assert "onError" not in request


def test_weekly_digest_runs_only_after_successful_friday_etl():
    workflows = load_workflows()
    parent = workflows["etl-after-close"]
    child = workflows["weekly-digest-after-close"]
    gate = next(node for node in parent["nodes"] if node["name"] == "ETL thứ Sáu?")
    caller = next(node for node in parent["nodes"] if node["name"] == "Chạy bản tin cuối tuần")
    assert [target["node"] for target in parent["connections"]["Thành công?"]["main"][0]] == ["Xong"]
    assert gate["name"] in [target["node"] for target in parent["connections"]["Xong"]["main"][0]]
    assert parent["connections"][gate["name"]]["main"] == [
        [{"node": caller["name"], "type": "main", "index": 0}]
    ]
    assert gate["parameters"]["conditions"]["boolean"] == [
        {
            "value1": "={{ DateTime.fromISO($json.started_at).setZone('Asia/Ho_Chi_Minh').weekday === 5 }}",
            "value2": True,
        }
    ]
    assert caller["type"] == "n8n-nodes-base.executeWorkflow"
    assert caller["parameters"]["workflowId"] == child["id"]
    assert caller["parameters"]["options"]["waitForSubWorkflow"] is False
    assert caller["onError"] == "continueRegularOutput"

    trigger = next(node for node in child["nodes"] if node["name"] == "ETL thứ Sáu thành công")
    date_node = next(node for node in child["nodes"] if node["name"] == "Ghi ngày bản tin")
    assert trigger["type"] == "n8n-nodes-base.executeWorkflowTrigger"
    assert [target["node"] for target in child["connections"][trigger["name"]]["main"][0]] == [
        date_node["name"]
    ]
    assert date_node["parameters"]["assignments"]["assignments"] == [
        {
            "id": "digest-date",
            "name": "date",
            "value": "={{ DateTime.fromISO($json.started_at).setZone('Asia/Ho_Chi_Minh').toISODate() }}",
            "type": "string",
        }
    ]


def test_alert_dispatch_splits_only_session_alerts_with_recipients():
    wf = load_workflows()["alert-triggers-after-close"]
    nodes = {node["name"]: node for node in wf["nodes"]}
    split_triggers = nodes["Tách từng điều kiện"]["parameters"]
    assert split_triggers["fieldToSplitOut"] == "body.items"
    assert split_triggers["options"]["destinationFieldName"] == "trigger"

    dispatch = nodes["Tra người nhận cảnh báo"]
    assert dispatch["parameters"]["method"] == "POST"
    assert dispatch["parameters"]["url"].endswith("/api/internal/alerts/dispatch")
    assert dispatch["parameters"]["sendBody"] is True
    assert dispatch["parameters"]["options"]["response"]["response"]["neverError"] is False
    assert "onError" not in dispatch
    assert nodes["Cảnh báo theo phiên?"]["parameters"]["conditions"]["boolean"][0]["value1"] == (
        "={{ ['flow_reversal', 'negative_news'].includes($json.trigger.alert_type) }}"
    )
    assert nodes["Có người nhận?"]["parameters"]["conditions"]["boolean"][0]["value1"] == (
        "={{ $json.body.recipients.length > 0 }}"
    )
    assert wf["connections"]["Cảnh báo theo phiên?"]["main"] == [
        [{"node": dispatch["name"], "type": "main", "index": 0}]
    ]
    assert wf["connections"]["Có người nhận?"]["main"] == [
        [{"node": "Tách người nhận cảnh báo", "type": "main", "index": 0}]
    ]
    split_recipients = nodes["Tách người nhận cảnh báo"]["parameters"]
    assert split_recipients["fieldToSplitOut"] == "body.recipients"
    assert split_recipients["options"]["destinationFieldName"] == "recipient"


@pytest.mark.parametrize(
    ("port", "node_name", "subject_prefix", "body_text"),
    [
        (0, "Gửi email đảo chiều dòng tiền", "Cảnh báo đảo chiều dòng tiền", "tín hiệu đảo chiều dòng tiền"),
        (1, "Gửi email tin tiêu cực", "Cảnh báo tin tiêu cực", "không dự báo biến động giá"),
    ],
)
def test_session_alert_email_uses_linked_trigger_and_recipient(port, node_name, subject_prefix, body_text):
    wf = load_workflows()["alert-triggers-after-close"]
    nodes = {node["name"]: node for node in wf["nodes"]}
    condition = nodes["Đảo chiều dòng tiền?"]["parameters"]["conditions"]["boolean"][0]["value1"]
    assert condition == "={{ $('Tách từng điều kiện').item.json.trigger.alert_type === 'flow_reversal' }}"
    email = nodes[node_name]
    assert [target["node"] for target in wf["connections"]["Đảo chiều dòng tiền?"]["main"][port]] == [node_name]
    assert email["type"] == "n8n-nodes-base.emailSend"
    assert email["disabled"] is True
    params = email["parameters"]
    assert params["toEmail"] == "={{ $json.recipient.email }}"
    assert subject_prefix in params["subject"]
    assert body_text in params["text"]
    assert ".item.json.trigger.entity_code" in params["subject"]
    assert ".item.json.body.date" in params["text"]
    assert ".item.json.trigger.reason" in params["text"]
    assert "$env.APP_PUBLIC_URL" in params["text"]
    assert "không phải khuyến nghị đầu tư" in params["text"]


def test_workflow_da_sinh_khop_ma_nguon(tmp_path, monkeypatch):
    """Chạy trình sinh vào thư mục tạm rồi kiểm tra toàn bộ JSON đã lưu."""
    spec = importlib.util.spec_from_file_location(
        "build_workflows", ROOT / "src" / "n8n" / "build_workflows.py"
    )
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    output = tmp_path / "workflows"
    monkeypatch.setattr(mod, "OUT", output)
    mod.main()

    generated = {path.name: path for path in output.glob("*.json")}
    tracked = {path.name: path for path in WORKFLOWS.glob("*.json")}
    assert generated.keys() == tracked.keys()
    for name, path in generated.items():
        assert path.read_text(encoding="utf-8") == tracked[name].read_text(encoding="utf-8"), name


# ---------------- Bộ chạy ETL ----------------
@pytest.fixture()
def runner():
    sys.path.insert(0, str(ROOT / "src"))
    from etl_runner import app as runner_app

    return runner_app


def test_cong_viec_etl_chi_dung_cac_buoc_da_dinh_nghia(runner):
    for job, steps in runner.JOBS.items():
        assert steps and all(s in runner.STEPS for s in steps), job
    # tin cần 30-40 phút nên không được nằm trong chuỗi sau phiên 15h30
    assert "news" not in runner.JOBS["after_close"]
    assert runner.JOBS["after_close"] == ["daily", "dbt_run", "dbt_test", "quality"]


def test_bo_chay_etl_can_khoa_dich_vu_va_chi_chay_mot_lan(runner):
    import os

    client = TestClient(runner.app)
    key = {"X-Service-Key": os.environ["SERVICE_KEY"]}
    assert client.post("/jobs/rss").status_code == 401
    assert client.post("/jobs/rss", headers={"X-Service-Key": "sai"}).status_code == 401
    assert client.post("/jobs/khong-co", headers=key).status_code == 404
    assert client.post("/jobs/rss?trigger=la", headers=key).status_code == 422
    assert runner._lock.acquire(blocking=False)
    try:
        assert client.post("/jobs/rss", headers=key).status_code == 409
        assert client.get("/health").json()["busy"] is True
    finally:
        runner._lock.release()


# ---------------- CSV mẫu ----------------
@pytest.mark.parametrize(
    ("name", "columns"),
    [
        (
            "macro_monthly.csv",
            {"period_end", "indicator_code", "value", "unit", "source", "published_date"},
        ),
        (
            "individual_investors_weekly.csv",
            {"week_start_date", "buy_value_bn", "sell_value_bn", "source"},
        ),
        ("etf_flows_monthly.csv", {"month_start_date", "etf_name", "net_flow_bn", "source"}),
    ],
)
def test_csv_mau_dung_cot_va_doc_duoc_utf8(name, columns):
    rows = list(csv.DictReader(open(TEMPLATES / name, encoding="utf-8")))
    assert rows and columns <= set(rows[0])
    for row in rows:
        for col in columns:
            assert row[col].strip(), f"{name}: cột {col} trống"
