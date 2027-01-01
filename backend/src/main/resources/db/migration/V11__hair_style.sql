-- 내 캐릭터의 머리 모양 (계정 AC-33~36). 고른 적이 없으면 짧은 머리다(AC-33).
ALTER TABLE users
    ADD COLUMN hair_style VARCHAR(10) NOT NULL DEFAULT 'SHORT'
        CHECK (hair_style IN ('SHORT', 'PART', 'CURLY', 'BOB', 'LONG', 'PONY'));
