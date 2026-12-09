package hk.trainandrest.exception;

public class UnauthorizedPasscodeException extends RuntimeException {
    public UnauthorizedPasscodeException(String message) {
        super(message);
    }
}
