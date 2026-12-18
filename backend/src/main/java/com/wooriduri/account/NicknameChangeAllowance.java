package com.wooriduri.account;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * 닉네임 변경 횟수 제한(계정 AC-7-1, 7-2). 지금부터 거꾸로 7일 안에 3번까지 바꿀 수 있다.
 *
 * @param changesLeft 더 바꿀 수 있는 횟수
 * @param availableAt 다 썼을 때 다시 바꿀 수 있는 시각(가장 오래된 변경의 7일 뒤). 남은 횟수가 있으면 null
 */
public record NicknameChangeAllowance(int changesLeft, Instant availableAt) {

    static final int LIMIT = 3;
    static final Duration WINDOW = Duration.ofDays(7);

    /** 새 계정. */
    static final NicknameChangeAllowance FULL = new NicknameChangeAllowance(LIMIT, null);

    /** 최근 7일 안의 변경 시각(오래된 순)으로 계산한다. */
    static NicknameChangeAllowance of(List<Instant> recentChanges) {
        int left = Math.max(0, LIMIT - recentChanges.size());
        Instant availableAt = left > 0 ? null : recentChanges.get(recentChanges.size() - LIMIT).plus(WINDOW);
        return new NicknameChangeAllowance(left, availableAt);
    }

    static Instant windowStart(Instant now) {
        return now.minus(WINDOW);
    }
}
