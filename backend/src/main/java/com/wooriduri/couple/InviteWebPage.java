package com.wooriduri.couple;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/**
 * 초대 안내 웹 페이지 W-01의 HTML (계정 AC-12, 13, 14).
 *
 * <p>템플릿 엔진 없이 {@code resources/web}의 HTML에 값만 채운다. 채우는 값은 모두 HTML 이스케이프한다.
 * 자리 표시({@code {{이름}}})는 한 번에 바꾸므로, 닉네임 안에 자리 표시가 있어도 다시 바뀌지 않는다.
 */
@Component
class InviteWebPage {

    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{(\\w+)}}");
    private static final DateTimeFormatter EXPIRY = DateTimeFormatter.ofPattern("M월 d일 a h:mm", Locale.KOREAN);

    private static final String CLOCK_ICON = "<svg width=\"34\" height=\"34\" viewBox=\"0 0 24 24\" fill=\"none\" "
            + "stroke=\"#5F6368\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\">"
            + "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/></svg>";
    private static final String SLASH_ICON = "<svg width=\"34\" height=\"34\" viewBox=\"0 0 24 24\" fill=\"none\" "
            + "stroke=\"#5F6368\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\">"
            + "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M6 6l12 12\"/></svg>";

    private final String inviteTemplate;
    private final String closedTemplate;
    private final String storesHtml;

    InviteWebPage(@Value("${wooriduri.store.android-url:}") String androidStoreUrl,
            @Value("${wooriduri.store.ios-url:}") String iosStoreUrl) {
        String style = read("web/invite.css");
        this.inviteTemplate = read("web/invite.html").replace("{{style}}", style);
        this.closedTemplate = read("web/invite-closed.html").replace("{{style}}", style);
        this.storesHtml = stores(androidStoreUrl, iosStoreUrl);
    }

    /** 초대 페이지. nonce는 페이지 안 스크립트 하나만 실행되게 하는 값이다(Content-Security-Policy). */
    String invite(InviteWebView view, String nonce) {
        String expiry = EXPIRY.withZone(ZoneId.of(view.timezone())).format(view.expiresAt());
        return fill(inviteTemplate, Map.of(
                "inviter", escape(view.nickname() + "#" + view.tag()),
                "code", escape(view.code()),
                "expiry", escape(expiry),
                "linkToken", escape(view.linkToken()),
                "nonce", escape(nonce),
                "stores", storesHtml));
    }

    /** 만료된 초대(AC-13). 코드를 보이지 않는다. */
    String expired() {
        return fill(closedTemplate, Map.of(
                "icon", CLOCK_ICON,
                "title", "만료된 초대예요",
                "message", "초대는 24시간 동안만 쓸 수 있어요."));
    }

    /** 이미 쓰였거나 무효가 됐거나 없는 초대(AC-14). 코드를 보이지 않는다. */
    String invalid() {
        return fill(closedTemplate, Map.of(
                "icon", SLASH_ICON,
                "title", "쓸 수 없는 초대예요",
                "message", "이미 연결에 쓰였거나 새 초대로 바뀐 링크예요."));
    }

    /** 스토어 주소가 하나도 없으면 "곧 스토어에 올라와요". */
    private static String stores(String androidStoreUrl, String iosStoreUrl) {
        StringBuilder html = new StringBuilder();
        if (!androidStoreUrl.isBlank()) {
            html.append("<a class=\"store\" href=\"").append(escape(androidStoreUrl.strip()))
                    .append("\">Google Play에서 받기</a>\n");
        }
        if (!iosStoreUrl.isBlank()) {
            html.append("<a class=\"store\" href=\"").append(escape(iosStoreUrl.strip()))
                    .append("\">App Store에서 받기</a>\n");
        }
        return html.isEmpty() ? "<div class=\"soon\">곧 스토어에 올라와요</div>" : html.toString();
    }

    private static String fill(String template, Map<String, String> values) {
        Matcher matcher = PLACEHOLDER.matcher(template);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String value = values.get(matcher.group(1));
            if (value == null) {
                throw new IllegalStateException("채울 값이 없는 자리 표시: " + matcher.group());
            }
            matcher.appendReplacement(out, Matcher.quoteReplacement(value));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value, StandardCharsets.UTF_8.name());
    }

    private static String read(String path) {
        try {
            return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(path + "를 읽지 못했다", e);
        }
    }
}
