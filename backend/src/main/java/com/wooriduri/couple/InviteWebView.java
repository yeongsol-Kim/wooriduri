package com.wooriduri.couple;

import java.time.Instant;

/** 초대 안내 웹 페이지(W-01, 계정 AC-12)에 보이는 값. */
record InviteWebView(String nickname, String tag, String code, Instant expiresAt, String timezone, String linkToken) {
}
