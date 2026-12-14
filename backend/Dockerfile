# API 서버 이미지 (ADR-0007).
# 맥(arm64)에서 만든 jar를 그대로 넣는다. 이미지 안에서 빌드하지 않으므로 linux/amd64 이미지도 에뮬레이션 없이 빨리 만들어진다.
# 만드는 방법은 deploy/deploy.sh를 본다.
FROM eclipse-temurin:21-jre

RUN groupadd --system app && useradd --system --gid app app
WORKDIR /app

ARG JAR_FILE
COPY ${JAR_FILE} app.jar

USER app
EXPOSE 8080
# 컨테이너 메모리 한도의 75%를 힙으로 쓴다(compose.yml의 mem_limit)
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
