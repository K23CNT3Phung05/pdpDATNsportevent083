package sportevent083.DANTsportevent083.user.dto;

import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.entity.OwnerVerificationStatus;

import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String fullName,
        String email,
        String phone,
        UserRole role,
        UserStatus status,
        String businessName,
        String businessAddress,
        OwnerVerificationStatus ownerVerificationStatus,
        String ownerVerificationNote,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        String bankBin,
        String bankName,
        String bankAccountNo,
        String bankAccountName,
        boolean googleLinked
) {

    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole(),
                user.getStatus(),
                user.getBusinessName(),
                user.getBusinessAddress(),
                user.getOwnerVerificationStatus() != null ? user.getOwnerVerificationStatus() : OwnerVerificationStatus.NOT_SUBMITTED,
                user.getOwnerVerificationNote(),
                user.getCreatedAt(),
                user.getUpdatedAt(),
                user.getBankBin(),
                sportevent083.DANTsportevent083.payment.service.VietQr.bankName(user.getBankBin()),
                user.getBankAccountNo(),
                user.getBankAccountName(),
                user.getGoogleId() != null
        );
    }
}
