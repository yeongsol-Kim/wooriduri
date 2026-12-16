-- 일정 (일정 명세, 아키텍처 3장 ERD, 설계 결정 3·6·7)

CREATE TABLE schedule (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind       VARCHAR(16)  NOT NULL CHECK (kind IN ('PERSONAL', 'COUPLE')),
    -- 만든 사람이 탈퇴하거나 방치 게스트로 지워지면 그 사람이 만든 일정(우리 일정 포함)도 지운다(계정 AC-27, AC-28)
    owner_id   BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- 우리 일정만 커플에 묶인다. 해제한 커플을 30일 뒤 지우면 우리 일정도 지운다(계정 AC-21)
    couple_id  BIGINT       REFERENCES couple (id) ON DELETE CASCADE,
    title      VARCHAR(30)  NOT NULL,
    all_day    BOOLEAN      NOT NULL,
    start_at   TIMESTAMPTZ,
    end_at     TIMESTAMPTZ,
    start_date DATE,
    end_date   DATE,
    location   VARCHAR(50),
    memo       VARCHAR(500),
    version    INT          NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ  NOT NULL,
    CONSTRAINT ck_schedule_kind_couple CHECK ((kind = 'COUPLE') = (couple_id IS NOT NULL)),
    -- 시간 일정은 시각만, 종일 일정은 날짜만 채운다(설계 결정 6)
    CONSTRAINT ck_schedule_time_shape CHECK (
        (all_day AND start_at IS NULL AND end_at IS NULL
            AND start_date IS NOT NULL AND end_date IS NOT NULL AND end_date >= start_date)
        OR (NOT all_day AND start_at IS NOT NULL AND start_date IS NULL AND end_date IS NULL
            AND (end_at IS NULL OR end_at > start_at)))
);

CREATE INDEX idx_schedule_owner ON schedule (owner_id) WHERE kind = 'PERSONAL';
CREATE INDEX idx_schedule_couple ON schedule (couple_id) WHERE kind = 'COUPLE';
