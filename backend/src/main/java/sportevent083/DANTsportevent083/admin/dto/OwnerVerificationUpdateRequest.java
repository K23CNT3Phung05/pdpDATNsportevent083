package sportevent083.DANTsportevent083.admin.dto;

import sportevent083.DANTsportevent083.user.entity.OwnerVerificationStatus;

public record OwnerVerificationUpdateRequest(
        OwnerVerificationStatus status,
        String note
) {
}
