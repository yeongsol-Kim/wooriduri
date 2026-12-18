package com.wooriduri.account;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 닉네임을 바꾼 기록 한 건(계정 AC-7-1). 처음 만든 닉네임과 같은 닉네임 저장은 기록하지 않는다. */
@Entity
@Table(name = "nickname_change")
class NicknameChange {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    protected NicknameChange() {
    }

    NicknameChange(long userId, Instant changedAt) {
        this.userId = userId;
        this.changedAt = changedAt;
    }

    Instant getChangedAt() {
        return changedAt;
    }
}
