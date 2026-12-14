const assert = require("node:assert/strict");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const workflow = require("../../src/n8n/workflows/alert-triggers-after-close.json");
const weeklyDigest = require("../../src/n8n/workflows/weekly-digest-after-close.json");
const etlFailure = require("../../src/n8n/workflows/etl-failure-notification.json");

const nodes = new Map(workflow.nodes.map((node) => [node.name, node]));

function evaluate(expression, item, linked = {}, env = {}) {
  const match = /^=\{\{([\s\S]*)\}\}$/.exec(expression);
  assert.ok(match, "Cần biểu thức n8n");
  const previousNode = (name) => {
    assert.ok(Object.hasOwn(linked, name), `Thiếu dữ liệu từ nút ${name}`);
    const item = { json: linked[name] };
    return { item, first: () => item };
  };
  return runInNewContext(match[1], { $json: item, $: previousNode, $env: env }, { timeout: 1000 });
}

function branchTargets(name, item, source = workflow) {
  const node = source.nodes.find((entry) => entry.name === name);
  const [condition] = node.parameters.conditions.boolean;
  const port = evaluate(condition.value1, item) === condition.value2 ? 0 : 1;
  return (source.connections[name].main[port] ?? []).map(({ node }) => node);
}

for (const [alertType, entityType, entityCode] of [
  ["flow_reversal", "SECTOR", "0500"],
  ["negative_news", "STOCK", "FPT"],
]) {
  test(`gửi đúng payload dispatch cho ${alertType}`, () => {
    const item = {
      trigger: {
        alert_type: alertType,
        entity_type: entityType,
        entity_code: entityCode,
        reason: "Tín hiệu thử",
        facts: { observation_count: 5 },
      },
    };
    const targets = branchTargets("Cảnh báo theo phiên?", item);
    assert.deepEqual(targets, ["Tra người nhận cảnh báo"]);
    const params = nodes.get(targets[0]).parameters;
    assert.equal(params.method, "POST");
    assert.match(params.url, /\/api\/internal\/alerts\/dispatch$/);
    // business_date lấy từ ngày của bước lấy điều kiện, không phải ngày gọi (chống gửi trùng đúng ngày tín hiệu)
    assert.deepEqual(JSON.parse(evaluate(params.jsonBody, item, {
      "Lấy điều kiện cảnh báo": { body: { date: "2026-11-27" } },
    })), {
      alert_type: alertType,
      entity_type: entityType,
      entity_code: entityCode,
      business_date: "2026-11-27",
    });
  });
}

test("bỏ qua bản tin tuần ở luồng cảnh báo theo phiên", () => {
  assert.deepEqual(branchTargets("Cảnh báo theo phiên?", {
    trigger: { alert_type: "weekly_digest", entity_type: "SECTOR", entity_code: "0500" },
  }), []);
});

test("dừng khi dispatch lọc hết người nhận đã được báo", () => {
  const response = {
    statusCode: 200,
    body: { alert_type: "flow_reversal", entity_type: "SECTOR", entity_code: "0500", recipients: [], count: 0 },
  };
  assert.deepEqual(branchTargets("Có người nhận?", response), []);
});

test("chuyển danh sách người nhận hợp lệ sang nút tách người nhận", () => {
  const response = {
    statusCode: 200,
    body: {
      alert_type: "negative_news",
      entity_type: "STOCK",
      entity_code: "FPT",
      recipients: [{ user_id: 1, email: "test@example.com", full_name: "Người nhận thử" }],
      count: 1,
    },
  };
  assert.deepEqual(branchTargets("Có người nhận?", response), ["Tách người nhận cảnh báo"]);
});

test("truy vấn điều kiện theo ngày bản tin và chỉ lấy nội dung bản tin tuần", () => {
  const request = weeklyDigest.nodes.find(({ name }) => name === "Lấy điều kiện bản tin");
  const [date] = request.parameters.queryParameters.parameters;
  assert.equal(date.name, "date");
  assert.equal(evaluate(date.value, { date: "2026-11-27" }), "2026-11-27");

  assert.deepEqual(branchTargets("Bản tin tuần?", {
    trigger: { alert_type: "weekly_digest" },
  }, weeklyDigest), ["Lấy nội dung bản tin"]);
  assert.deepEqual(branchTargets("Bản tin tuần?", {
    trigger: { alert_type: "negative_news" },
  }, weeklyDigest), []);
});

test("lấy nội dung và tra người nhận của cùng mã ngành hoặc mã cổ phiếu", () => {
  const content = weeklyDigest.nodes.find(({ name }) => name === "Lấy nội dung bản tin");
  const dispatch = weeklyDigest.nodes.find(({ name }) => name === "Tra người nhận bản tin");
  assert.equal(content.parameters.method, "GET");
  assert.match(content.parameters.url, /\/api\/internal\/digest$/);
  assert.deepEqual(weeklyDigest.connections[content.name].main[0].map(({ node }) => node), [dispatch.name]);
  assert.equal(dispatch.parameters.method, "POST");
  assert.match(dispatch.parameters.url, /\/api\/internal\/alerts\/dispatch$/);

  const query = content.parameters.queryParameters.parameters;
  for (const [entity_type, entity_code] of [["SECTOR", "0500"], ["STOCK", "FPT"]]) {
    const trigger = { alert_type: "weekly_digest", entity_type, entity_code };
    assert.deepEqual(Object.fromEntries(query.map(({ name, value }) => [
      name, evaluate(value, { trigger }),
    ])), { entity_type, entity_code });
    const fakeDigest = { statusCode: 200, body: { summary: "Nội dung thử" } };
    assert.deepEqual(JSON.parse(evaluate(dispatch.parameters.jsonBody, fakeDigest, {
      "Tách từng đối tượng bản tin": { trigger },
      "Lấy điều kiện bản tin": { body: { date: "2026-11-27" } },
    })), { ...trigger, business_date: "2026-11-27" });
  }
});

test("chỉ tách người nhận bản tin nếu backend trả ít nhất một người", () => {
  assert.deepEqual(branchTargets("Có người nhận bản tin?", {
    body: { recipients: [] },
  }, weeklyDigest), []);
  assert.deepEqual(branchTargets("Có người nhận bản tin?", {
    body: { recipients: [{ user_id: 1, email: "test@example.com" }] },
  }, weeklyDigest), ["Tách người nhận bản tin"]);
});

test("soạn bản tin theo từng người nhận và chỉ hiển thị dữ liệu đã chọn", () => {
  const compose = weeklyDigest.nodes.find(({ name }) => name === "Soạn email bản tin");
  assert.equal(compose.parameters.mode, "runOnceForAllItems");
  const inputs = [
    { json: { recipient: { email: "sector@example.com" } } },
    { json: { recipient: { email: "stock@example.com" } } },
  ];
  const linked = {
    "Lấy nội dung bản tin": [
      { body: {
        top_sectors: ["Dầu khí"],
        forecast: ["Dòng tiền dự kiến tăng"],
        forecast_baseline: "Giữ nguyên chiều dòng tiền tuần trước",
        recommendations: ["Tăng tỷ trọng ngành 0500"],
        recommendations_baseline: "Mua đều",
        highlights: [{
          title: "Giá dầu thay đổi", source: "Nguồn thử", url: "https://example.com/news",
          body: "Toàn văn bài báo",
        }],
      } },
      { body: { forecast: ["Dự báo thiếu mô hình cơ sở"], highlights: [] } },
    ],
    "Tách từng đối tượng bản tin": [
      { trigger: { entity_code: "0500" } },
      { trigger: { entity_code: "FPT" } },
    ],
    "Ghi ngày bản tin": [{ date: "2026-11-27" }, { date: "2026-11-27" }],
  };
  const output = runInNewContext(`(() => { ${compose.parameters.jsCode} })()`, {
    $input: { all: () => inputs },
    $: (name) => ({ itemMatching: (index) => ({ json: linked[name][index] }) }),
  }, { timeout: 1000 });

  assert.equal(output.length, 2);
  assert.equal(output[0].pairedItem.item, 0);
  assert.equal(output[0].json.to, "sector@example.com");
  assert.equal(output[0].json.subject, "Bản tin cuối tuần – 0500 – 2026-11-27");
  assert.match(output[0].json.message, /Ngành nổi bật\n- Dầu khí/);
  assert.match(output[0].json.message, /Dự báo tuần tới\n- Dòng tiền dự kiến tăng\nMô hình cơ sở: Giữ nguyên chiều dòng tiền tuần trước/);
  assert.match(output[0].json.message, /Khuyến nghị nổi bật\n- Tăng tỷ trọng ngành 0500\nMô hình cơ sở: Mua đều/);
  assert.match(output[0].json.message, /Giá dầu thay đổi · Nguồn thử · https:\/\/example\.com\/news/);
  assert.doesNotMatch(output[0].json.message, /Toàn văn bài báo/);
  assert.equal(output[1].pairedItem.item, 1);
  assert.equal(output[1].json.to, "stock@example.com");
  assert.equal(output[1].json.subject, "Bản tin cuối tuần – FPT – 2026-11-27");
  assert.match(output[1].json.message, /Chưa có dữ liệu đối chiếu với mô hình cơ sở/);
  assert.doesNotMatch(output[1].json.message, /Dự báo thiếu mô hình cơ sở|Giá dầu/);
});

test("giữ SMTP bản tin tắt mặc định và thêm liên kết website cùng lưu ý đầu tư", () => {
  const email = weeklyDigest.nodes.find(({ name }) => name === "Gửi email bản tin");
  assert.equal(email.type, "n8n-nodes-base.emailSend");
  assert.equal(email.disabled, true);
  assert.equal(weeklyDigest.connections["Soạn email bản tin"].main[0][0].node, email.name);
  assert.equal(evaluate(email.parameters.toEmail, { to: "test@example.com" }), "test@example.com");
  const message = evaluate(email.parameters.text, { message: "Nội dung thử" }, {}, {
    APP_PUBLIC_URL: "https://example.com",
  });
  assert.match(message, /^Nội dung thử\n\nXem thêm: https:\/\/example\.com\n/);
  assert.match(message, /không phải khuyến nghị đầu tư\.$/);
});

test("soạn email lỗi ETL với mã tra cứu và không đưa nhật ký thô vào email", () => {
  const email = etlFailure.nodes.find(({ type }) => type === "n8n-nodes-base.emailSend");
  assert.equal(etlFailure.active, false);
  assert.equal(email.disabled, true);
  assert.equal(email.credentials, undefined);
  assert.equal(etlFailure.connections["Nhận thông tin lỗi ETL"].main[0][0].node, email.name);

  const env = { ETL_ALERT_EMAIL_TO: "admin@example.com", APP_PUBLIC_URL: "https://example.com/" };
  const failedRun = {
    job: "after_close", stage: "run", run_id: 17, event_id: 21, log_tail: "Chi tiết lỗi nội bộ",
  };
  assert.equal(evaluate(email.parameters.toEmail, failedRun, {}, env), "admin@example.com");
  assert.equal(evaluate(email.parameters.subject, failedRun, {}, env), "[ETL] Job thất bại: after_close");
  const message = evaluate(email.parameters.text, failedRun, {}, env);
  assert.match(message, /Giai đoạn: Thực thi job/);
  assert.match(message, /Mã lần chạy: 17\nMã nhật ký lỗi: 21/);
  assert.match(message, /https:\/\/example\.com\/admin/);
  assert.doesNotMatch(message, /Chi tiết lỗi nội bộ/);
});

test("soạn email lỗi khởi động ETL khi chưa có mã lần chạy", () => {
  const email = etlFailure.nodes.find(({ type }) => type === "n8n-nodes-base.emailSend");
  const message = evaluate(email.parameters.text, { job: "rss", stage: "start", event_id: 35 }, {}, {
    APP_PUBLIC_URL: "https://example.com",
  });
  assert.match(message, /Job: rss\nGiai đoạn: Khởi động job/);
  assert.match(message, /Mã lần chạy: Chưa có\nMã nhật ký lỗi: 35/);
});

test("chuyển đúng mã lần chạy và mã nhật ký vào workflow báo lỗi ETL", () => {
  const afterClose = require("../../src/n8n/workflows/etl-after-close.json");
  const payload = afterClose.nodes.find(({ name }) => name === "Chuẩn bị báo lỗi thực thi");
  const fields = payload.parameters.assignments.assignments;
  const linked = { "Lưu mã lần chạy": { run_id: 17 } };
  const logged = { statusCode: 201, body: { run_id: 21, log_tail: "Nhật ký nội bộ" } };
  const forwarded = Object.fromEntries(fields.map(({ name, value }) => [
    name, value.startsWith("={{") ? evaluate(value, logged, linked) : value,
  ]));
  assert.deepEqual(forwarded, { job: "after_close", stage: "run", run_id: 17, event_id: 21 });
  const event = fields.find(({ name }) => name === "event_id");
  assert.equal(evaluate(event.value, { error: { message: "Không kết nối được" } }), null);
});

test("giữ tên job webhook trên một dòng và để trống mã lần chạy chưa có", () => {
  const rerun = require("../../src/n8n/workflows/etl-rerun-webhook.json");
  const payload = rerun.nodes.find(({ name }) => name === "Chuẩn bị báo lỗi khởi động");
  const fields = payload.parameters.assignments.assignments;
  const linked = { "Webhook chạy lại ETL": { body: { job: "  rss\r\nthử  " } } };
  const job = fields.find(({ name }) => name === "job");
  const run = fields.find(({ name }) => name === "run_id");
  assert.equal(evaluate(job.value, {}, linked), "rss thử");
  assert.equal(evaluate(run.value, {}, linked), null);
});

test("email cảnh báo hiện tên ngành kèm mã, thiếu tên thì chỉ hiện mã", () => {
  for (const [name, prefix] of [
    ["Gửi email đảo chiều dòng tiền", "Cảnh báo đảo chiều dòng tiền: "],
    ["Gửi email tin tiêu cực", "Cảnh báo tin tiêu cực: "],
  ]) {
    const { subject, text } = nodes.get(name).parameters;
    const linked = (trigger) => ({
      "Tách từng điều kiện": { trigger },
      "Lấy điều kiện cảnh báo": { body: { date: "2026-12-11" } },
    });
    const named = linked({ entity_code: "1700", entity_name: "Tài nguyên cơ bản", reason: "x" });
    assert.equal(evaluate(subject, {}, named), `${prefix}Tài nguyên cơ bản (1700)`);
    assert.match(evaluate(text, {}, named, { APP_PUBLIC_URL: "http://x" }), /cho Tài nguyên cơ bản \(1700\)/);
    assert.equal(evaluate(subject, {}, linked({ entity_code: "1700", reason: "x" })), `${prefix}1700`);
  }
});
