package hk.trainandrest.exception;

public class KeysRequiredException extends RuntimeException {
    public KeysRequiredException(String message) {
        super(message);
    }
}
