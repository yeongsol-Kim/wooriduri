package com.wooriduri.account.dto;

import java.util.Arrays;
import java.util.stream.Collectors;

import com.wooriduri.common.ApiException;

/** 캐릭터의 머리 모양(계정 AC-33~36). 짧은 머리(고르기 전), 가르마, 곱슬머리, 단발, 긴 머리, 묶은 머리. */
public enum HairStyle {
    SHORT,
    PART,
    CURLY,
    BOB,
    LONG,
    PONY;

    /** 여섯 가지가 아니거나 없으면 입력 규칙 에러다(AC-35). */
    public static HairStyle of(String raw) {
        return Arrays.stream(values())
                .filter(style -> style.name().equals(raw))
                .findFirst()
                .orElseThrow(() -> ApiException.invalidField("hairStyle",
                        Arrays.stream(values()).map(Enum::name).collect(Collectors.joining(", ")) + " 중 하나여야 합니다"));
    }
}
