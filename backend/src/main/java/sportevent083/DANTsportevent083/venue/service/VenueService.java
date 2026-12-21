package sportevent083.DANTsportevent083.venue.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.dto.VenueCreateRequest;
import sportevent083.DANTsportevent083.venue.dto.VenueResponse;
import sportevent083.DANTsportevent083.venue.dto.VenueUpdateRequest;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Map;
import java.util.stream.Collectors;

// CN: Nghiệp vụ sân: tìm kiếm, khung giờ trống, chủ sân quản lý sân
@Service
public class VenueService {

    private final VenueRepository venueRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final ProductRepository productRepository;

    public VenueService(VenueRepository venueRepository, UserRepository userRepository, BookingRepository bookingRepository, ProductRepository productRepository) {
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
        this.bookingRepository = bookingRepository;
        this.productRepository = productRepository;
    }

    public List<VenueResponse> getApprovedVenues() {
        return getApprovedVenues(null, null, null);
    }

    public List<VenueResponse> getApprovedVenues(String sport, String keyword, String province) {
        Map<Long, User> owners = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        String cleanSport = normalize(sport);
        String cleanKeyword = normalize(keyword);
        String cleanProvince = normalize(province);

        return venueRepository.findByStatus(VenueStatus.APPROVED)
                .stream()
                .filter(Venue::isActive)
                .filter(v -> v.getPricePerHour() != null && v.getPricePerHour() > 0)
                .filter(v -> v.getSlots() != null && !v.getSlots().isBlank())
                .filter(v -> v.getLatitude() != null && v.getLongitude() != null)
                .filter(v -> cleanSport.isEmpty()
                        || normalize(v.getSportName()).contains(cleanSport)
                        || normalize(v.getSportKey()).equals(cleanSport))
                .filter(v -> cleanKeyword.isEmpty()
                        || normalize(v.getName()).contains(cleanKeyword)
                        || normalize(v.getAddress()).contains(cleanKeyword))
                .filter(v -> cleanProvince.isEmpty()
                        || normalize(v.getProvinceName()).contains(cleanProvince)
                        || normalize(v.getAddress()).contains(cleanProvince))
                .map(v -> VenueResponse.from(v, owners.get(v.getOwnerId())))
                .collect(Collectors.toList());
    }

    public VenueResponse getVenueById(Long id) {
        Venue venue = venueRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + id));
        if (venue.getStatus() != VenueStatus.APPROVED) {
            throw new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + id);
        }
        if (!venue.isActive()
                || venue.getPricePerHour() == null || venue.getPricePerHour() <= 0
                || venue.getSlots() == null || venue.getSlots().isBlank()
                || venue.getLatitude() == null || venue.getLongitude() == null) {
            throw new IllegalArgumentException("Cơ sở sân chưa xác minh giá, giờ hoạt động hoặc tọa độ.");
        }
        return VenueResponse.from(venue, userRepository.findById(venue.getOwnerId()).orElse(null));
    }

    /**
     * Court names from the owner's form: "Sân 1, Sân 2" or one per line. Empty means a single court.
     * Names are trimmed, deduplicated and kept short; commas cannot appear inside a name.
     */
    static String cleanCourts(String raw) {
        // Stored explicitly even for one court: a null court list marks venues created before courts existed.
        if (raw == null || raw.isBlank()) return "Sân 1";
        List<String> names = java.util.Arrays.stream(raw.split("[,\\n]"))
                .map(s -> s.trim().replaceAll("\\s+", " ")).filter(s -> !s.isEmpty())
                .map(s -> s.length() > 30 ? s.substring(0, 30) : s).distinct().toList();
        if (names.size() > Venue.MAX_COURTS) throw new IllegalArgumentException("Một cơ sở tối đa " + Venue.MAX_COURTS + " sân con.");
        if (names.size() <= 1) return names.isEmpty() ? "Sân 1" : names.get(0);
        return String.join(",", names);
    }

    private static String cleanPhone(String raw) {
        return sportevent083.DANTsportevent083.common.service.InputRules.phone(raw, "Số điện thoại liên hệ của sân");
    }

    /** A deposit needs somewhere to receive it: the owner's bank account must be set first. */
    private static int checkDeposit(Integer percent, User owner) {
        int p = percent == null ? 0 : Math.max(0, Math.min(100, percent));
        if (p > 0 && !sportevent083.DANTsportevent083.payment.service.VietQr.hasBankAccount(owner)) {
            throw new IllegalArgumentException("Hãy khai báo tài khoản ngân hàng nhận tiền trong Hồ sơ kinh doanh trước khi bật đặt cọc.");
        }
        if (p > 0 && p < 10) throw new IllegalArgumentException("Tiền cọc tối thiểu 10% giá sân (hoặc 0% để thu tại sân).");
        return p;
    }

    /** Removing courts is refused while one of them still has an upcoming booking. */
    private void checkCourtsKeepBookings(Venue venue, String nextCourts) {
        Venue probe = new Venue();
        probe.setCourtNames(nextCourts);
        int nextCount = probe.courtList().size();
        if (nextCount >= venue.courtList().size()) return;
        bookingRepository.findByVenueId(venue.getId()).stream()
                .filter(b -> !b.getBookingDate().isBefore(java.time.LocalDate.now()))
                .filter(b -> b.getStatus() != sportevent083.DANTsportevent083.booking.entity.BookingStatus.CANCELLED
                        && b.getStatus() != sportevent083.DANTsportevent083.booking.entity.BookingStatus.COMPLETED)
                .filter(b -> b.getCourtNo() != null && b.getCourtNo() > nextCount)
                .findFirst()
                .ifPresent(b -> {
                    throw new IllegalStateException(venue.courtName(b.getCourtNo()) + " còn lịch " + b.getBookingCode() + " ngày "
                            + b.getBookingDate() + ". Hãy hủy hoặc chuyển lịch trước khi bớt sân.");
                });
    }

    @Transactional
    // CN: Xu ly chu san them san moi (cho admin duyet)
    public VenueResponse createVenue(String ownerEmail, VenueCreateRequest request) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản chủ sân."));

        Venue venue = new Venue();
        venue.setName(request.name().trim());
        venue.setActive(true);
        venue.setAddress(request.address().trim());
        venue.setDescription(request.description() != null ? request.description().trim() : null);
        venue.setPricePerHour(request.pricePerHour());

        String sportName = (request.sportName() != null && !request.sportName().isBlank())
                ? request.sportName().trim() : "Bóng đá";
        venue.setSportName(sportName);
        venue.setSportKey((request.sportKey() != null && !request.sportKey().isBlank())
                ? request.sportKey().trim().toLowerCase(Locale.ROOT)
                : inferSportKey(sportName));
        venue.setProvinceName(request.provinceName() != null && !request.provinceName().isBlank()
                ? request.provinceName().trim() : inferProvince(request.address()));
        requireLocation(request.latitude(), request.longitude());
        venue.setLatitude(request.latitude());
        venue.setLongitude(request.longitude());
        venue.setImageUrl(request.imageUrl() != null && !request.imageUrl().isBlank()
                ? request.imageUrl().trim() : null);
        venue.setSlots(request.slots() != null && !request.slots().isBlank()
                ? normalizeSlots(request.slots()) : Venue.DEFAULT_SLOTS);
        venue.setAmenities(cleanList(request.amenities()));
        venue.setCourtType(blankToNull(request.courtType()));
        venue.setSurface(blankToNull(request.surface()));
        venue.setCancellationPolicy(blankToNull(request.cancellationPolicy()));
        venue.setCourtNames(cleanCourts(request.courtNames()));
        venue.setContactPhone(cleanPhone(request.contactPhone()));
        venue.setDepositPercent(checkDeposit(request.depositPercent(), owner));
        venue.setAcceptsPlatformVouchers(Boolean.TRUE.equals(request.acceptsPlatformVouchers()));

        venue.setOwnerId(owner.getId());
        // Owners are vetted once when an admin approves their partner request, so their venues go live
        // right away. Admins can still hide a venue that breaks the rules (AdminVenueService).
        venue.setStatus(VenueStatus.APPROVED);

        Venue savedVenue = venueRepository.save(venue);
        return VenueResponse.from(savedVenue, owner);
    }

    /**
     * A venue is listed only with a map position (customers search by distance and get directions), so the pin is
     * required and must fall inside Vietnam's mainland bounding box.
     */
    private static void requireLocation(Double lat, Double lng) {
        if (lat == null || lng == null) {
            throw new IllegalArgumentException("Vui lòng ghim vị trí sân trên bản đồ để khách tìm đường.");
        }
        if (lat < 8.0 || lat > 23.5 || lng < 102.0 || lng > 110.0) {
            throw new IllegalArgumentException("Vị trí đã ghim nằm ngoài Việt Nam. Vui lòng ghim lại đúng vị trí sân.");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** "Bãi xe, Wifi ,, Phòng tắm" → "Bãi xe,Wifi,Phòng tắm" (deduplicated, at most 12 items). */
    private static String cleanList(String value) {
        if (value == null || value.isBlank()) return null;
        String joined = java.util.Arrays.stream(value.split("[,\\n]"))
                .map(String::trim).filter(s -> !s.isEmpty()).distinct().limit(12)
                .collect(java.util.stream.Collectors.joining(","));
        return joined.isEmpty() ? null : joined;
    }

    @Transactional
    // CN: Xu ly chu san sua san
    public VenueResponse updateVenue(Long venueId, String ownerEmail, VenueUpdateRequest request) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));

        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + venueId));

        if (!venue.getOwnerId().equals(owner.getId()) && owner.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền chỉnh sửa cơ sở sân này.");
        }

        String nextName = request.name().trim();
        String nextAddress = request.address().trim();
        String nextSlots = request.slots() != null ? normalizeSlots(request.slots()) : venue.getSlots();
        // A venue an admin hid (REJECTED) goes back to review after the owner fixes it; normal edits stay live.
        boolean requiresReview = venue.getStatus() == VenueStatus.REJECTED && owner.getRole() != UserRole.ADMIN;

        venue.setName(nextName);
        venue.setActive(true);
        venue.setAddress(nextAddress);
        venue.setDescription(request.description() != null ? request.description().trim() : null);
        venue.setPricePerHour(request.pricePerHour());

        if (request.sportName() != null && !request.sportName().isBlank()) {
            venue.setSportName(request.sportName().trim());
            venue.setSportKey((request.sportKey() != null && !request.sportKey().isBlank())
                    ? request.sportKey().trim().toLowerCase(Locale.ROOT)
                    : inferSportKey(request.sportName()));
        }
        if (request.provinceName() != null && !request.provinceName().isBlank()) {
            venue.setProvinceName(request.provinceName().trim());
        }
        requireLocation(request.latitude() != null ? request.latitude() : venue.getLatitude(),
                request.longitude() != null ? request.longitude() : venue.getLongitude());
        if (request.latitude() != null) venue.setLatitude(request.latitude());
        if (request.longitude() != null) venue.setLongitude(request.longitude());
        if (request.imageUrl() != null) venue.setImageUrl(request.imageUrl().isBlank() ? null : request.imageUrl().trim());
        if (request.slots() != null) venue.setSlots(nextSlots);
        if (request.amenities() != null) venue.setAmenities(cleanList(request.amenities()));
        if (request.courtType() != null) venue.setCourtType(blankToNull(request.courtType()));
        if (request.surface() != null) venue.setSurface(blankToNull(request.surface()));
        if (request.cancellationPolicy() != null) venue.setCancellationPolicy(blankToNull(request.cancellationPolicy()));
        if (request.courtNames() != null) {
            String nextCourts = cleanCourts(request.courtNames());
            checkCourtsKeepBookings(venue, nextCourts);
            venue.setCourtNames(nextCourts);
        }
        if (request.contactPhone() != null) venue.setContactPhone(cleanPhone(request.contactPhone()));
        // The deposit is checked against the venue owner's bank account, also when an admin edits the venue.
        User venueOwner = venue.getOwnerId().equals(owner.getId()) ? owner : userRepository.findById(venue.getOwnerId()).orElse(null);
        if (request.depositPercent() != null) venue.setDepositPercent(checkDeposit(request.depositPercent(), venueOwner));
        if (request.acceptsPlatformVouchers() != null) venue.setAcceptsPlatformVouchers(request.acceptsPlatformVouchers());

        if (requiresReview) {
            venue.setStatus(VenueStatus.PENDING);
            venue.setRejectionReason(null);
        }

        Venue updatedVenue = venueRepository.save(venue);
        return VenueResponse.from(updatedVenue, venueOwner);
    }

    @Transactional
    public void deleteVenue(Long venueId, String requesterEmail) {
        User requester = userRepository.findByEmailIgnoreCase(requesterEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + venueId));

        if (!venue.getOwnerId().equals(requester.getId()) && requester.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền xóa cơ sở sân này.");
        }
        boolean hasUpcomingBooking = bookingRepository.findByVenueId(venueId).stream().anyMatch(booking ->
                !booking.getBookingDate().isBefore(java.time.LocalDate.now())
                        && booking.getStatus() != sportevent083.DANTsportevent083.booking.entity.BookingStatus.CANCELLED
                        && booking.getStatus() != sportevent083.DANTsportevent083.booking.entity.BookingStatus.COMPLETED);
        if (hasUpcomingBooking) {
            throw new IllegalStateException("Sân còn lịch sắp tới hoặc đang chờ. Hãy xử lý/hủy các lịch này trước khi lưu trữ sân.");
        }
        productRepository.findByVenueId(venueId).forEach(product -> {
            product.setActive(false);
            productRepository.save(product);
        });
        venue.setActive(false);
        venueRepository.save(venue);
    }

    public List<VenueResponse> getVenuesByOwner(String ownerEmail) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));

        return venueRepository.findByOwnerId(owner.getId())
                .stream()
                .map(v -> VenueResponse.from(v, owner))
                .collect(Collectors.toList());
    }

    private String inferSportKey(String sportName) {
        String s = normalize(sportName);
        if (s.contains("cau long")) return "badminton";
        if (s.contains("pickleball")) return "pickleball";
        if (s.contains("tennis")) return "tennis";
        if (s.contains("bong ro")) return "basketball";
        if (s.contains("bong chuyen")) return "volleyball";
        if (s.contains("boi")) return "swimming";
        if (s.contains("bi a") || s.contains("billiard")) return "billiards";
        if (s.contains("bong da") || s.contains("futsal")) return "football";
        return s.replace(' ', '-');
    }

    private String inferProvince(String address) {
        String a = normalize(address);
        if (a.contains("ho chi minh") || a.contains("hcm") || a.contains("thu duc") || a.contains("binh duong")) return "TP. Hồ Chí Minh";
        if (a.contains("ha noi")) return "Hà Nội";
        if (a.contains("da nang")) return "Đà Nẵng";
        if (a.contains("can tho")) return "Cần Thơ";
        if (a.contains("hai phong")) return "Hải Phòng";
        if (a.contains("hue")) return "Huế";
        return "";
    }

    private String normalize(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private String normalizeSlots(String rawSlots) {
        if (rawSlots == null || rawSlots.isBlank()) return "";
        DateTimeFormatter format = DateTimeFormatter.ofPattern("HH:mm");
        List<String> normalized = new ArrayList<>();
        List<LocalTime[]> intervals = new ArrayList<>();
        for (String raw : rawSlots.split("[,\\n]+")) {
            String[] parts = raw.trim().split("\\s*-\\s*");
            if (parts.length != 2) throw new IllegalArgumentException("Khung giờ không hợp lệ. Dùng dạng HH:mm - HH:mm, ví dụ 06:00 - 07:30.");
            try {
                LocalTime start = LocalTime.parse(parts[0].trim(), format);
                LocalTime end = LocalTime.parse(parts[1].trim(), format);
                if (!start.isBefore(end)) throw new IllegalArgumentException("Giờ kết thúc phải sau giờ bắt đầu.");
                if (intervals.stream().anyMatch(existing -> start.isBefore(existing[1]) && end.isAfter(existing[0]))) {
                    throw new IllegalArgumentException("Các khung giờ không được chồng lấn.");
                }
                intervals.add(new LocalTime[]{start, end});
                normalized.add(start.format(format) + " - " + end.format(format));
            } catch (DateTimeParseException e) {
                throw new IllegalArgumentException("Giờ không hợp lệ. Dùng định dạng 24 giờ HH:mm.");
            }
        }
        String result = String.join(",", normalized);
        if (result.length() > 500) throw new IllegalArgumentException("Danh sách khung giờ quá dài.");
        return result;
    }
}
