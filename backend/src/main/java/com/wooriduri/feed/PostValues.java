package com.wooriduri.feed;

import java.time.LocalDate;
import java.util.List;

/** 규칙을 통과한 게시물 값(FeedRules). 빈 값은 null, 하루면 endDate가 null이다. */
record PostValues(String title, LocalDate startDate, LocalDate endDate, String place, String content,
        List<String> captions) {
}
