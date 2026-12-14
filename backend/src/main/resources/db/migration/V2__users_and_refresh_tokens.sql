-- 게스트 계정과 리프레시 토큰 (계정 AC-1~7, 아키텍처 3장)
-- couple_id는 커플 테이블을 만들 때 새 마이그레이션으로 추가한다.

CREATE TABLE users (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nickname       VARCHAR(10)  NOT NULL,
    tag            VARCHAR(4)   NOT NULL CHECK (tag ~ '^[0-9]{4}$'),
    last_active_at TIMESTAMPTZ  NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL,
    CONSTRAINT uq_users_nickname_tag UNIQUE (nickname, tag)
);

CREATE TABLE refresh_token (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(64)  NOT NULL,
    expires_at TIMESTAMPTZ  NOT NULL,
    used_at    TIMESTAMPTZ,
    CONSTRAINT uq_refresh_token_hash UNIQUE (token_hash)
);

CREATE INDEX idx_refresh_token_user_id ON refresh_token (user_id);
