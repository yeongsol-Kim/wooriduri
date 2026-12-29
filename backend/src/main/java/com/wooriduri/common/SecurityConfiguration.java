package com.wooriduri.common;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;

import tools.jackson.databind.json.JsonMapper;

/**
 * 인증 규칙. 토큰이 없거나 만료·무효면 401 Problem(UNAUTHORIZED)을 준다(아키텍처 4장 검사 순서 1).
 */
@Configuration(proxyBeanMethods = false)
public class SecurityConfiguration {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, JsonMapper jsonMapper) throws Exception {
        AuthenticationEntryPoint unauthorized = (request, response, exception) -> {
            Problem problem = Problem.of(ErrorCode.UNAUTHORIZED, "인증이 필요합니다");
            response.setStatus(problem.status());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write(jsonMapper.writeValueAsString(problem));
        };

        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/auth/guest", "/auth/refresh", "/auth/social").permitAll()
                        // 초대 안내 웹 페이지(계정 AC-12). 앱이 없는 사람이 로그인 없이 연다
                        .requestMatchers(HttpMethod.GET, "/i/*").permitAll()
                        // 초대 링크가 앱을 바로 열게 하는 파일(계정 AC-11). 휴대폰이 로그인 없이 읽는다
                        .requestMatchers(HttpMethod.GET, "/.well-known/apple-app-site-association",
                                "/.well-known/assetlinks.json").permitAll()
                        // 약관(계정 AC-29)과 웹 탈퇴 안내(계정 AC-32). 스토어와 앱이 로그인 없이 연다
                        .requestMatchers(HttpMethod.GET, "/terms", "/privacy", "/delete-account").permitAll()
                        .requestMatchers("/actuator/health", "/v3/api-docs", "/v3/api-docs/**", "/error").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(resourceServer -> resourceServer
                        .jwt(Customizer.withDefaults())
                        .authenticationEntryPoint(unauthorized))
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(unauthorized));
        return http.build();
    }
}
