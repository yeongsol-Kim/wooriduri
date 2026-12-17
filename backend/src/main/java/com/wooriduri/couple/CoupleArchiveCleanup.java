package com.wooriduri.couple;

import java.time.Clock;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.wooriduri.common.SchedulingConfiguration;

/**
 * 해제한 지 30일이 지난 커플 데이터를 영구 삭제한다(계정 AC-21).
 *
 * <p>커플 데이터(우리 일정, 피드, 공동 할 일 등)도 함께 지워야 한다. 우리 일정은 couple 행을 참조하는
 * 외래 키(ON DELETE CASCADE)로 함께 지워진다(V4). 피드의 게시물, 사진, 리액션도 같은 방식으로 지워지고 사진 파일은
 * 지울 목록에 오른다(V5, PhotoFileCleanup). 공동 할 일을 만들면 같은 방식이나 이 작업으로 지운다.
 */
@Component
public class CoupleArchiveCleanup {

    private static final Logger log = LoggerFactory.getLogger(CoupleArchiveCleanup.class);

    private final CoupleRepository couples;
    private final Clock clock;

    CoupleArchiveCleanup(CoupleRepository couples, Clock clock) {
        this.couples = couples;
        this.clock = clock;
    }

    @Scheduled(cron = SchedulingConfiguration.DAILY_CLEANUP_CRON, zone = SchedulingConfiguration.CLEANUP_ZONE)
    @Transactional
    public void run() {
        int deleted = couples.deleteArchivedBefore(
                Couple.Status.DISSOLVED, clock.instant().minus(CoupleService.ARCHIVE_PERIOD));
        log.info("보관 기간이 끝난 해제 커플 {}개를 삭제했다", deleted);
    }
}
