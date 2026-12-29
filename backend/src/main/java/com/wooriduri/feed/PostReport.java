package com.wooriduri.feed;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** 추억 신고. 한 사람이 게시물마다 하나(피드 AC-33). 저장은 {@link PostReportRepository}의 쿼리로 한다. */
@Entity
@Table(name = "post_report")
class PostReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "post_id", nullable = false)
    private Long postId;

    @Column(name = "reporter_id", nullable = false)
    private Long reporterId;

    @Column(nullable = false, length = 16)
    private String reason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PostReport() {
    }

    Long getId() {
        return id;
    }
}
