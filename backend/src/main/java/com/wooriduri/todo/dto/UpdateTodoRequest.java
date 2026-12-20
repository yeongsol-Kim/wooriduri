package com.wooriduri.todo.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;

/** 제목과 마감일을 함께 바꾼다. 마감일이 없거나 null이면 마감일을 없앤다. 종류는 바꿀 수 없다(계약). */
public record UpdateTodoRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "앞뒤 공백을 뺀 1~50자") String title,
        @Schema(nullable = true) LocalDate dueDate) {
}
