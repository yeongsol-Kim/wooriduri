-- 할 일 (할 일 명세, 아키텍처 3장 ERD, 설계 결정 3)

CREATE TABLE todo (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind       VARCHAR(16)  NOT NULL CHECK (kind IN ('PERSONAL', 'COUPLE')),
    -- 만든 사람이 탈퇴하거나 방치 게스트로 지워지면 그 사람이 만든 할 일(우리 할 일 포함)도 지운다(계정 AC-27, AC-28)
    owner_id   BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- 우리 할 일만 커플에 묶인다. 해제한 커플을 30일 뒤 지우면 우리 할 일도 지운다(계정 AC-21)
    couple_id  BIGINT       REFERENCES couple (id) ON DELETE CASCADE,
    title      VARCHAR(50)  NOT NULL,
    due_date   DATE,
    -- null이면 미완료
    done_at    TIMESTAMPTZ,
    -- 완료한 사람(할 일 AC-6). 그 사람이 탈퇴하면 비운다. 그때 커플은 이미 해제되어 아무도 이 할 일을 보지 못한다
    done_by_id BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL,
    CONSTRAINT ck_todo_kind_couple CHECK ((kind = 'COUPLE') = (couple_id IS NOT NULL)),
    CONSTRAINT ck_todo_done_by CHECK (done_at IS NOT NULL OR done_by_id IS NULL)
);

CREATE INDEX idx_todo_owner ON todo (owner_id) WHERE kind = 'PERSONAL';
CREATE INDEX idx_todo_couple ON todo (couple_id) WHERE kind = 'COUPLE';
