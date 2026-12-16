package com.wooriduri.couple;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "couple")
public class Couple {

    enum Status {
        ACTIVE,
        DISSOLVED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 초대한 사람. 사람 색 주황 */
    @Column(name = "inviter_id", nullable = false)
    private Long inviterId;

    /** 초대받은 사람. 사람 색 파랑 */
    @Column(name = "invitee_id", nullable = false)
    private Long inviteeId;

    @Column(nullable = false, length = 64)
    private String timezone;

    @Column(name = "started_on")
    private LocalDate startedOn;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Status status;

    @Column(name = "dissolved_at")
    private Instant dissolvedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Couple() {
    }

    Couple(long inviterId, long inviteeId, String timezone, Instant now) {
        this.inviterId = inviterId;
        this.inviteeId = inviteeId;
        this.timezone = timezone;
        this.status = Status.ACTIVE;
        this.createdAt = now;
    }

    /** 해제한다. 행은 지우지 않고 30일 보관한다(아키텍처 설계 결정 2, AC-19). */
    void dissolve(Instant now) {
        this.status = Status.DISSOLVED;
        this.dissolvedAt = now;
    }

    /** 30일 안에 같은 두 사람이 다시 연결하면 되살린다. 시간대, 역할, 데이터가 그대로 돌아온다(AC-20). */
    void restore() {
        this.status = Status.ACTIVE;
        this.dissolvedAt = null;
    }

    /** 사귄 날을 정하거나 바꾼다. 둘 중 누구나 바꿀 수 있다(D-day AC-1, 9). */
    void changeStartedOn(LocalDate startedOn) {
        this.startedOn = startedOn;
    }

    Long getId() {
        return id;
    }

    long getInviterId() {
        return inviterId;
    }

    long getInviteeId() {
        return inviteeId;
    }

    String getTimezone() {
        return timezone;
    }

    LocalDate getStartedOn() {
        return startedOn;
    }

    boolean isInviter(long userId) {
        return inviterId == userId;
    }

    long partnerOf(long userId) {
        return isInviter(userId) ? inviteeId : inviterId;
    }
}
