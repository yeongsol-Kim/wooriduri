package com.wooriduri.todo.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;

public record CreateTodoRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "앞뒤 공백을 뺀 1~50자") String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) TodoKind kind,
        @Schema(nullable = true) LocalDate dueDate) {
}
