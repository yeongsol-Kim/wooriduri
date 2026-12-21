-- 일정 나만 보기 (일정 AC-21~26). 기존 일정과 공개 범위를 정하지 않은 일정은 같이 보기다(AC-22).
ALTER TABLE schedule
    ADD COLUMN visibility VARCHAR(16) NOT NULL DEFAULT 'SHARED' CHECK (visibility IN ('SHARED', 'PRIVATE'));

-- 나만 보기는 내 일정에만 쓴다(AC-26)
ALTER TABLE schedule
    ADD CONSTRAINT ck_schedule_private_personal CHECK (visibility = 'SHARED' OR kind = 'PERSONAL');
