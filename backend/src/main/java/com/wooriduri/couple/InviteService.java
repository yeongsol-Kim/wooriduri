package com.wooriduri.couple;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.wooriduri.account.UserDirectory;
import com.wooriduri.account.UserDirectory.UserView;
import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.Timezones;
import com.wooriduri.couple.dto.InvitePreview;
import com.wooriduri.couple.dto.InviteResponse;

/**
 * 초대 만들기와 보기 (계정 AC-8, 9, 11, 13, 14).
 */
@Service
public class InviteService {

    static final Duration INVITE_TTL = Duration.ofHours(24);
    private static final int MAX_CODE_ATTEMPTS = 50;

    private final InviteRepository invites;
    private final UserDirectory userDirectory;
    private final Clock clock;
    private final String linkBaseUrl;
    private final SecureRandom random = new SecureRandom();

    InviteService(InviteRepository invites, UserDirectory userDirectory, Clock clock,
            @Value("${wooriduri.invite.link-base-url}") String linkBaseUrl) {
        this.invites = invites;
        this.userDirectory = userDirectory;
        this.clock = clock;
        this.linkBaseUrl = linkBaseUrl.endsWith("/") ? linkBaseUrl : linkBaseUrl + "/";
    }

    /** 초대를 만든다. 이미 있던 유효한 초대는 무효가 된다(AC-8). 커플이면 409(AC-9). */
    @Transactional
    public InviteResponse create(long userId, String rawTimezone) {
        String timezone = Timezones.require("timezone", rawTimezone);
        // 같은 사람이 동시에 초대를 만들어도 유효한 초대가 하나만 남도록 사람 행을 잠근다
        UserView inviter = userDirectory.lock(List.of(userId)).get(userId);
        if (inviter.inCouple()) {
            throw new ApiException(ErrorCode.ALREADY_IN_COUPLE, "이미 커플입니다");
        }
        invites.revokeActive(List.of(userId));

        Instant now = clock.instant();
        Invite invite = invites.save(new Invite(userId, freeCode(now), newLinkToken(), timezone, now, now.plus(INVITE_TTL)));
        return toResponse(invite);
    }

    /** 내가 만든 유효한 초대. 없으면 404(NOT_FOUND). */
    @Transactional(readOnly = true)
    public InviteResponse current(long userId) {
        return invites.findByInviterIdAndStatusAndExpiresAtAfterOrderByIdDesc(userId, Invite.Status.ACTIVE, clock.instant())
                .stream()
                .findFirst()
                .map(this::toResponse)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "유효한 초대가 없습니다"));
    }

    /** 링크로 연 초대의 수락 화면 정보(AC-11). 만료면 410, 쓰였거나 무효거나 없으면 404. */
    @Transactional(readOnly = true)
    public InvitePreview preview(String linkToken) {
        Invite invite = invites.findByLinkToken(linkToken)
                .filter(Invite::isActive)
                .orElseThrow(InviteService::invalid);
        if (invite.isExpiredAt(clock.instant())) {
            throw expired();
        }
        UserView inviter = userDirectory.get(invite.getInviterId());
        return new InvitePreview(new InvitePreview.Inviter(inviter.nickname(), inviter.tag()), invite.getExpiresAt());
    }

    /** 초대 안내 웹 페이지(AC-12)에 보일 값. 만료면 410, 쓰였거나 무효거나 없으면 404 예외다. */
    @Transactional(readOnly = true)
    public InviteWebView webView(String linkToken) {
        Invite invite = invites.findByLinkToken(linkToken)
                .filter(Invite::isActive)
                .orElseThrow(InviteService::invalid);
        if (invite.isExpiredAt(clock.instant())) {
            throw expired();
        }
        UserView inviter = userDirectory.get(invite.getInviterId());
        return new InviteWebView(inviter.nickname(), inviter.tag(), invite.getCode(), invite.getExpiresAt(),
                invite.getTimezone(), invite.getLinkToken());
    }

    static ApiException invalid() {
        return new ApiException(ErrorCode.INVITE_INVALID, "유효하지 않은 초대입니다");
    }

    static ApiException expired() {
        return new ApiException(ErrorCode.INVITE_EXPIRED, "만료된 초대입니다");
    }

    private InviteResponse toResponse(Invite invite) {
        return new InviteResponse(invite.getCode(), linkBaseUrl + invite.getLinkToken(), invite.getExpiresAt());
    }

    /** 지금 유효한 초대와 겹치지 않는 6자리 코드. */
    private String freeCode(Instant now) {
        for (int attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
            String code = String.format("%06d", random.nextInt(1_000_000));
            if (!invites.existsByCodeAndStatusAndExpiresAtAfter(code, Invite.Status.ACTIVE, now)) {
                return code;
            }
        }
        throw new IllegalStateException("쓸 수 있는 초대 코드를 찾지 못했다");
    }

    /** 링크용 추측할 수 없는 값(128비트). */
    private String newLinkToken() {
        byte[] bytes = new byte[16];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
