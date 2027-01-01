package com.wooriduri.account;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import com.wooriduri.account.dto.HairStyle;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 10)
    private String nickname;

    @Column(nullable = false, length = 4)
    private String tag;

    /** 현재 커플. 없으면 null. 커플 권한은 매 요청 이 값으로 검사한다(ADR-0002). */
    @Column(name = "couple_id")
    private Long coupleId;

    /** 내 캐릭터의 머리 모양. 고르기 전에는 짧은 머리다(계정 AC-33). */
    @Enumerated(EnumType.STRING)
    @Column(name = "hair_style", nullable = false, length = 10)
    private HairStyle hairStyle = HairStyle.SHORT;

    @Column(name = "last_active_at", nullable = false)
    private Instant lastActiveAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected User() {
    }

    User(Nickname nickname, String tag, Instant now) {
        this.nickname = nickname.value();
        this.tag = tag;
        this.lastActiveAt = now;
        this.createdAt = now;
    }

    void rename(Nickname nickname, String tag) {
        this.nickname = nickname.value();
        this.tag = tag;
    }

    void changeHairStyle(HairStyle hairStyle) {
        this.hairStyle = hairStyle;
    }

    void joinCouple(long coupleId) {
        this.coupleId = coupleId;
    }

    void leaveCouple() {
        this.coupleId = null;
    }

    void touch(Instant now) {
        this.lastActiveAt = now;
    }

    public Long getId() {
        return id;
    }

    public String getNickname() {
        return nickname;
    }

    public String getTag() {
        return tag;
    }

    public Long getCoupleId() {
        return coupleId;
    }

    public HairStyle getHairStyle() {
        return hairStyle;
    }
}
