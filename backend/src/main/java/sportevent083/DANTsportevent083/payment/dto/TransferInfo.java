package sportevent083.DANTsportevent083.payment.dto;

import java.time.LocalDateTime;

/**
 * Everything the customer needs to pay a booking by bank transfer. The amount, content and QR payload are
 * produced on the server from the booking; the page only draws the QR.
 */
public record TransferInfo(
        Long bookingId,
        String bookingCode,
        String seriesCode,
        int bookingCount,
        long amount,
        String bankBin,
        String bankName,
        String accountNo,
        String accountName,
        String content,
        String qrPayload,
        LocalDateTime holdUntil,
        LocalDateTime transferClaimedAt,
        String stage,
        String venueName
) { }
