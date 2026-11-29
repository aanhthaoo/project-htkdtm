const assert = require("node:assert/strict");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const workflow = require("../../src/n8n/workflows/alert-triggers-after-close.json");

const nodes = new Map(workflow.nodes.map((node) => [node.name, node]));

function evaluate(expression, item) {
  const match = /^=\{\{([\s\S]*)\}\}$/.exec(expression);
  assert.ok(match, "Cần biểu thức n8n");
  return runInNewContext(match[1], { $json: item }, { timeout: 1000 });
}

function branchTargets(name, item) {
  const [condition] = nodes.get(name).parameters.conditions.boolean;
  const port = evaluate(condition.value1, item) === condition.value2 ? 0 : 1;
  return (workflow.connections[name].main[port] ?? []).map(({ node }) => node);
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
