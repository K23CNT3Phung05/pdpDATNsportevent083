package sportevent083.DANTsportevent083.booking.dto;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.time.LocalTime;

public record BookingCreateRequest(

        @NotNull(message = "ID cơ sở sân không được để trống")
        Long venueId,

        @NotNull(message = "Ngày đặt sân không được để trống")
        @FutureOrPresent(message = "Ngày đặt sân phải là hôm nay hoặc trong tương lai")
        LocalDate bookingDate,

        @NotNull(message = "Giờ bắt đầu không được để trống")
        LocalTime startTime,

        @NotNull(message = "Giờ kết thúc không được để trống")
        LocalTime endTime
) {
}