package com.wooriduri.feed;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface PhotoRepository extends JpaRepository<Photo, Long> {

    /** 커플 사진 수. 게시물에 붙은 사진만 센다(사람 결정, 2026-12-17). */
    @Query("select count(p) from Photo p where p.coupleId = :coupleId and p.postId is not null")
    long countAttached(@Param("coupleId") long coupleId);

    List<Photo> findByPostIdInOrderByPostIdAscPositionAsc(Collection<Long> postIds);

    List<Photo> findByPostIdOrderByPositionAsc(long postId);

    /** 올린 지 오래된, 게시물에 쓰이지 않은 사진을 지운다(피드 AC-10). 파일은 트리거가 지울 목록에 적는다. */
    @Modifying
    @Query("delete from Photo p where p.postId is null and p.createdAt <= :before")
    int deleteUnattachedBefore(@Param("before") Instant before);
}
