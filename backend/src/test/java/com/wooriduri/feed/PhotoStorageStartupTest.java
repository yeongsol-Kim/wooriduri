package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * 저장소 키가 없어도 서버는 뜬다. API 계약 검사(ADR-0005)와 로컬 실행은 저장소 없이 서버를 띄운다.
 * 키가 없으면 사진 URL을 만들 때 알 수 있게 실패한다.
 */
class PhotoStorageStartupTest {

    private static final StorageProperties NO_KEYS =
            new StorageProperties("", "ap-northeast-2", "wooriduri-photos", "", "");

    @Test
    @DisplayName("[infra] 저장소 키가 없어도 사진 저장소를 만들 수 있다(서버가 뜬다)")
    void startsWithoutKeys() {
        assertThatCode(() -> new PhotoStorage(NO_KEYS, Clock.systemUTC())).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("[infra] 저장소 키가 없으면 사진 URL을 만들 때 키가 없다고 실패한다")
    void failsOnUseWithoutKeys() {
        PhotoStorage storage = new PhotoStorage(NO_KEYS, Clock.systemUTC());

        assertThatThrownBy(() -> storage.uploadUrl("couples/1/a.jpg", Duration.ofMinutes(10)))
                .hasMessageContaining("STORAGE_ACCESS_KEY");
    }
}
