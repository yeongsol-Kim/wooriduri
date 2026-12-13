package com.wooriduri;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * 2일차 완료 기준 확인용: 실패하는 테스트가 들어간 PR이 CI와 main 브랜치 보호에 막히는지 본다.
 * 이 파일이 든 PR은 머지하지 않고 닫는다.
 */
class CiBlockCheckTest {

    @Test
    @DisplayName("[infra] CI 차단 확인용으로 일부러 실패한다")
    void failsOnPurpose() {
        assertThat(1 + 1).isEqualTo(3);
    }
}
