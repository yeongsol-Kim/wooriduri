package com.wooriduri.couple;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * 초대. 6자리 코드와 링크로 전달하고 24시간 유효하다(계정 정책 값, AC-8).
 */
@Entity
@Table(name = "invite")
public class Invite {

    enum Status {
        ACTIVE,
        USED,
        REVOKED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "inviter_id", nullable = false)
    private Long inviterId;

    @Column(nullable = false, length = 6)
    private String code;

    @Column(name = "link_token", nullable = false, length = 64)
    private String linkToken;

    /** 초대를 만든 기기의 시간대. 연결되면 커플 시간대가 된다(AC-10). */
    @Column(nullable = false, length = 64)
    private String timezone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Status status;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Invite() {
    }

    Invite(long inviterId, String code, String linkToken, String timezone, Instant now, Instant expiresAt) {
        this.inviterId = inviterId;
        this.code = code;
        this.linkToken = linkToken;
        this.timezone = timezone;
        this.status = Status.ACTIVE;
        this.createdAt = now;
        this.expiresAt = expiresAt;
    }

    boolean isActive() {
        return status == Status.ACTIVE;
    }

    boolean isExpiredAt(Instant now) {
        return !now.isBefore(expiresAt);
    }

    void markUsed() {
        this.status = Status.USED;
    }

    Long getId() {
        return id;
    }

    long getInviterId() {
        return inviterId;
    }

    String getCode() {
        return code;
    }

    String getLinkToken() {
        return linkToken;
    }

    String getTimezone() {
        return timezone;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }
}
