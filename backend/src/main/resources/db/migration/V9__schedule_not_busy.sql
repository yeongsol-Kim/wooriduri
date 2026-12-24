-- 일정 바쁘지 않음 (일정 AC-27~32). 기존 일정과 바쁘지 않음을 정하지 않은 일정은 바쁜 일정이다(AC-28).
-- 켜면 만날 시간 찾기에서 바쁜 시간으로 치지 않는다. 캘린더 색은 그대로다.
ALTER TABLE schedule
    ADD COLUMN not_busy BOOLEAN NOT NULL DEFAULT FALSE;
