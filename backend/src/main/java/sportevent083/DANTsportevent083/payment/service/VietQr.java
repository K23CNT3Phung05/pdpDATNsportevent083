package sportevent083.DANTsportevent083.payment.service;

import sportevent083.DANTsportevent083.user.entity.User;

import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * VietQR (NAPAS 247) transfer codes built locally, following the EMVCo merchant-presented QR format every
 * Vietnamese banking app scans. No third-party service is called: the payload carries the receiving bank (BIN),
 * the account number, the exact amount and the transfer content, closed by a CRC-16/CCITT checksum.
 */
public final class VietQr {

    private VietQr() { }

    /** Bank identification numbers (BIN) of common banks, as published by NAPAS. */
    public static final Map<String, String> BANKS = new LinkedHashMap<>();

    static {
        BANKS.put("970436", "Vietcombank");
        BANKS.put("970415", "VietinBank");
        BANKS.put("970418", "BIDV");
        BANKS.put("970405", "Agribank");
        BANKS.put("970422", "MB Bank");
        BANKS.put("970407", "Techcombank");
        BANKS.put("970416", "ACB");
        BANKS.put("970432", "VPBank");
        BANKS.put("970423", "TPBank");
        BANKS.put("970403", "Sacombank");
        BANKS.put("970437", "HDBank");
        BANKS.put("970441", "VIB");
        BANKS.put("970443", "SHB");
        BANKS.put("970431", "Eximbank");
        BANKS.put("970426", "MSB");
        BANKS.put("970448", "OCB");
        BANKS.put("970440", "SeABank");
        BANKS.put("970449", "LPBank");
        BANKS.put("970428", "Nam A Bank");
        BANKS.put("970409", "Bac A Bank");
    }

    public static String bankName(String bin) {
        return bin == null ? null : BANKS.getOrDefault(bin, "Ngân hàng " + bin);
    }

    public static boolean hasBankAccount(User user) {
        return user != null && user.getBankBin() != null && BANKS.containsKey(user.getBankBin())
                && user.getBankAccountNo() != null && !user.getBankAccountNo().isBlank()
                && user.getBankAccountName() != null && !user.getBankAccountName().isBlank();
    }

    /** Checks and cleans an account before it is saved. Returns {bin, accountNo, ACCOUNT NAME}. */
    public static String[] cleanAccount(String bin, String accountNo, String accountName) {
        String b = bin == null ? "" : bin.trim();
        if (!BANKS.containsKey(b)) throw new IllegalArgumentException("Vui lòng chọn ngân hàng trong danh sách.");
        String no = accountNo == null ? "" : accountNo.replaceAll("[\\s.-]", "");
        if (!no.matches("\\d{6,19}")) throw new IllegalArgumentException("Số tài khoản chỉ gồm 6–19 chữ số.");
        String name = ascii(accountName).toUpperCase(Locale.ROOT).replaceAll("[^A-Z ]", "").replaceAll("\\s+", " ").trim();
        if (name.length() < 3 || name.length() > 60) throw new IllegalArgumentException("Tên chủ tài khoản cần 3–60 chữ cái, đúng như trên thẻ ngân hàng.");
        return new String[]{b, no, name};
    }

    /** "1234 5678 9012" → "••••9012" for places where the full number is not needed. */
    public static String mask(String accountNo) {
        if (accountNo == null || accountNo.length() < 4) return accountNo;
        return "••••" + accountNo.substring(accountNo.length() - 4);
    }

    /** Transfer content the owner matches against the bank statement: "SE083 SEAB12CD34". */
    public static String transferContent(String code) {
        String c = code == null ? "" : code.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        return ("SE083 " + c).trim();
    }

    /** The EMVCo string to draw as a QR code. */
    public static String payload(String bin, String accountNo, long amount, String content) {
        String beneficiary = tlv("00", bin) + tlv("01", accountNo);
        String merchant = tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");
        String info = content == null || content.isBlank() ? "" : tlv("62", tlv("08", ascii(content)));
        String body = tlv("00", "01")
                + tlv("01", amount > 0 ? "12" : "11")
                + tlv("38", merchant)
                + tlv("53", "704")
                + (amount > 0 ? tlv("54", Long.toString(amount)) : "")
                + tlv("58", "VN")
                + info
                + "6304";
        return body + crc16(body);
    }

    private static String tlv(String id, String value) {
        int len = value.getBytes(StandardCharsets.UTF_8).length;
        if (len > 99) throw new IllegalArgumentException("QR field too long");
        return id + String.format("%02d", len) + value;
    }

    static String crc16(String data) {
        int crc = 0xFFFF;
        for (byte b : data.getBytes(StandardCharsets.UTF_8)) {
            crc ^= (b & 0xFF) << 8;
            for (int i = 0; i < 8; i++) {
                crc = (crc & 0x8000) != 0 ? (crc << 1) ^ 0x1021 : crc << 1;
                crc &= 0xFFFF;
            }
        }
        return String.format("%04X", crc);
    }

    private static String ascii(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .replaceAll("[^\\x20-\\x7E]", "");
    }
}
