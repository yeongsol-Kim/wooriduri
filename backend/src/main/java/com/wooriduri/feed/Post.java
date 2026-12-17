package com.wooriduri.feed;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/**
 * 게시물(앱에서는 "추억"). 추억 날짜는 날짜로 저장하고, 하루면 endDate가 null이다(아키텍처 설계 결정 9).
 */
@Entity
@Table(name = "post")
class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "couple_id", nullable = false)
    private Long coupleId;

    @Column(name = "author_id", nullable = false)
    private Long authorId;

    @Column(length = 30)
    private String title;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(length = 50)
    private String place;

    @Column(length = 300)
    private String content;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Post() {
    }

    Post(long coupleId, long authorId, PostValues values, Instant now) {
        this.coupleId = coupleId;
        this.authorId = authorId;
        this.createdAt = now;
        change(values);
    }

    void change(PostValues values) {
        this.title = values.title();
        this.startDate = values.startDate();
        this.endDate = values.endDate();
        this.place = values.place();
        this.content = values.content();
    }

    Long getId() {
        return id;
    }

    long getCoupleId() {
        return coupleId;
    }

    long getAuthorId() {
        return authorId;
    }

    String getTitle() {
        return title;
    }

    LocalDate getStartDate() {
        return startDate;
    }

    LocalDate getEndDate() {
        return endDate;
    }

    String getPlace() {
        return place;
    }

    String getContent() {
        return content;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
