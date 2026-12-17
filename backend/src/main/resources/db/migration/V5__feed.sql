-- 둘만의 피드(앱 이름: 추억) (피드 명세, 아키텍처 3장 ERD, 설계 결정 4·5·9, ADR-0003)

-- 게시물. 커플을 30일 뒤 지우면 함께 지운다(계정 AC-21). 올린 사람이 탈퇴하면 즉시 지운다(계정 AC-27)
CREATE TABLE post (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    couple_id  BIGINT       NOT NULL REFERENCES couple (id) ON DELETE CASCADE,
    author_id  BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      VARCHAR(30),
    -- 추억 날짜. 하루면 end_date가 null이다(설계 결정 9)
    start_date DATE         NOT NULL,
    end_date   DATE         CHECK (end_date > start_date),
    place      VARCHAR(50),
    content    VARCHAR(300),
    created_at TIMESTAMPTZ  NOT NULL
);

-- 피드 기본 순서(추억 날짜순)와 올린 순(피드 AC-11, 28)
CREATE INDEX idx_post_memory ON post (couple_id, start_date DESC, created_at DESC, id DESC);
CREATE INDEX idx_post_uploaded ON post (couple_id, created_at DESC, id DESC);

-- 사진. 업로드 URL을 발급할 때 만들고, 게시물에 붙기 전에는 post_id가 null이다(설계 결정 5)
CREATE TABLE photo (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    couple_id   BIGINT       NOT NULL REFERENCES couple (id) ON DELETE CASCADE,
    uploader_id BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    post_id     BIGINT       REFERENCES post (id) ON DELETE CASCADE,
    position    INT,
    caption     VARCHAR(100),
    object_key  VARCHAR(200) NOT NULL UNIQUE,
    size_bytes  INT,
    created_at  TIMESTAMPTZ  NOT NULL,
    CONSTRAINT ck_photo_attached CHECK ((post_id IS NULL) = (position IS NULL)),
    CONSTRAINT uq_photo_position UNIQUE (post_id, position)
);

-- 쓰이지 않은 사진 정리(피드 AC-10)와 커플 사진 수 세기(피드 AC-8, 9)
CREATE INDEX idx_photo_unattached ON photo (created_at) WHERE post_id IS NULL;
CREATE INDEX idx_photo_couple_attached ON photo (couple_id) WHERE post_id IS NOT NULL;

-- 리액션. 한 사람이 게시물마다 하나(피드 AC-19, 21). 남긴 사람이 탈퇴하면 즉시 지운다(계정 AC-27)
CREATE TABLE reaction (
    post_id BIGINT     NOT NULL REFERENCES post (id) ON DELETE CASCADE,
    user_id BIGINT     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    emoji   VARCHAR(8) NOT NULL,
    PRIMARY KEY (post_id, user_id)
);

-- 저장소에서 지울 사진 파일(사람 결정, 2026-12-18).
-- 사진 행은 게시물 삭제, 탈퇴, 커플 정리, 쓰이지 않은 사진 정리 등 여러 길로 지워진다(외래 키 CASCADE 포함).
-- 어느 길이든 트리거가 파일 주소를 여기에 적고, 10분마다 도는 작업이 저장소에서 지운 뒤 이 행을 지운다
CREATE TABLE photo_file_deletion (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    object_key VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE FUNCTION record_photo_file_deletion() RETURNS trigger AS $$
BEGIN
    INSERT INTO photo_file_deletion (object_key) VALUES (OLD.object_key);
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_photo_file_deletion
    AFTER DELETE ON photo
    FOR EACH ROW EXECUTE FUNCTION record_photo_file_deletion();
