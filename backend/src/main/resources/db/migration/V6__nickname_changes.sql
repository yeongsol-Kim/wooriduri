-- 닉네임 변경 기록 (계정 AC-7-1, 7-2). 최근 7일에 3번까지 바꿀 수 있다.
-- 계정을 지우면 기록도 함께 지운다.

CREATE TABLE nickname_change (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    changed_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_nickname_change_user_changed_at ON nickname_change (user_id, changed_at);
