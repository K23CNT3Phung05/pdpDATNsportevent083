package sportevent083.DANTsportevent083.common.service;

import java.util.regex.Pattern;

// CN: Kiem tra du lieu nhap o may chu: so dien thoai dung dinh dang, ho ten chi co chu
/**
 * The same checks the pages make, repeated on the server so a request sent by hand cannot store
 * "04krrw" as a phone number or "abc123" as a person's name.
 */
public final class InputRules {

    private static final Pattern PHONE = Pattern.compile("^(0\\d{9,10}|\\+84\\d{9,10})$");
    private static final Pattern NAME = Pattern.compile("^[\\p{L}\\p{M} .'-]+$");

    private InputRules() { }

    /** A Vietnamese phone number without spaces, dots or dashes; null when left empty. */
    public static String phone(String raw, String label) {
        if (raw == null || raw.isBlank()) return null;
        String p = raw.replaceAll("[\\s.()-]", "");
        if (!PHONE.matcher(p).matches()) {
            throw new IllegalArgumentException(label + " không hợp lệ: cần 10–11 chữ số, bắt đầu bằng 0.");
        }
        return p;
    }

    /** Same as {@link #phone}, but the number must be given. */
    public static String requirePhone(String raw, String label) {
        String p = phone(raw, label);
        if (p == null) throw new IllegalArgumentException("Vui lòng nhập " + label.toLowerCase() + ".");
        return p;
    }

    /** A person's name: letters and spaces only, 2 to 120 characters; null when left empty. */
    public static String personName(String raw, String label) {
        if (raw == null || raw.isBlank()) return null;
        String n = raw.trim().replaceAll("\\s+", " ");
        long letters = n.codePoints().filter(Character::isLetter).count();
        if (n.length() > 120 || letters < 2 || !NAME.matcher(n).matches()) {
            throw new IllegalArgumentException(label + " chỉ gồm chữ cái và khoảng trắng (2–120 ký tự), không có số hay ký hiệu.");
        }
        return n;
    }
}
