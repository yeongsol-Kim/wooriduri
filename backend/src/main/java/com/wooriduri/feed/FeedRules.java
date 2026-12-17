package com.wooriduri.feed;

import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.FieldError;
import com.wooriduri.feed.dto.PostPhotoInput;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** 게시물 규칙과 정책 값(피드 명세 "정책 값", AC-3, 24, 26, 27). 올리기와 수정에 똑같이 쓴다(AC-15). */
final class FeedRules {

    static final int MAX_PHOTOS = 20;
    static final int TITLE_MAX = 30;
    static final int PLACE_MAX = 50;
    static final int CAPTION_MAX = 100;
    static final int CONTENT_MAX = 300;
    /** 기간의 최대 길이. 시작 날과 끝 날을 포함해 30일. */
    static final int MAX_DAYS = 30;
    static final long MAX_PHOTO_BYTES = 2L * 1024 * 1024;
    static final int MAX_COUPLE_PHOTOS = 1_000;

    private FeedRules() {
    }

    /** 올릴 사진 목록. 1~20장, 같은 사진 두 번은 안 된다(AC-3, 사람 결정 2026-12-17). */
    static void checkPhotos(List<PostPhotoInput> photos, List<FieldError> errors) {
        if (photos == null || photos.isEmpty() || photos.size() > MAX_PHOTOS) {
            errors.add(new FieldError("photos", "사진은 1~" + MAX_PHOTOS + "장이어야 합니다"));
            return;
        }
        Set<Long> seen = new HashSet<>();
        for (PostPhotoInput photo : photos) {
            if (photo == null || photo.photoId() == null) {
                errors.add(new FieldError("photos", "사진 id가 필요합니다"));
            } else if (!seen.add(photo.photoId())) {
                errors.add(new FieldError("photos", "같은 사진을 두 번 넣을 수 없습니다"));
            }
        }
    }

    /**
     * 제목, 추억 날짜, 장소, 사진 설명, 글. 빈 값은 null로 바꾸고, 시작 날이 없으면 today, 끝 날이 시작 날과 같으면 하루로 둔다.
     * 규칙에 맞지 않으면 어긴 항목을 errors에 더하고 null을 돌려준다.
     */
    static PostValues values(String title, LocalDate startDate, LocalDate endDate, String place, String content,
            List<String> captions, LocalDate today, boolean startDateRequired, List<FieldError> errors) {
        String cleanTitle = stripped("title", title, TITLE_MAX, errors);
        String cleanPlace = stripped("place", place, PLACE_MAX, errors);
        List<String> cleanCaptions = new ArrayList<>();
        for (String caption : captions) {
            cleanCaptions.add(stripped("caption", caption, CAPTION_MAX, errors));
        }
        String cleanContent = content == null || content.isBlank() ? null : content;
        if (cleanContent != null && length(cleanContent) > CONTENT_MAX) {
            errors.add(new FieldError("content", "최대 " + CONTENT_MAX + "자입니다"));
        }

        LocalDate start = startDate;
        if (start == null) {
            if (startDateRequired || endDate != null) {
                errors.add(new FieldError("startDate", "추억 날짜(시작 날)가 필요합니다"));
            }
            start = today;
        }
        LocalDate end = endDate == null || endDate.equals(start) ? null : endDate;
        if (start.isAfter(today)) {
            errors.add(new FieldError("startDate", "오늘(" + today + ") 뒤의 날짜는 고를 수 없습니다"));
        }
        if (end != null) {
            if (end.isBefore(start)) {
                errors.add(new FieldError("endDate", "끝 날은 시작 날과 같거나 뒤여야 합니다"));
            } else if (end.isAfter(today)) {
                errors.add(new FieldError("endDate", "오늘(" + today + ") 뒤의 날짜는 고를 수 없습니다"));
            } else if (ChronoUnit.DAYS.between(start, end) + 1 > MAX_DAYS) {
                errors.add(new FieldError("endDate", "기간은 최대 " + MAX_DAYS + "일입니다"));
            }
        }
        return errors.isEmpty() ? new PostValues(cleanTitle, start, end, cleanPlace, cleanContent, cleanCaptions) : null;
    }

    static void throwIfAny(List<FieldError> errors) {
        if (!errors.isEmpty()) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "입력 규칙에 맞지 않습니다", errors);
        }
    }

    private static String stripped(String field, String value, int max, List<FieldError> errors) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String clean = value.strip();
        if (length(clean) > max) {
            errors.add(new FieldError(field, "앞뒤 공백을 뺀 최대 " + max + "자입니다"));
        }
        return clean;
    }

    /** 글자 수. 한글, 이모지 모두 한 글자로 센다(DB의 VARCHAR 글자 수와 같다). */
    private static int length(String value) {
        return value.codePointCount(0, value.length());
    }
}
