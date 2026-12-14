package com.wooriduri.common;

import java.time.ZoneId;

/**
 * IANA 시간대 이름 검사(openapi.yaml Timezone). "+09:00" 같은 오프셋이나 없는 이름은 받지 않는다.
 */
public final class Timezones {

    private Timezones() {
    }

    /** 맞으면 그대로 돌려주고, 아니면 400(VALIDATION_FAILED, field)을 던진다. */
    public static String require(String field, String timezone) {
        if (timezone == null || !ZoneId.getAvailableZoneIds().contains(timezone)) {
            throw ApiException.invalidField(field, "IANA 시간대 이름이어야 합니다 (예: Asia/Seoul)");
        }
        return timezone;
    }
}
