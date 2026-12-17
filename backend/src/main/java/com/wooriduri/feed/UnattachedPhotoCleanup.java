package com.wooriduri.feed;

import com.wooriduri.common.SchedulingConfiguration;
import java.time.Clock;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 업로드 URL을 받고 24시간 안에 게시물에 쓰이지 않은 사진을 지운다(피드 AC-10, 정책 값).
 * 파일은 DB 트리거가 지울 목록에 적고, {@link PhotoFileCleanup}이 저장소에서 지운다.
 */
@Component
public class UnattachedPhotoCleanup {

    static final Duration UNATTACHED_TTL = Duration.ofHours(24);

    private static final Logger log = LoggerFactory.getLogger(UnattachedPhotoCleanup.class);

    private final PhotoRepository photos;
    private final Clock clock;

    UnattachedPhotoCleanup(PhotoRepository photos, Clock clock) {
        this.photos = photos;
        this.clock = clock;
    }

    @Scheduled(cron = SchedulingConfiguration.DAILY_CLEANUP_CRON, zone = SchedulingConfiguration.CLEANUP_ZONE)
    @Transactional
    public void run() {
        int deleted = photos.deleteUnattachedBefore(clock.instant().minus(UNATTACHED_TTL));
        log.info("쓰이지 않은 사진 {}장을 지웠다", deleted);
    }
}
