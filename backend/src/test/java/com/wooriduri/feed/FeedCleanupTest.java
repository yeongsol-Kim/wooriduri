package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.FeedFixture;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.SeaweedFsContainer;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;

/**
 * 쓰이지 않은 사진 정리(피드 AC-10)와 사진 파일 지우기. 사진 행이 어느 길로 지워지든 파일은 지울 목록에 오르고,
 * 10분마다 도는 작업이 저장소에서 지운다(사람 결정, 2026-12-18).
 */
class FeedCleanupTest extends IntegrationTest {

    @Autowired
    private UnattachedPhotoCleanup unattachedPhotoCleanup;

    @Autowired
    private PhotoFileCleanup photoFileCleanup;

    @Autowired
    private SeaweedFsContainer seaweedFs;

    private CoupleFixture couples;
    private FeedFixture feed;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUp() {
        clock.setNow(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        couples = new CoupleFixture(api, jdbc);
        feed = new FeedFixture(api, jdbc);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    private String key(long photoId) {
        return jdbc.queryForObject("SELECT object_key FROM photo WHERE id = ?", String.class, photoId);
    }

    private boolean rowExists(long photoId) {
        return jdbc.queryForObject("SELECT count(*) FROM photo WHERE id = ?", Integer.class, photoId) == 1;
    }

    private boolean fileExists(String key) {
        try (S3Client client = seaweedFs.client()) {
            client.headObject(request -> request.bucket(SeaweedFsContainer.BUCKET).key(key));
            return true;
        } catch (NoSuchKeyException e) {
            return false;
        }
    }

    /** 이 커플의 사진 파일 중 지울 목록에 있는 수. 파일 주소는 couples/{커플 id}/로 시작한다. */
    private int queued() {
        return jdbc.queryForObject("SELECT count(*) FROM photo_file_deletion WHERE object_key LIKE ?", Integer.class,
                "couples/" + feed.coupleId(minji) + "/%");
    }

    @Test
    @DisplayName("[feed AC-10] 올린 지 24시간이 넘은 쓰이지 않은 사진은 정리 작업이 저장소에서 지우고 사진 수에 들어가지 않는다")
    void unattachedPhotoCleanup() {
        List<Long> old = feed.upload(minji, 2);
        long attached = feed.createPost(minji, 1);
        String oldKey = key(old.get(0));
        clock.advance(Duration.ofHours(23));
        List<Long> fresh = feed.issueOnly(couples.refresh(junho), 1);
        clock.advance(Duration.ofHours(1).plusSeconds(1));

        unattachedPhotoCleanup.run();
        photoFileCleanup.run();

        assertThat(rowExists(old.get(0))).as("24시간 지난 사진").isFalse();
        assertThat(rowExists(old.get(1))).as("24시간 지난 사진").isFalse();
        assertThat(fileExists(oldKey)).as("저장소의 파일").isFalse();
        assertThat(rowExists(fresh.get(0))).as("1시간 된 사진").isTrue();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM photo WHERE post_id = ?", Integer.class, attached))
                .as("게시물에 붙은 사진").isEqualTo(1);
        assertThat(feed.attachedPhotoCount(minji)).isEqualTo(1);
        assertThat(queued()).as("지운 뒤 목록은 빈다").isZero();
    }

    @Test
    @DisplayName("[feed AC-10] 24시간이 안 된 사진은 정리 작업이 지우지 않는다")
    void freshPhotoKept() {
        List<Long> photos = feed.upload(minji, 1);
        clock.advance(Duration.ofHours(24).minusSeconds(1));

        unattachedPhotoCleanup.run();

        assertThat(rowExists(photos.get(0))).isTrue();
    }

    @Test
    @DisplayName("[feed AC-16] 게시물을 지우면 정리 작업이 사진 파일을 저장소에서 지운다")
    void deletedPostFilesRemoved() {
        long id = feed.createPost(minji, 2);
        List<String> keys = jdbc.queryForList("SELECT object_key FROM photo WHERE post_id = ?", String.class, id);
        assertThat(keys).allMatch(this::fileExists);

        api.delete("/posts/" + id, minji.token());
        photoFileCleanup.run();

        assertThat(keys).noneMatch(this::fileExists);
        assertThat(queued()).isZero();
    }

    @Test
    @DisplayName("[feed AC-16] 저장소에 이미 없는 파일도 지운 것으로 보고 목록에서 뺀다")
    void missingFileIsFine() {
        List<Long> photos = feed.issueOnly(minji, 1);
        clock.advance(Duration.ofHours(25));
        unattachedPhotoCleanup.run();
        assertThat(queued()).isEqualTo(1);

        photoFileCleanup.run();

        assertThat(queued()).isZero();
        assertThat(rowExists(photos.get(0))).isFalse();
    }
}
