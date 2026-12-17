package com.wooriduri.feed;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface ReactionRepository extends JpaRepository<Reaction, Reaction.Key> {

    List<Reaction> findByPostIdInOrderByUserIdAsc(Collection<Long> postIds);

    /** 남기거나 바꾼다. 같은 요청이 동시에 두 번 와도 하나만 남는다(피드 AC-19, 21). */
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO reaction (post_id, user_id, emoji) VALUES (:postId, :userId, :emoji)
            ON CONFLICT (post_id, user_id) DO UPDATE SET emoji = EXCLUDED.emoji
            """)
    void upsert(@Param("postId") long postId, @Param("userId") long userId, @Param("emoji") String emoji);

    @Modifying
    @Query("delete from Reaction r where r.postId = :postId and r.userId = :userId")
    void deleteMine(@Param("postId") long postId, @Param("userId") long userId);
}
