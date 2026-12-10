package sportevent083.DANTsportevent083.tournament.dto;

import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.tournament.entity.TournamentRegistration;

import java.time.LocalDateTime;

public record TournamentRegistrationResponse(
        Long id,
        String regCode,
        Long tournamentId,
        String tournamentName,
        Long userId,
        String teamName,
        String captainName,
        String phone,
        String email,
        String category,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        Double fee,
        String note,
        String status,
        String rejectionReason,
        LocalDateTime createdAt,
        Integer memberCount,
        String members,
        LocalDateTime paidAt
) {
    public static TournamentRegistrationResponse from(TournamentRegistration reg, String tournamentName) {
        return new TournamentRegistrationResponse(
                reg.getId(),
                reg.getRegCode(),
                reg.getTournamentId(),
                tournamentName,
                reg.getUserId(),
                reg.getTeamName(),
                reg.getCaptainName(),
                reg.getPhone(),
                reg.getEmail(),
                reg.getCategory(),
                reg.getPaymentMethod(),
                reg.getPaymentStatus(),
                reg.getFee(),
                reg.getNote(),
                reg.getStatus(),
                reg.getRejectionReason(),
                reg.getCreatedAt(),
                reg.getMemberCount() == null ? 1 : reg.getMemberCount(),
                reg.getMembers(),
                reg.getPaidAt()
        );
    }
}
