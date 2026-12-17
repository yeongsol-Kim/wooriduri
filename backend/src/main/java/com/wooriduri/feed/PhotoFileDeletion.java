package com.wooriduri.feed;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 저장소에서 지울 사진 파일. 사진 행이 지워질 때 DB 트리거가 넣는다(V5). 서버는 읽고 지우기만 한다. */
@Entity
@Table(name = "photo_file_deletion")
class PhotoFileDeletion {

    @Id
    private Long id;

    @Column(name = "object_key", nullable = false, length = 200)
    private String objectKey;

    protected PhotoFileDeletion() {
    }

    Long getId() {
        return id;
    }

    String getObjectKey() {
        return objectKey;
    }
}
