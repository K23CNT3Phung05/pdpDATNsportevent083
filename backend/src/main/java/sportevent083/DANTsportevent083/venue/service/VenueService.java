package sportevent083.DANTsportevent083.venue.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.dto.VenueCreateRequest;
import sportevent083.DANTsportevent083.venue.dto.VenueResponse;
import sportevent083.DANTsportevent083.venue.dto.VenueUpdateRequest;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class VenueService {

    private final VenueRepository venueRepository;
    private final UserRepository userRepository;

    public VenueService(VenueRepository venueRepository, UserRepository userRepository) {
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
    }

    // 1. Lấy danh sách tất cả các sân đã được duyệt (APPROVED) cho khách hàng xem và đặt sân
    public List<VenueResponse> getApprovedVenues() {
        return venueRepository.findByStatus(VenueStatus.APPROVED)
                .stream()
                .map(VenueResponse::from)
                .collect(Collectors.toList());
    }

    // 2. Xem chi tiết thông tin 1 sân
    public VenueResponse getVenueById(Long id) {
        Venue venue = venueRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + id));
        return VenueResponse.from(venue);
    }

    // 3. Chủ sân (Owner) đăng ký tạo sân mới (Trạng thái mặc định: PENDING)
    @Transactional
    public VenueResponse createVenue(String ownerEmail, VenueCreateRequest request) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản chủ sân."));

        Venue venue = new Venue();
        venue.setName(request.name().trim());
        venue.setAddress(request.address().trim());
        venue.setDescription(request.description() != null ? request.description().trim() : null);
        venue.setPricePerHour(request.pricePerHour());
        venue.setOwnerId(owner.getId());
        venue.setStatus(VenueStatus.PENDING);

        Venue savedVenue = venueRepository.save(venue);
        return VenueResponse.from(savedVenue);
    }

    // 4. Chủ sân cập nhật thông tin sân của mình
    @Transactional
    public VenueResponse updateVenue(Long venueId, String ownerEmail, VenueUpdateRequest request) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));

        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + venueId));

        // Kiểm tra quyền sở hữu sân
        if (!venue.getOwnerId().equals(owner.getId())) {
            throw new SecurityException("Bạn không có quyền chỉnh sửa cơ sở sân này.");
        }

        venue.setName(request.name().trim());
        venue.setAddress(request.address().trim());
        venue.setDescription(request.description() != null ? request.description().trim() : null);
        venue.setPricePerHour(request.pricePerHour());

        // Khi chỉnh sửa thông tin sân, có thể đưa lại trạng thái về PENDING để Admin duyệt lại nếu cần thiết
        // venue.setStatus(VenueStatus.PENDING);

        Venue updatedVenue = venueRepository.save(venue);
        return VenueResponse.from(updatedVenue);
    }

    // 5. Lấy danh sách sân của riêng một chủ sân quản lý
    public List<VenueResponse> getVenuesByOwner(String ownerEmail) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));

        return venueRepository.findByOwnerId(owner.getId())
                .stream()
                .map(VenueResponse::from)
                .collect(Collectors.toList());
    }
}