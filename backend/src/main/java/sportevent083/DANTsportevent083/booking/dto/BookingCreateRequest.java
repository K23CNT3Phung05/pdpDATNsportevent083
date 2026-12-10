package sportevent083.DANTsportevent083.booking.dto;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotNull;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record BookingCreateRequest(

        @NotNull(message = "ID cơ sở sân không được để trống")
        Long venueId,

        @NotNull(message = "Ngày đặt sân không được để trống")
        @FutureOrPresent(message = "Ngày đặt sân phải là hôm nay hoặc trong tương lai")
        LocalDate bookingDate,

        LocalTime startTime,

        LocalTime endTime,

        String timeSlot,

        String customerName,

        String customerPhone,

        String customerEmail,

        String note,

        PaymentMethod paymentMethod,

        List<ShopItemRequest> shopItems,

        String voucherCode,

        /** 2..8 to book the same slot every week (lịch cố định); empty or 1 for a single booking. */
        Integer repeatWeeks,

        /** 1-based court inside the venue; empty = the first free court. */
        Integer courtNo
) {
    public BookingCreateRequest(Long venueId, LocalDate bookingDate, LocalTime startTime, LocalTime endTime) {
        this(venueId, bookingDate, startTime, endTime, null, null, null, null, null, PaymentMethod.CASH, List.of(), null, null, null);
    }

    /** The same booking moved to another date, without the one-off extras (voucher, counter items). */
    public BookingCreateRequest onDate(LocalDate date) {
        return new BookingCreateRequest(venueId, date, startTime, endTime, timeSlot, customerName, customerPhone,
                customerEmail, note, paymentMethod, List.of(), null, null, courtNo);
    }

    public record ShopItemRequest(@NotNull Long productId, @NotNull @jakarta.validation.constraints.Min(1) Integer quantity) { }
}
