package sportevent083.DANTsportevent083.admin.dto;

import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.entity.OwnerVerificationStatus;

public class AdminUserResponseDTO {
    private Long id;
    private String email;
    private String fullName;
    private String phone;
    private UserRole role;
    private UserStatus status;
    private String businessName;
    private String businessAddress;
    private String taxCode;
    private OwnerVerificationStatus ownerVerificationStatus;
    private String ownerVerificationNote;

    public AdminUserResponseDTO() {}

    public AdminUserResponseDTO(Long id, String email, String fullName, String phone, UserRole role, UserStatus status,
                                String businessName, String businessAddress, String taxCode,
                                OwnerVerificationStatus ownerVerificationStatus, String ownerVerificationNote) {
        this.id = id;
        this.email = email;
        this.fullName = fullName;
        this.phone = phone;
        this.role = role;
        this.status = status;
        this.businessName = businessName;
        this.businessAddress = businessAddress;
        this.taxCode = taxCode;
        this.ownerVerificationStatus = ownerVerificationStatus;
        this.ownerVerificationNote = ownerVerificationNote;
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public UserRole getRole() { return role; }
    public void setRole(UserRole role) { this.role = role; }

    public UserStatus getStatus() { return status; }
    public void setStatus(UserStatus status) { this.status = status; }

    public String getBusinessName() { return businessName; }
    public void setBusinessName(String businessName) { this.businessName = businessName; }

    public String getBusinessAddress() { return businessAddress; }
    public void setBusinessAddress(String businessAddress) { this.businessAddress = businessAddress; }

    public String getTaxCode() { return taxCode; }
    public void setTaxCode(String taxCode) { this.taxCode = taxCode; }

    public OwnerVerificationStatus getOwnerVerificationStatus() { return ownerVerificationStatus; }
    public void setOwnerVerificationStatus(OwnerVerificationStatus ownerVerificationStatus) { this.ownerVerificationStatus = ownerVerificationStatus; }

    public String getOwnerVerificationNote() { return ownerVerificationNote; }
    public void setOwnerVerificationNote(String ownerVerificationNote) { this.ownerVerificationNote = ownerVerificationNote; }
}
