const assert = require("node:assert/strict");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const workflow = require("../../src/n8n/workflows/alert-triggers-after-close.json");
const weeklyDigest = require("../../src/n8n/workflows/weekly-digest-after-close.json");

const nodes = new Map(workflow.nodes.map((node) => [node.name, node]));

function evaluate(expression, item, linked = {}) {
  const match = /^=\{\{([\s\S]*)\}\}$/.exec(expression);
  assert.ok(match, "Cần biểu thức n8n");
  const previousNode = (name) => {
    assert.ok(Object.hasOwn(linked, name), `Thiếu dữ liệu từ nút ${name}`);
    return { item: { json: linked[name] } };
  };
  return runInNewContext(match[1], { $json: item, $: previousNode }, { timeout: 1000 });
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
    assert.deepEqual(JSON.parse(evaluate(params.jsonBody, item)), {
      alert_type: alertType,
      entity_type: entityType,
      entity_code: entityCode,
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
    })), trigger);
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
