package com.wooriduri.support;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

import com.wooriduri.common.SchedulingConfiguration;

class SchedulingOffInTestsTest extends IntegrationTest {

    @Autowired
    private ApplicationContext context;

    @Test
    @DisplayName("[infra] 테스트에서는 정리 작업 스케줄러가 꺼져 있다 (src/test/resources/config/application.properties)")
    void schedulerIsOffInTests() {
        assertThat(context.getBeanNamesForType(SchedulingConfiguration.class)).isEmpty();
    }
}
