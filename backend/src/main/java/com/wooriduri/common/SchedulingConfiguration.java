package com.wooriduri.common;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * 정리 작업 스케줄러(아키텍처 1장: 같은 서버, 스케줄러).
 * 테스트에서는 wooriduri.cleanup.enabled=false로 끄고, 작업 메서드를 직접 부른다.
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(name = "wooriduri.cleanup.enabled", havingValue = "true", matchIfMissing = true)
public class SchedulingConfiguration {

    /** 매일 새벽 4시(한국). 사용자가 적은 시간에 하루 한 번 돈다(사람 결정, 2026-12-14). */
    public static final String DAILY_CLEANUP_CRON = "0 0 4 * * *";
    public static final String CLEANUP_ZONE = "Asia/Seoul";
}
