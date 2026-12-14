-- 커플과 초대 (계정 AC-8~18, 아키텍처 3장 ERD)

CREATE TABLE couple (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- 탈퇴 뒤에도 커플 데이터를 30일 보관하므로 사람에 대한 FK를 두지 않는다
    inviter_id   BIGINT       NOT NULL,
    invitee_id   BIGINT       NOT NULL,
    timezone     VARCHAR(64)  NOT NULL,
    started_on   DATE,
    status       VARCHAR(16)  NOT NULL CHECK (status IN ('ACTIVE', 'DISSOLVED')),
    dissolved_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ  NOT NULL
);

ALTER TABLE users ADD COLUMN couple_id BIGINT REFERENCES couple (id);
CREATE INDEX idx_users_couple_id ON users (couple_id);

CREATE TABLE invite (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inviter_id BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- 코드는 유효한 초대끼리만 겹치지 않으면 된다. 만들 때 서버가 확인한다
    code       VARCHAR(6)   NOT NULL CHECK (code ~ '^[0-9]{6}$'),
    link_token VARCHAR(64)  NOT NULL,
    timezone   VARCHAR(64)  NOT NULL,
    status     VARCHAR(16)  NOT NULL CHECK (status IN ('ACTIVE', 'USED', 'REVOKED')),
    expires_at TIMESTAMPTZ  NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL,
    CONSTRAINT uq_invite_link_token UNIQUE (link_token)
);

CREATE INDEX idx_invite_code_active ON invite (code) WHERE status = 'ACTIVE';
CREATE INDEX idx_invite_inviter_active ON invite (inviter_id) WHERE status = 'ACTIVE';
