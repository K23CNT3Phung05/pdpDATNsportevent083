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

        List<ShopItemRequest> shopItems
) {
    public BookingCreateRequest(Long venueId, LocalDate bookingDate, LocalTime startTime, LocalTime endTime) {
        this(venueId, bookingDate, startTime, endTime, null, null, null, null, null, PaymentMethod.CASH, List.of());
    }

    public record ShopItemRequest(@NotNull Long productId, @NotNull @jakarta.validation.constraints.Min(1) Integer quantity) { }
}
