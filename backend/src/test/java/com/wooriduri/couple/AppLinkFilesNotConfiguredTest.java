package com.wooriduri.couple;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.IntegrationTest;

/** 앱 서명 값이 아직 없을 때(계정 AC-11). 틀린 파일을 주면 휴대폰이 그 내용을 기억하므로 파일이 없는 것으로 답한다. */
class AppLinkFilesNotConfiguredTest extends IntegrationTest {

    @Test
    @DisplayName("[account-couple AC-11] 앱 서명 값이 설정되지 않았으면 두 파일 모두 404다")
    void notFoundWithoutSettings() {
        for (String path : new String[] {"/.well-known/apple-app-site-association", "/.well-known/assetlinks.json"}) {
            Response response = api.get(path, null);

            assertThat(response.status()).as(path).isEqualTo(404);
            assertThat(response.text("code")).as(path).isEqualTo("NOT_FOUND");
        }
    }
}
