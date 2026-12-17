package com.wooriduri.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture.Guest;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

/**
 * 사진을 올리고 게시물을 만드는 테스트 도우미(피드 명세 "사진 올리기 흐름"). 앱과 같은 순서로 부른다.
 *
 * <p>저장소는 업로드 URL의 만료를 실제 시계로 검사하므로, 사진을 올리는 테스트는 서버 시계를 실제 현재 시각에 둔다
 * (사람 결정, 2026-12-18).
 */
public class FeedFixture {

    private final ApiClient api;
    private final JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();

    public FeedFixture(ApiClient api, JdbcTemplate jdbc) {
        this.api = api;
        this.jdbc = jdbc;
    }

    /** API로만 사진과 게시물을 만든다. DB를 보는 도우미(coupleId 등)는 쓸 수 없다. */
    public FeedFixture(ApiClient api) {
        this(api, null);
    }

    public Response uploadUrls(Guest who, int count) {
        return api.post("/photos/upload-urls", Map.of("count", count), who.token());
    }

    /** 업로드 URL을 받아 bytes를 올리고 사진 id를 돌려준다. */
    public List<Long> upload(Guest who, int count, int bytes) {
        Response urls = uploadUrls(who, count);
        assertThat(urls.status()).as("업로드 URL 받기").isEqualTo(201);
        List<Long> ids = new ArrayList<>();
        for (JsonNode item : urls.node("items")) {
            assertThat(put(item.get("uploadUrl").asString(), new byte[bytes])).as("저장소에 올리기").isEqualTo(200);
            ids.add(item.get("photoId").asLong());
        }
        return ids;
    }

    public List<Long> upload(Guest who, int count) {
        return upload(who, count, 1024);
    }

    /** 20장이 넘어도 업로드 URL을 나눠 받아 올린다. */
    public List<Long> uploadMany(Guest who, int count) {
        List<Long> ids = new ArrayList<>();
        for (int left = count; left > 0; left -= 20) {
            ids.addAll(upload(who, Math.min(20, left)));
        }
        return ids;
    }

    /** 사진 한 장, 추억 날짜 하나로 게시물을 만들고 id를 돌려준다. */
    public long createOn(Guest who, long photoId, String startDate) {
        Map<String, Object> body = post(List.of(photoId));
        body.put("startDate", startDate);
        Response created = create(who, body);
        assertThat(created.status()).as("게시물 올리기").isEqualTo(201);
        return created.node("id").asLong();
    }

    public static List<Long> ids(Response page) {
        List<Long> ids = new ArrayList<>();
        for (JsonNode item : page.node("items")) {
            ids.add(item.get("id").asLong());
        }
        return ids;
    }

    /** 업로드 URL만 받고 올리지 않는다(피드 AC-4). */
    public List<Long> issueOnly(Guest who, int count) {
        Response urls = uploadUrls(who, count);
        assertThat(urls.status()).as("업로드 URL 받기").isEqualTo(201);
        List<Long> ids = new ArrayList<>();
        for (JsonNode item : urls.node("items")) {
            ids.add(item.get("photoId").asLong());
        }
        return ids;
    }

    public int put(String url, byte[] body) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .header("Content-Type", "image/jpeg")
                    .PUT(HttpRequest.BodyPublishers.ofByteArray(body))
                    .build();
            return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (Exception e) {
            throw new IllegalStateException("저장소에 올리기 실패", e);
        }
    }

    public int get(String url) {
        try {
            return http.send(HttpRequest.newBuilder(URI.create(url)).GET().build(),
                    HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (Exception e) {
            throw new IllegalStateException("저장소에서 받기 실패", e);
        }
    }

    /** 게시물 올리기 요청 본문. 사진은 설명 없이 붙인다. */
    public static Map<String, Object> post(List<Long> photoIds) {
        Map<String, Object> body = new HashMap<>();
        body.put("photos", photoIds.stream().map(id -> Map.<String, Object>of("photoId", id)).toList());
        return body;
    }

    public Response create(Guest who, Map<String, Object> body) {
        return api.post("/posts", body, who.token());
    }

    /** 사진을 올리고 게시물을 만든 뒤 게시물 id를 돌려준다. */
    public long createPost(Guest who, int photos) {
        Response created = create(who, post(upload(who, photos)));
        assertThat(created.status()).as("게시물 올리기").isEqualTo(201);
        return created.node("id").asLong();
    }

    public long coupleId(Guest who) {
        return jdbc.queryForObject("SELECT couple_id FROM users WHERE id = ?", Long.class, who.id());
    }

    /**
     * 커플에 이미 게시물에 붙은 사진을 count장 만든다(피드 AC-8, 9). 1,000장 가까이 올리는 대신 DB에 바로 넣는다.
     * 저장소에는 파일이 없다.
     */
    public void attachedPhotosInDb(Guest author, int count) {
        long coupleId = coupleId(author);
        Long postId = jdbc.queryForObject("""
                INSERT INTO post (couple_id, author_id, start_date, created_at)
                VALUES (?, ?, DATE '2026-01-01', TIMESTAMPTZ '2026-01-01 00:00:00+00') RETURNING id
                """, Long.class, coupleId, author.id());
        jdbc.update("""
                INSERT INTO photo (couple_id, uploader_id, post_id, position, object_key, size_bytes, created_at)
                SELECT ?, ?, ?, n, 'couples/' || ? || '/in-db-' || ? || '-' || n || '.jpg', 1024,
                       TIMESTAMPTZ '2026-01-01 00:00:00+00'
                FROM generate_series(0, ? - 1) AS n
                """, coupleId, author.id(), postId, coupleId, postId, count);
    }

    public int attachedPhotoCount(Guest who) {
        return jdbc.queryForObject("SELECT count(*) FROM photo WHERE couple_id = ? AND post_id IS NOT NULL",
                Integer.class, coupleId(who));
    }

    public int postCount(Guest who) {
        return jdbc.queryForObject("SELECT count(*) FROM post WHERE couple_id = ?", Integer.class, coupleId(who));
    }
}
