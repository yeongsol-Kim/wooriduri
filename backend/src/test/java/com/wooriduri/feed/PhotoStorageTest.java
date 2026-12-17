package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.SeaweedFsContainer;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * 사진 저장소 연결(ADR-0003)을 실제 S3 호환 저장소로 확인한다.
 *
 * <p>업로드 URL의 만료는 저장소가 자기 실제 시계로 검사한다. 그래서 이 테스트는 서명 시각을 실제 현재 시각 기준으로 정한다
 * (사람 결정, 2026-12-18. CLAUDE.md 7장의 예외). 결과는 실행 시각과 상관없이 같다.
 */
@Testcontainers
class PhotoStorageTest {

    @Container
    static final SeaweedFsContainer seaweed = new SeaweedFsContainer();

    private final HttpClient http = HttpClient.newHttpClient();

    @BeforeAll
    static void createBucket() {
        seaweed.createBucket();
    }

    private static PhotoStorage storageSignedAt(Instant signingTime) {
        StorageProperties properties = new StorageProperties(seaweed.endpoint(), SeaweedFsContainer.REGION,
                SeaweedFsContainer.BUCKET, SeaweedFsContainer.ACCESS_KEY, SeaweedFsContainer.SECRET_KEY);
        return new PhotoStorage(properties, Clock.fixed(signingTime, ZoneOffset.UTC));
    }

    private int put(String url, byte[] body) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .header("Content-Type", PhotoStorage.CONTENT_TYPE)
                .PUT(HttpRequest.BodyPublishers.ofByteArray(body))
                .build();
        return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    private HttpResponse<byte[]> get(String url) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create(url)).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    @Test
    @DisplayName("[feed AC-7] 업로드 URL은 받은 지 10분 안이면 올라가고, 10분이 지나면 저장소가 거부한다")
    void uploadUrlExpiresAfterTenMinutes() throws Exception {
        Instant now = Instant.now();
        PhotoStorage fresh = storageSignedAt(now);
        PhotoStorage stale = storageSignedAt(now.minus(Duration.ofMinutes(11)));

        assertThat(put(fresh.uploadUrl("couples/1/fresh.jpg", Duration.ofMinutes(10)).url(), new byte[] {1, 2, 3}))
                .isEqualTo(200);
        assertThat(put(stale.uploadUrl("couples/1/stale.jpg", Duration.ofMinutes(10)).url(), new byte[] {1, 2, 3}))
                .isEqualTo(403);
        assertThat(fresh.size("couples/1/stale.jpg")).isEmpty();
    }

    @Test
    @DisplayName("[feed AC-7] 업로드 URL의 만료 시각은 발급 시각에서 10분 뒤다")
    void uploadUrlReportsExpiry() {
        Instant now = Instant.parse("2026-12-17T14:30:00Z");

        PhotoStorage.SignedUrl url = storageSignedAt(now).uploadUrl("couples/1/a.jpg", Duration.ofMinutes(10));

        assertThat(url.expiresAt()).isEqualTo(Instant.parse("2026-12-17T14:40:00Z"));
    }

    @Test
    @DisplayName("[feed AC-14] 저장소 주소를 서명 없이 열면 열리지 않고, 보기 URL로는 열린다")
    void objectIsPrivate() throws Exception {
        PhotoStorage storage = storageSignedAt(Instant.now());
        String key = "couples/2/private.jpg";
        assertThat(put(storage.uploadUrl(key, Duration.ofMinutes(10)).url(), new byte[] {9, 9})).isEqualTo(200);

        HttpResponse<byte[]> direct = get(seaweed.endpoint() + "/" + SeaweedFsContainer.BUCKET + "/" + key);
        HttpResponse<byte[]> viewed = get(storage.viewUrl(key, Duration.ofHours(1)).url());

        assertThat(direct.statusCode()).isEqualTo(403);
        assertThat(viewed.statusCode()).isEqualTo(200);
        assertThat(viewed.body()).containsExactly(9, 9);
    }

    @Test
    @DisplayName("[feed AC-13] 보기 URL은 1시간이 지나면 열리지 않는다")
    void viewUrlExpiresAfterOneHour() throws Exception {
        Instant now = Instant.now();
        String key = "couples/3/view.jpg";
        assertThat(put(storageSignedAt(now).uploadUrl(key, Duration.ofMinutes(10)).url(), new byte[] {7})).isEqualTo(200);

        String stale = storageSignedAt(now.minus(Duration.ofMinutes(61))).viewUrl(key, Duration.ofHours(1)).url();

        assertThat(get(stale).statusCode()).isEqualTo(403);
    }

    @Test
    @DisplayName("[feed AC-4] [feed AC-5] 올라온 사진의 크기를 알 수 있고, 올라오지 않은 사진은 없다고 나온다")
    void sizeOfUploadedPhoto() throws Exception {
        PhotoStorage storage = storageSignedAt(Instant.now());
        String key = "couples/4/size.jpg";
        assertThat(put(storage.uploadUrl(key, Duration.ofMinutes(10)).url(), new byte[3 * 1024 * 1024])).isEqualTo(200);

        assertThat(storage.size(key)).contains(3L * 1024 * 1024);
        assertThat(storage.size("couples/4/missing.jpg")).isEmpty();
    }

    @Test
    @DisplayName("[feed AC-16] 사진 파일을 지우면 저장소에서 사라지고, 없는 파일을 지워도 에러가 나지 않는다")
    void deletePhotos() throws Exception {
        PhotoStorage storage = storageSignedAt(Instant.now());
        String key = "couples/5/delete.jpg";
        assertThat(put(storage.uploadUrl(key, Duration.ofMinutes(10)).url(), new byte[] {1})).isEqualTo(200);

        storage.delete(List.of(key, "couples/5/never-uploaded.jpg"));

        assertThat(storage.size(key)).isEmpty();
    }
}
