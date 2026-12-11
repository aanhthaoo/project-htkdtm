-- Migration 002: Bảng nhật ký cảnh báo (TV2) và nhật ký hỏi đáp chatbot (TV2)
-- Tác giả: TV2 – Phạm Hoàng Vũ

-- Bảng ngăn gửi cảnh báo trùng lặp trong cùng ngày nghiệp vụ / người dùng
CREATE TABLE IF NOT EXISTS app.alert_log (
    id              BIGSERIAL PRIMARY KEY,
    alert_type      TEXT        NOT NULL,       -- 'flow_reversal' | 'negative_news' | 'weekly_digest'
    entity_type     TEXT        NOT NULL,       -- 'STOCK' | 'SECTOR'
    entity_code     TEXT        NOT NULL,
    business_date   DATE        NOT NULL,       -- ngày nghiệp vụ (không gửi quá 1 lần/ngày/người/đối tượng)
    user_id         INT         NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_alert_log UNIQUE (alert_type, entity_type, entity_code, business_date, user_id)
);

-- Nhật ký hỏi đáp chatbot: câu hỏi, truy vấn được chọn, thời gian phản hồi
CREATE TABLE IF NOT EXISTS app.chat_log (
    id              BIGSERIAL PRIMARY KEY,
    user_id         INT         NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    question        TEXT        NOT NULL,
    query_name      TEXT,                       -- tên hàm truy vấn được chọn (NULL nếu từ chối)
    response_ms     INT,                        -- thời gian phản hồi tính bằng ms
    refused         BOOLEAN     NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Không lưu email hay nội dung câu trả lời để bảo vệ quyền riêng tư
