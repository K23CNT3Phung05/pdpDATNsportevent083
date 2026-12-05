package sportevent083.DANTsportevent083.venue.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VenueReviewRequest(
        @NotNull(message = "Chọn lịch đặt sân đã hoàn tất để đánh giá.")
        Long bookingId,

        @NotNull(message = "Chọn số sao đánh giá.")
        @Min(value = 1, message = "Đánh giá tối thiểu 1 sao.")
        @Max(value = 5, message = "Đánh giá tối đa 5 sao.")
        Integer rating,

        @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự.")
        String comment
) {}

