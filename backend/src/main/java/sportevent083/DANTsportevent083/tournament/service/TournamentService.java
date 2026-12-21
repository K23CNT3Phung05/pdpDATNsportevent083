package sportevent083.DANTsportevent083.tournament.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.match.entity.MatchEntity;
import sportevent083.DANTsportevent083.match.repository.MatchRepository;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.tournament.dto.*;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentRegistration;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRegistrationRepository;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;

import java.util.*;
import java.util.stream.Collectors;
import java.time.LocalDate;

// CN: Nghiệp vụ giải đấu và đăng ký đội
@Service
public class TournamentService {

    private static final List<TournamentStatus> PUBLIC_STATUSES = List.of(
            TournamentStatus.OPEN,
            TournamentStatus.APPROVED,
            TournamentStatus.UPCOMING,
            TournamentStatus.ONGOING,
            TournamentStatus.COMPLETED
    );

    private final TournamentRepository tournamentRepository;
    private final TournamentRegistrationRepository registrationRepository;
    private final MatchRepository matchRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public TournamentService(
            TournamentRepository tournamentRepository,
            TournamentRegistrationRepository registrationRepository,
            MatchRepository matchRepository,
            UserRepository userRepository,
            NotificationService notificationService) {
        this.tournamentRepository = tournamentRepository;
        this.registrationRepository = registrationRepository;
        this.matchRepository = matchRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    public List<TournamentResponse> getApprovedTournaments() {
        Map<Long, String> userNames = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

        return tournamentRepository.findByStatusIn(PUBLIC_STATUSES)
                .stream()
                .map(t -> toFullResponse(t, userNames.get(t.getOrganizerId())))
                .collect(Collectors.toList());
    }

    public TournamentResponse getTournamentById(Long id) {
        Tournament tournament = tournamentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + id));
        if (!PUBLIC_STATUSES.contains(tournament.getStatus())) {
            throw new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + id);
        }
        String creatorName = userRepository.findById(tournament.getOrganizerId())
                .map(User::getFullName)
                .orElse(null);
        return toFullResponse(tournament, creatorName);
    }

    @Transactional
    public TournamentResponse createTournament(String organizerEmail, TournamentCreateRequest request) {
        User organizer = userRepository.findByEmailIgnoreCase(organizerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản nhà tổ chức."));

        if (request.endDate().isBefore(request.startDate())) {
            throw new IllegalArgumentException("Ngày kết thúc giải đấu phải sau hoặc trùng với ngày bắt đầu.");
        }

        Tournament tournament = new Tournament();
        tournament.setName(request.name().trim());
        tournament.setDescription(request.description() != null ? request.description().trim() : null);
        tournament.setOrganizerId(organizer.getId());
        tournament.setStartDate(request.startDate());
        tournament.setEndDate(request.endDate());
        tournament.setMaxTeams(request.maxTeams());
        tournament.setSport(request.sport() != null && !request.sport().isBlank() ? request.sport().trim() : "Bóng đá");
        tournament.setLocation(request.location() != null && !request.location().isBlank() ? request.location().trim() : "Sân vận động trung tâm");
        setPin(tournament, request);
        tournament.setFee(request.fee() != null ? request.fee() : 0.0);
        tournament.setCategories(request.categories() != null && !request.categories().isBlank() ? request.categories().trim() : "Hạng mục chung");
        tournament.setRules(request.rules() != null ? request.rules().trim() : null);
        tournament.setPrizes(request.prizes() != null ? request.prizes().trim() : null);
        tournament.setImageUrl(request.imageUrl() != null && !request.imageUrl().isBlank() ? request.imageUrl().trim() : null);

        // Organizers are vetted when their partner request is approved, so their tournaments open at once.
        tournament.setStatus(TournamentStatus.OPEN);

        Tournament savedTournament = tournamentRepository.save(tournament);
        return toFullResponse(savedTournament, organizer.getFullName());
    }

    /** A pin needs both coordinates; one without the other is a broken form, not a location. */
    private static void setPin(Tournament tournament, TournamentCreateRequest request) {
        if ((request.latitude() == null) != (request.longitude() == null)) {
            throw new IllegalArgumentException("Vị trí sân thi đấu cần đủ vĩ độ và kinh độ.");
        }
        tournament.setLatitude(request.latitude());
        tournament.setLongitude(request.longitude());
    }

    @Transactional
    public TournamentResponse updateTournament(Long id, String requesterEmail, TournamentCreateRequest request) {
        User requester = userRepository.findByEmailIgnoreCase(requesterEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        Tournament tournament = tournamentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + id));

        if (!tournament.getOrganizerId().equals(requester.getId()) && requester.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền chỉnh sửa giải đấu này.");
        }

        if (request.endDate().isBefore(request.startDate())) {
            throw new IllegalArgumentException("Ngày kết thúc giải đấu phải sau hoặc trùng với ngày bắt đầu.");
        }

        tournament.setName(request.name().trim());
        tournament.setDescription(request.description() != null ? request.description().trim() : null);
        tournament.setStartDate(request.startDate());
        tournament.setEndDate(request.endDate());
        tournament.setMaxTeams(request.maxTeams());
        if (request.sport() != null && !request.sport().isBlank()) tournament.setSport(request.sport().trim());
        if (request.location() != null && !request.location().isBlank()) tournament.setLocation(request.location().trim());
        if (request.latitude() != null || request.longitude() != null) setPin(tournament, request);
        if (request.fee() != null) tournament.setFee(request.fee());
        if (request.categories() != null && !request.categories().isBlank()) tournament.setCategories(request.categories().trim());
        if (request.rules() != null) tournament.setRules(request.rules().trim());
        if (request.prizes() != null) tournament.setPrizes(request.prizes().trim());
        if (request.imageUrl() != null) tournament.setImageUrl(request.imageUrl().isBlank() ? null : request.imageUrl().trim());
        // Organizers run their own event lifecycle; review states stay with the admin.
        if (request.status() != null && request.status() != tournament.getStatus()) {
            boolean organizerState = List.of(TournamentStatus.OPEN, TournamentStatus.UPCOMING, TournamentStatus.ONGOING,
                    TournamentStatus.COMPLETED, TournamentStatus.CANCELLED).contains(request.status());
            if (!organizerState && requester.getRole() != UserRole.ADMIN) {
                throw new SecurityException("Trạng thái này do quản trị viên xử lý.");
            }
            tournament.setStatus(request.status());
        }
        return toFullResponse(tournamentRepository.save(tournament), requester.getFullName());
    }

    /** Publishes the podium. The champion is required; publishing also closes the event as COMPLETED. */
    @Transactional
    public TournamentResponse saveAwards(Long id, String requesterEmail, TournamentResponse.Awards awards, boolean complete) {
        User requester = userRepository.findByEmailIgnoreCase(requesterEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        Tournament tournament = tournamentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + id));
        if (!tournament.getOrganizerId().equals(requester.getId()) && requester.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn chỉ tổng kết được giải do mình tổ chức.");
        }
        if (tournament.getStatus() == TournamentStatus.CANCELLED) {
            throw new IllegalStateException("Giải đã hủy, không thể công bố kết quả.");
        }
        if (awards == null || awards.champion() == null || awards.champion().isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập đội vô địch.");
        }
        if (tournament.getStartDate().isAfter(LocalDate.now())) {
            throw new IllegalStateException("Giải chưa bắt đầu, chưa thể công bố kết quả.");
        }
        tournament.setChampion(cut(awards.champion(), 150));
        tournament.setRunnerUp(cut(awards.runnerUp(), 150));
        tournament.setThirdPlace(cut(awards.thirdPlace(), 150));
        tournament.setTopScorer(cut(awards.topScorer(), 150));
        tournament.setBestPlayer(cut(awards.bestPlayer(), 150));
        tournament.setAwardNote(cut(awards.note(), 1000));
        if (complete) tournament.setStatus(TournamentStatus.COMPLETED);
        Tournament saved = tournamentRepository.save(tournament);

        String message = "Giải " + saved.getName() + " đã công bố kết quả: vô địch " + saved.getChampion() + ".";
        registrationRepository.findByTournamentIdOrderByCreatedAtDesc(saved.getId()).stream()
                .map(TournamentRegistration::getUserId).filter(java.util.Objects::nonNull).distinct()
                .forEach(uid -> notificationService.notifyUser(uid, "Kết quả giải " + saved.getName(), message, "TOURNAMENT"));
        return toFullResponse(saved, requester.getFullName());
    }

    private static String cut(String v, int max) {
        if (v == null || v.isBlank()) return null;
        String t = v.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }

    public List<TournamentResponse> getMyTournaments(String organizerEmail) {
        User organizer = userRepository.findByEmailIgnoreCase(organizerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));

        return tournamentRepository.findByOrganizerId(organizer.getId())
                .stream()
                .map(t -> toFullResponse(t, organizer.getFullName()))
                .collect(Collectors.toList());
    }

    @Transactional
    // CN: Xu ly dang ky giai: kiem tra giai mo, so doi toi da, tao dang ky
    public TournamentRegistrationResponse registerTeam(String userEmail, TournamentRegistrationRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Tournament tournament = tournamentRepository.findById(request.tournamentId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + request.tournamentId()));

        if (tournament.getStatus() != TournamentStatus.OPEN && tournament.getStatus() != TournamentStatus.APPROVED) {
            throw new IllegalStateException("Giải đấu hiện không ở trạng thái mở đăng ký.");
        }
        if (tournament.getStartDate().isBefore(LocalDate.now())) {
            throw new IllegalStateException("Giải đấu đã bắt đầu, không thể nhận thêm đăng ký.");
        }

        long activeCount = registrationRepository.countByTournamentIdAndStatusNot(tournament.getId(), "REJECTED");
        if (activeCount >= tournament.getMaxTeams()) {
            throw new IllegalStateException("Giải đấu đã đủ số lượng đội tối đa (" + tournament.getMaxTeams() + " đội).");
        }

        if (registrationRepository.existsByTournamentIdAndTeamNameIgnoreCaseAndStatusNot(
                tournament.getId(), request.teamName().trim(), "REJECTED")) {
            throw new IllegalStateException("Tên đội '" + request.teamName().trim() + "' đã đăng ký giải đấu này.");
        }

        PaymentMethod method = request.paymentMethod() != null ? request.paymentMethod() : PaymentMethod.CASH;
        if (method == PaymentMethod.VNPAY || method == PaymentMethod.MOMO) {
            throw new IllegalStateException("Cổng thanh toán trực tuyến chưa được cấu hình. Vui lòng chọn tiền mặt hoặc chuyển khoản.");
        }
        double fee = tournament.getFee() != null ? tournament.getFee() : (request.fee() != null ? request.fee() : 0.0);

        TournamentRegistration reg = new TournamentRegistration();
        reg.setRegCode("TOUR-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        reg.setTournamentId(tournament.getId());
        reg.setUserId(user.getId());
        reg.setTeamName(request.teamName().trim());
        String captain = sportevent083.DANTsportevent083.common.service.InputRules.personName(request.captainName(), "Tên trưởng đoàn");
        if (captain == null) throw new IllegalArgumentException("Vui lòng nhập tên trưởng đoàn.");
        reg.setCaptainName(captain);
        reg.setPhone(sportevent083.DANTsportevent083.common.service.InputRules.requirePhone(request.phone(), "Số điện thoại trưởng đoàn"));
        reg.setEmail(request.email() != null && !request.email().isBlank() ? request.email().trim() : user.getEmail());
        reg.setCategory(request.category() != null && !request.category().isBlank() ? request.category().trim() : "Hạng mục chung");
        reg.setPaymentMethod(method);
        reg.setPaymentStatus(fee <= 0 ? PaymentStatus.SUCCESS : PaymentStatus.PENDING);
        reg.setFee(fee);
        reg.setNote(request.note() != null ? request.note().trim() : null);
        String roster = request.members() == null ? "" : request.members().trim();
        long listed = roster.isEmpty() ? 0 : roster.lines().filter(l -> !l.isBlank()).count();
        int count = request.memberCount() != null ? request.memberCount() : (int) Math.max(1, listed);
        reg.setMemberCount(Math.max(count, (int) listed));
        reg.setMembers(roster.isEmpty() ? null : roster);
        if (fee <= 0) reg.setPaidAt(java.time.LocalDateTime.now());
        reg.setStatus("PENDING");

        TournamentRegistration saved = registrationRepository.save(reg);
        notificationService.notifyUser(tournament.getOrganizerId(), "Đội mới đăng ký", request.teamName().trim() + " vừa đăng ký tham gia " + tournament.getName() + ".", "TOURNAMENT");
        return TournamentRegistrationResponse.from(saved, tournament.getName());
    }

    /**
     * The team's captain withdraws before the list is locked. The registration is removed, so the slot and the team name
     * free up for others. Once the fee is paid or the team is in the fixtures, only the organizer can sort it out.
     */
    @Transactional
    public void withdrawRegistration(Long regId, String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        TournamentRegistration reg = registrationRepository.findById(regId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn đăng ký."));
        if (!reg.getUserId().equals(user.getId())) throw new SecurityException("Bạn chỉ rút được đăng ký của đội mình.");
        Tournament tournament = tournamentRepository.findById(reg.getTournamentId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu liên quan."));
        if ("REJECTED".equalsIgnoreCase(reg.getStatus())) throw new IllegalStateException("Đăng ký này đã bị từ chối, không cần rút.");
        // Withdrawing on the day leaves a hole in the draw nobody can fill: it must be done by the day before.
        if ((tournament.getStatus() != TournamentStatus.OPEN && tournament.getStatus() != TournamentStatus.APPROVED)
                || !tournament.getStartDate().isAfter(LocalDate.now())) {
            throw new IllegalStateException("Chỉ rút đăng ký được trước ngày khai mạc và khi giải chưa chốt danh sách. Vui lòng liên hệ ban tổ chức.");
        }
        if (reg.getFee() != null && reg.getFee() > 0 && reg.getPaymentStatus() == PaymentStatus.SUCCESS) {
            throw new IllegalStateException("Đội đã đóng lệ phí. Vui lòng liên hệ ban tổ chức để rút và hoàn lệ phí.");
        }
        String team = reg.getTeamName();
        boolean scheduled = matchRepository.findByTournamentIdOrderByMatchTimeAsc(tournament.getId()).stream()
                .anyMatch(m -> team.equalsIgnoreCase(m.getTeam1Name()) || team.equalsIgnoreCase(m.getTeam2Name()));
        if (scheduled) throw new IllegalStateException("Đội đã có trong lịch thi đấu. Vui lòng liên hệ ban tổ chức.");
        registrationRepository.delete(reg);
        notificationService.notifyUser(tournament.getOrganizerId(), "Đội rút đăng ký",
                team + " (" + reg.getRegCode() + ") đã rút khỏi " + tournament.getName() + ".", "TOURNAMENT");
    }

    public List<TournamentRegistrationResponse> getMyRegistrations(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Map<Long, String> tournamentNames = tournamentRepository.findAll().stream()
                .collect(Collectors.toMap(Tournament::getId, Tournament::getName, (a, b) -> a));

        return registrationRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(r -> TournamentRegistrationResponse.from(r, tournamentNames.getOrDefault(r.getTournamentId(), "Giải đấu")))
                .toList();
    }

    public List<TournamentRegistrationResponse> getRegistrationsByTournament(Long tournamentId, String requesterEmail) {
        Tournament tournament = tournamentRepository.findById(tournamentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + tournamentId));
        User requester = userRepository.findByEmailIgnoreCase(requesterEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        if (!tournament.getOrganizerId().equals(requester.getId()) && requester.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền xem danh sách đội đăng ký giải đấu này.");
        }

        return registrationRepository.findByTournamentIdOrderByCreatedAtDesc(tournamentId)
                .stream()
                .map(r -> TournamentRegistrationResponse.from(r, tournament.getName()))
                .toList();
    }

    @Transactional
    public TournamentRegistrationResponse updateRegistrationStatus(Long regId, String actorEmail, String status, String reason) {
        User actor = userRepository.findByEmailIgnoreCase(actorEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));

        TournamentRegistration reg = registrationRepository.findById(regId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn đăng ký với ID: " + regId));

        Tournament tournament = tournamentRepository.findById(reg.getTournamentId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu liên quan."));

        if (!tournament.getOrganizerId().equals(actor.getId()) && actor.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền phê duyệt đội đăng ký giải đấu này.");
        }

        String normalizedStatus = status != null ? status.trim().toUpperCase() : "";
        if (!List.of("APPROVED", "REJECTED", "PENDING").contains(normalizedStatus)) {
            throw new IllegalArgumentException("Trạng thái duyệt đội không hợp lệ (APPROVED / REJECTED).");
        }

        reg.setStatus(normalizedStatus);
        if ("REJECTED".equals(normalizedStatus)) {
            reg.setRejectionReason(reason != null ? reason.trim() : "Không đạt điều kiện tham gia");
        } else {
            reg.setRejectionReason(null);
        }

        TournamentRegistration saved = registrationRepository.save(reg);
        notificationService.notifyUser(reg.getUserId(), "Cập nhật đăng ký giải", "Đăng ký " + reg.getRegCode() + " của đội " + reg.getTeamName() + " đã được " + ("APPROVED".equals(normalizedStatus) ? "chấp nhận" : "cập nhật trạng thái: " + normalizedStatus) + ".", "TOURNAMENT");
        return TournamentRegistrationResponse.from(saved, tournament.getName());
    }

    @Transactional
    public TournamentRegistrationResponse updateRegistrationPaymentStatus(
            Long registrationId, String actorEmail, PaymentStatus paymentStatus) {
        User actor = userRepository.findByEmailIgnoreCase(actorEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        TournamentRegistration registration = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn đăng ký."));
        Tournament tournament = tournamentRepository.findById(registration.getTournamentId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu liên quan."));
        if (!tournament.getOrganizerId().equals(actor.getId()) && actor.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền cập nhật khoản thu của giải đấu này.");
        }
        if (!"APPROVED".equalsIgnoreCase(registration.getStatus())) {
            throw new IllegalStateException("Chỉ xác nhận lệ phí cho đội đã được duyệt.");
        }
        if (paymentStatus != PaymentStatus.SUCCESS && paymentStatus != PaymentStatus.PENDING
                && paymentStatus != PaymentStatus.FAILED) {
            throw new IllegalArgumentException("Trạng thái thanh toán không hợp lệ.");
        }
        registration.setPaymentStatus(paymentStatus);
        registration.setPaidAt(paymentStatus == PaymentStatus.SUCCESS ? java.time.LocalDateTime.now() : null);
        if (paymentStatus == PaymentStatus.SUCCESS) notificationService.notifyUser(registration.getUserId(), "Đã xác nhận lệ phí", "Khoản lệ phí của đội " + registration.getTeamName() + " tại " + tournament.getName() + " đã được xác nhận.", "PAYMENT");
        return TournamentRegistrationResponse.from(
                registrationRepository.save(registration), tournament.getName());
    }

    public List<StandingRowDTO> getStandings(Long tournamentId) {
        Tournament tournament = tournamentRepository.findById(tournamentId)
                .filter(found -> PUBLIC_STATUSES.contains(found.getStatus()))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + tournamentId));

        Map<String, int[]> table = new LinkedHashMap<>();

        // Thêm các đội đã được duyệt vào bảng xếp hạng với chỉ số 0
        for (TournamentRegistration reg : registrationRepository.findByTournamentIdOrderByCreatedAtDesc(tournamentId)) {
            if ("APPROVED".equalsIgnoreCase(reg.getStatus())) {
                table.putIfAbsent(reg.getTeamName(), new int[7]);
            }
        }

        // Tính điểm từ các trận đấu đã hoàn thành (COMPLETED)
        for (MatchEntity match : matchRepository.findByTournamentIdOrderByMatchTimeAsc(tournamentId)) {
            String t1 = match.getTeam1Name() != null ? match.getTeam1Name() : "Đội " + match.getTeam1Id();
            String t2 = match.getTeam2Name() != null ? match.getTeam2Name() : "Đội " + match.getTeam2Id();
            table.putIfAbsent(t1, new int[7]);
            table.putIfAbsent(t2, new int[7]);

            if ("COMPLETED".equalsIgnoreCase(match.getStatus())
                    && match.getTeam1Score() != null
                    && match.getTeam2Score() != null) {
                int s1 = match.getTeam1Score();
                int s2 = match.getTeam2Score();

                int[] r1 = table.get(t1);
                int[] r2 = table.get(t2);
                r1[0]++; r2[0]++; // played
                r1[4] += s1; r1[5] += s2; // GF, GA
                r2[4] += s2; r2[5] += s1;

                if (s1 > s2) {
                    r1[1]++; r1[6] += 3;
                    r2[3]++;
                } else if (s1 < s2) {
                    r2[1]++; r2[6] += 3;
                    r1[3]++;
                } else {
                    r1[2]++; r1[6] += 1;
                    r2[2]++; r2[6] += 1;
                }
            }
        }

        return table.entrySet().stream()
                .map(e -> {
                    int[] s = e.getValue();
                    int gd = s[4] - s[5];
                    return new StandingRowDTO(e.getKey(), s[0], s[1], s[2], s[3], s[4], s[5], gd, s[6]);
                })
                .sorted(Comparator.comparingInt(StandingRowDTO::points).reversed()
                        .thenComparing(Comparator.comparingInt(StandingRowDTO::goalDifference).reversed())
                        .thenComparing(Comparator.comparingInt(StandingRowDTO::goalsFor).reversed())
                        .thenComparing(StandingRowDTO::teamName))
                .toList();
    }

    private TournamentResponse toFullResponse(Tournament tournament, String creatorName) {
        List<TournamentRegistration> regs = registrationRepository.findByTournamentIdOrderByCreatedAtDesc(tournament.getId());
        List<TournamentResponse.RegisteredTeamSummary> summaries = regs.stream()
                .filter(r -> !"REJECTED".equalsIgnoreCase(r.getStatus()))
                .map(TournamentResponse.RegisteredTeamSummary::from)
                .toList();
        return TournamentResponse.from(tournament, creatorName, summaries.size(), summaries);
    }
}
