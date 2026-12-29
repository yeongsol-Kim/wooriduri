-- 추억 신고(피드 AC-31~35). 한 사람이 게시물마다 하나.
-- 게시물이 지워지거나(AC-35) 신고한 사람이 탈퇴하면(계정 AC-27) 함께 지운다
CREATE TABLE post_report (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    post_id     BIGINT      NOT NULL REFERENCES post (id) ON DELETE CASCADE,
    reporter_id BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    reason      VARCHAR(16) NOT NULL CHECK (reason IN ('INAPPROPRIATE', 'VIOLENT', 'OTHER')),
    created_at  TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_post_report UNIQUE (post_id, reporter_id)
);

CREATE INDEX idx_post_report_reporter ON post_report (reporter_id);
