package com.wooriduri.todo.dto;

import com.wooriduri.account.dto.UserSummary;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;

@Schema(name = "Todo")
public record TodoResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) TodoKind kind,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true) LocalDate dueDate,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "만든 사람") UserSummary owner,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "null이면 미완료")
        Instant doneAt,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true,
                description = "완료한 사람 (할 일 AC-6). 미완료면 null")
        UserSummary doneBy,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant createdAt) {
}
