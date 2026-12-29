package com.wooriduri.feed;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface PostReportRepository extends JpaRepository<PostReport, Long> {

    /** 처음 신고면 1, 이미 신고했으면 0. 같은 요청이 동시에 두 번 와도 한 번만 1이다(피드 AC-33). */
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO post_report (post_id, reporter_id, reason, created_at)
            VALUES (:postId, :reporterId, :reason, :now)
            ON CONFLICT (post_id, reporter_id) DO NOTHING
            """)
    int insertIfAbsent(@Param("postId") long postId, @Param("reporterId") long reporterId,
            @Param("reason") String reason, @Param("now") Instant now);

    @Modifying
    @Query("update PostReport r set r.reason = :reason where r.postId = :postId and r.reporterId = :reporterId")
    void changeReason(@Param("postId") long postId, @Param("reporterId") long reporterId,
            @Param("reason") String reason);

    Optional<PostReport> findByPostIdAndReporterId(long postId, long reporterId);
}
