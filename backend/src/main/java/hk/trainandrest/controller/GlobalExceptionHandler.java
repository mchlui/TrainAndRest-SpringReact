package hk.trainandrest.controller;

import hk.trainandrest.exception.KeysRequiredException;
import hk.trainandrest.exception.UnauthorizedPasscodeException;
import hk.trainandrest.model.ApiDtos.ApiErrorResponse;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(KeysRequiredException.class)
    public ResponseEntity<ApiErrorResponse> handleKeysRequired(KeysRequiredException ex) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new ApiErrorResponse(200, "NEEDS_KEYS", ex.getMessage(), true));
    }

    @ExceptionHandler(UnauthorizedPasscodeException.class)
    public ResponseEntity<ApiErrorResponse> handleUnauthorized(UnauthorizedPasscodeException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .cacheControl(CacheControl.noStore())
                .body(new ApiErrorResponse(401, "PASSCODE_REQUIRED", ex.getMessage(), false));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiErrorResponse> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .cacheControl(CacheControl.noStore())
                .body(new ApiErrorResponse(400, "BAD_REQUEST", ex.getMessage(), false));
    }

    @ExceptionHandler(SecurityException.class)
    public ResponseEntity<ApiErrorResponse> handleSecurityViolation(SecurityException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .cacheControl(CacheControl.noStore())
                .body(new ApiErrorResponse(403, "READ_ONLY_GUARD_BLOCKED", ex.getMessage(), false));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleGeneric(Exception ex) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .cacheControl(CacheControl.noStore())
                .body(new ApiErrorResponse(500, "INTERNAL_ERROR", ex.getMessage(), false));
    }
}
