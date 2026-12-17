package com.wooriduri.feed;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 지울 목록(photo_file_deletion)의 사진 파일을 저장소에서 지운다(사람 결정, 2026-12-18).
 *
 * <p>사진 행은 게시물 삭제, 탈퇴, 커플 정리, 쓰이지 않은 사진 정리 등 여러 길로 지워진다. 어느 길이든 DB 트리거가 파일 주소를
 * 목록에 적는다(V5). 저장소에서 지우지 못하면 목록에 남겨 두고 다음 실행 때 다시 지운다.
 */
@Component
public class PhotoFileCleanup {

    /** 저장소의 한 번 삭제 요청에 넣을 수 있는 최대 파일 수(S3 DeleteObjects). */
    static final int BATCH = 1_000;

    private static final Logger log = LoggerFactory.getLogger(PhotoFileCleanup.class);

    private final PhotoFileDeletionRepository deletions;
    private final PhotoStorage storage;

    PhotoFileCleanup(PhotoFileDeletionRepository deletions, PhotoStorage storage) {
        this.deletions = deletions;
        this.storage = storage;
    }

    /** 10분마다. 앞 실행이 끝난 뒤 10분을 쉰다. */
    @Scheduled(fixedDelayString = "PT10M", initialDelayString = "PT1M")
    @Transactional
    public void run() {
        int total = 0;
        List<PhotoFileDeletion> batch;
        do {
            batch = deletions.findTop1000ByOrderByIdAsc();
            if (batch.isEmpty()) {
                break;
            }
            storage.delete(batch.stream().map(PhotoFileDeletion::getObjectKey).toList());
            deletions.deleteAllInBatch(batch);
            total += batch.size();
        } while (batch.size() == BATCH);
        if (total > 0) {
            log.info("사진 파일 {}개를 저장소에서 지웠다", total);
        }
    }
}
