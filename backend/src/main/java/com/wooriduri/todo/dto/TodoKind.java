package com.wooriduri.todo.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/** PERSONAL은 개인 할 일(개인 데이터, 나만 봄), COUPLE은 우리 할 일(커플 데이터). */
@Schema(description = "PERSONAL은 개인 할 일(나만 봄), COUPLE은 우리 할 일")
public enum TodoKind {
    PERSONAL,
    COUPLE
}
