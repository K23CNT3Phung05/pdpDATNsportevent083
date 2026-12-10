package sportevent083.DANTsportevent083.auth.dto;

/**
 * demoCode is only filled when app.auth.reset.expose-code=true (local demo without a mail server).
 */
public record ForgotPasswordResponse(String message, int expiresInMinutes, String demoCode) {
}
