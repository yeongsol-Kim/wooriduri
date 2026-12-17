package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.couple.CoupleArchiveCleanup;
import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.FeedFixture;
import com.wooriduri.support.IntegrationTest;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** 탈퇴, 해제, 정리 작업에서 피드 데이터를 지운다(계정 AC-19~21, 27, 28, 데이터 소유 표). */
class FeedRetentionTest extends IntegrationTest {

    @Autowired
    private CoupleArchiveCleanup archiveCleanup;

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

    private boolean postExists(long postId) {
        return jdbc.queryForObject("SELECT count(*) FROM post WHERE id = ?", Integer.class, postId) == 1;
    }

    private int count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Integer.class, args);
    }

    /** 이 커플의 사진 파일 중 지울 목록에 있는 수. 파일 주소는 couples/{커플 id}/로 시작한다. */
    private int queued(long coupleId) {
        return count("SELECT count(*) FROM photo_file_deletion WHERE object_key LIKE ?", "couples/" + coupleId + "/%");
    }

    @Test
    @DisplayName("[account-couple AC-27] 탈퇴하면 그 사람의 게시물, 사진, 리액션은 즉시 지워지고 상대의 게시물은 30일 보관한다")
    void withdrawal() {
        long coupleId = feed.coupleId(minji);
        long minjis = feed.createPost(minji, 2);
        long junhos = feed.createPost(junho, 1);
        feed.issueOnly(minji, 1);
        api.put("/posts/" + junhos + "/reactions/me", Map.of("emoji", "❤️"), minji.token());
        api.put("/posts/" + junhos + "/reactions/me", Map.of("emoji", "👍"), junho.token());

        assertThat(api.delete("/me", minji.token()).status()).isEqualTo(204);

        assertThat(postExists(minjis)).as("민지의 게시물").isFalse();
        assertThat(count("SELECT count(*) FROM photo WHERE uploader_id = ?", minji.id())).as("민지의 사진").isZero();
        assertThat(count("SELECT count(*) FROM reaction WHERE user_id = ?", minji.id())).as("민지의 리액션").isZero();
        assertThat(queued(coupleId)).as("민지의 사진 파일은 지울 목록에").isEqualTo(3);
        assertThat(postExists(junhos)).as("준호의 게시물은 보관").isTrue();
        assertThat(count("SELECT count(*) FROM reaction WHERE user_id = ?", junho.id())).as("준호의 리액션").isEqualTo(1);

        clock.advance(Duration.ofDays(30).plusSeconds(1));
        archiveCleanup.run();

        assertThat(postExists(junhos)).as("30일 뒤 정리").isFalse();
        assertThat(count("SELECT count(*) FROM photo WHERE uploader_id = ?", junho.id())).isZero();
    }

    @Test
    @DisplayName("[account-couple AC-19] 해제하면 둘 다 피드를 볼 수 없고 게시물은 보관된다")
    void dissolveHidesFeed() {
        long id = feed.createPost(minji, 1);

        assertThat(api.delete("/couple", junho.token()).status()).isEqualTo(204);

        for (Guest who : List.of(minji, junho)) {
            assertThat(api.get("/posts", who.token()).text("code")).isEqualTo("COUPLE_REQUIRED");
            assertThat(api.get("/posts/" + id, who.token()).status()).isEqualTo(403);
        }
        assertThat(postExists(id)).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-20] 해제 후 30일 안에 다시 연결하면 추억이 그대로 돌아온다")
    void reconnectRestoresFeed() {
        long id = feed.createPost(minji, 1);
        assertThat(api.delete("/couple", junho.token()).status()).isEqualTo(204);

        Guest minjiNow = couples.refresh(minji);
        Guest junhoNow = couples.refresh(junho);
        couples.couple(junhoNow, minjiNow);

        Response page = api.get("/posts", junhoNow.token());
        assertThat(FeedFixture.ids(page)).containsExactly(id);
        assertThat(page.node("items").get(0).get("editable").asBoolean()).isFalse();
        assertThat(api.get("/posts/" + id, minjiNow.token()).node("editable").asBoolean()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-21] 해제한 지 30일이 지나면 정리 작업이 게시물, 사진, 리액션을 지우고 다시 연결하면 빈 피드다")
    void archiveCleanup() {
        long coupleId = feed.coupleId(minji);
        long id = feed.createPost(minji, 2);
        api.put("/posts/" + id + "/reactions/me", Map.of("emoji", "❤️"), junho.token());
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);

        clock.advance(Duration.ofDays(30).minusSeconds(1));
        archiveCleanup.run();
        assertThat(postExists(id)).as("30일이 안 됐으면 보관").isTrue();

        clock.advance(Duration.ofSeconds(2));
        archiveCleanup.run();
        assertThat(postExists(id)).as("30일이 지나면 삭제").isFalse();
        assertThat(count("SELECT count(*) FROM photo WHERE couple_id = ?", coupleId)).isZero();
        assertThat(count("SELECT count(*) FROM reaction WHERE post_id = ?", id)).isZero();
        assertThat(queued(coupleId)).as("사진 파일은 지울 목록에").isEqualTo(2);

        Guest minjiNow = couples.refresh(minji);
        Guest junhoNow = couples.refresh(junho);
        couples.couple(minjiNow, junhoNow);
        assertThat(api.get("/posts", minjiNow.token()).node("items")).isEmpty();
    }
}
