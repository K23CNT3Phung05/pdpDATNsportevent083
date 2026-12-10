package sportevent083.DANTsportevent083.tournament.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;

public record TournamentRegistrationRequest(
        @NotNull(message = "ID giải đấu không được để trống")
        Long tournamentId,

        @NotBlank(message = "Tên đội / VĐV không được để trống")
        @Size(max = 150)
        String teamName,

        @NotBlank(message = "Tên trưởng đoàn không được để trống")
        @Size(max = 120)
        String captainName,

        @NotBlank(message = "Số điện thoại không được để trống")
        @Size(max = 25)
        String phone,

        @Size(max = 150)
        String email,

        @Size(max = 150)
        String category,

        PaymentMethod paymentMethod,

        @Size(max = 500)
        String note,

        Double fee,

        @jakarta.validation.constraints.Min(value = 1, message = "Đội cần ít nhất 1 thành viên")
        @jakarta.validation.constraints.Max(value = 60, message = "Số thành viên tối đa 60")
        Integer memberCount,

        @Size(max = 2000)
        String members
) {
}
