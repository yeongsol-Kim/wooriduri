package com.wooriduri.feed;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * 사진. 업로드 URL을 발급할 때 만들고 게시물에 붙기 전에는 postId가 null이다(아키텍처 설계 결정 5).
 * 행이 지워지면 DB 트리거가 파일을 지울 목록에 적는다(V5).
 */
@Entity
@Table(name = "photo")
class Photo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "couple_id", nullable = false)
    private Long coupleId;

    @Column(name = "uploader_id", nullable = false)
    private Long uploaderId;

    @Column(name = "post_id")
    private Long postId;

    private Integer position;

    @Column(length = 100)
    private String caption;

    @Column(name = "object_key", nullable = false, length = 200)
    private String objectKey;

    @Column(name = "size_bytes")
    private Integer sizeBytes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Photo() {
    }

    Photo(long coupleId, long uploaderId, String objectKey, Instant now) {
        this.coupleId = coupleId;
        this.uploaderId = uploaderId;
        this.objectKey = objectKey;
        this.createdAt = now;
    }

    void attach(long postId, int position, String caption, long sizeBytes) {
        this.postId = postId;
        this.position = position;
        this.caption = caption;
        this.sizeBytes = (int) sizeBytes;
    }

    void changeCaption(String caption) {
        this.caption = caption;
    }

    boolean isAttached() {
        return postId != null;
    }

    Long getId() {
        return id;
    }

    long getCoupleId() {
        return coupleId;
    }

    long getUploaderId() {
        return uploaderId;
    }

    Long getPostId() {
        return postId;
    }

    Integer getPosition() {
        return position;
    }

    String getCaption() {
        return caption;
    }

    String getObjectKey() {
        return objectKey;
    }
}
