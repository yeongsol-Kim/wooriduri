package com.wooriduri.feed;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface PostRepository extends JpaRepository<Post, Long> {

    /** 추억 날짜 최신순, 같은 날이면 올린 시각 최신순(피드 AC-11). 커서 뒤의 것만(피드 AC-12). */
    @Query(nativeQuery = true, value = """
            SELECT * FROM post
            WHERE couple_id = :coupleId
              AND (CAST(:afterDate AS date) IS NULL
                   OR (start_date, created_at, id) < (CAST(:afterDate AS date), CAST(:afterAt AS timestamptz), :afterId))
            ORDER BY start_date DESC, created_at DESC, id DESC
            LIMIT :limit
            """)
    List<Post> findMemoryPage(@Param("coupleId") long coupleId, @Param("afterDate") LocalDate afterDate,
            @Param("afterAt") Instant afterAt, @Param("afterId") long afterId, @Param("limit") int limit);

    /** 올린 시각 최신순(피드 AC-28). 커서 뒤의 것만. */
    @Query(nativeQuery = true, value = """
            SELECT * FROM post
            WHERE couple_id = :coupleId
              AND (CAST(:afterAt AS timestamptz) IS NULL
                   OR (created_at, id) < (CAST(:afterAt AS timestamptz), :afterId))
            ORDER BY created_at DESC, id DESC
            LIMIT :limit
            """)
    List<Post> findUploadedPage(@Param("coupleId") long coupleId, @Param("afterAt") Instant afterAt,
            @Param("afterId") long afterId, @Param("limit") int limit);
}
