package com.wooriduri.account;

import java.time.Clock;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.wooriduri.common.SchedulingConfiguration;

/**
 * 커플 연결 없이 7일간 활동이 없는 게스트를 삭제한다(계정 AC-28, 계정 정책 값).
 *
 * <p>활동은 토큰 갱신이다(사람 결정, 2026-12-14). 리프레시 토큰과 초대는 DB에서 함께 지워진다(ON DELETE CASCADE).
 * 소셜 계정 연결(AC-24)을 만들면 "계정을 연결한 사용자는 삭제하지 않는다" 조건을 여기에 더해야 한다.
 * 내 일정은 만든 사람을 참조하는 외래 키(ON DELETE CASCADE)로 함께 지워진다(V4). 개인 할 일을 만들면 그것도 지운다.
 */
@Component
public class IdleGuestCleanup {

    static final Duration IDLE_PERIOD = Duration.ofDays(7);

    private static final Logger log = LoggerFactory.getLogger(IdleGuestCleanup.class);

    private final UserRepository users;
    private final Clock clock;

    IdleGuestCleanup(UserRepository users, Clock clock) {
        this.users = users;
        this.clock = clock;
    }

    @Scheduled(cron = SchedulingConfiguration.DAILY_CLEANUP_CRON, zone = SchedulingConfiguration.CLEANUP_ZONE)
    @Transactional
    public void run() {
        int deleted = users.deleteIdleGuests(clock.instant().minus(IDLE_PERIOD));
        log.info("방치된 게스트 {}명을 삭제했다", deleted);
    }
}
