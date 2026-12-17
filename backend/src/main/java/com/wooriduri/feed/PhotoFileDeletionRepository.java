package com.wooriduri.feed;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface PhotoFileDeletionRepository extends JpaRepository<PhotoFileDeletion, Long> {

    /** 먼저 들어온 것부터 {@link PhotoFileCleanup#BATCH}개. */
    List<PhotoFileDeletion> findTop1000ByOrderByIdAsc();
}
