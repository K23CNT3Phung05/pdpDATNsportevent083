package sportevent083.DANTsportevent083.ai.service;

import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.service.CheckInService;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;
import sportevent083.DANTsportevent083.sport.SportKeys;
import sportevent083.DANTsportevent083.user.entity.UserRole;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

/**
 * How SportEvent works, written once and used twice: Gemini receives all of it as its system instruction, and without
 * Gemini the best matching section is returned as the answer. Menu names are the ones shown in the app.
 */
final class AssistantGuide {

    /** Who a section is written for; ALL is shown to everyone. */
    enum Audience { ALL, CUSTOMER, OWNER, ORGANIZER, ADMIN }

    /** One how-to: the words that point to it (accent-free, see {@link SportKeys#normalize}) and the answer. */
    record Section(Audience audience, String title, List<String> keywords, String text) { }

    /** Platform numbers that come from configuration, so the guide never drifts from the code. */
    record Rules(int cancelBeforeHours, int holdMinutes, int maxRepeatWeeks) { }

    private final List<Section> sections;

    AssistantGuide(Rules r) {
        this.sections = build(r);
    }

    /** The whole guide as text for Gemini: every section, those for the asker's role first. */
    String asInstruction(UserRole role) {
        Audience mine = audienceOf(role);
        return sections.stream()
                .sorted(Comparator.comparingInt(s -> s.audience() == mine ? 0 : s.audience() == Audience.ALL ? 1 : 2))
                .map(s -> "### " + s.title() + " [" + label(s.audience()) + "]\n" + s.text())
                .collect(Collectors.joining("\n\n"));
    }

    /** The sections next to this one for the same audience (the guide keeps related steps together), for "chi tiết hơn". */
    List<Section> related(Section section) {
        List<Section> same = sections.stream().filter(s -> s.audience() == section.audience()).toList();
        int i = same.indexOf(section);
        if (i < 0) return List.of();
        List<Section> out = new java.util.ArrayList<>();
        if (i + 1 < same.size()) out.add(same.get(i + 1));
        if (i > 0) out.add(same.get(i - 1));
        return out;
    }

    /** Best section for a question (normalized text), preferring the asker's own role; null when nothing matches. */
    Section bestFor(String normalizedQuestion, UserRole role) {
        Audience mine = audienceOf(role);
        Section best = null;
        int bestScore = 0;
        for (Section s : sections) {
            int score = 0;
            for (String k : s.keywords()) if (GeminiAiService.hasWord(normalizedQuestion, k)) score += k.contains(" ") ? 3 : 2;
            if (score == 0) continue;
            if (s.audience() == mine) score += 2;
            else if (s.audience() != Audience.ALL && s.audience() != Audience.CUSTOMER) score -= 1;
            if (score > bestScore) { best = s; bestScore = score; }
        }
        return best;
    }

    static Audience audienceOf(UserRole role) {
        if (role == null) return Audience.CUSTOMER;
        return switch (role) {
            case OWNER -> Audience.OWNER;
            case ORGANIZER -> Audience.ORGANIZER;
            case ADMIN -> Audience.ADMIN;
            default -> Audience.CUSTOMER;
        };
    }

    static String label(Audience a) {
        return switch (a) {
            case ALL -> "mọi người";
            case CUSTOMER -> "khách hàng";
            case OWNER -> "chủ sân";
            case ORGANIZER -> "ban tổ chức";
            case ADMIN -> "quản trị viên";
        };
    }

    private static Section s(Audience a, String title, String keywords, String text) {
        return new Section(a, title, List.of(keywords.split("\\s*,\\s*")), text);
    }

    private static String vnd(long v) {
        return String.format(Locale.ROOT, "%,d", v).replace(',', '.') + "đ";
    }

    private static List<Section> build(Rules r) {
        String tiers = LoyaltyService.TIERS.stream()
                .map(t -> t.name() + (t.minPoints() > 0 ? " từ " + t.minPoints() + " điểm tích lũy" : "") + " (nhân điểm x" + trim(t.multiplier()) + ")")
                .collect(Collectors.joining(" → "));
        String rewards = LoyaltyService.REWARDS.stream()
                .map(w -> w.pointsCost() + " điểm = " + w.title().toLowerCase(Locale.ROOT) + " (" + w.description().toLowerCase(Locale.ROOT) + ")")
                .collect(Collectors.joining("; "));
        int grace = BookingResponse.GRACE_MINUTES;
        int early = CheckInService.EARLY_MINUTES;

        return List.of(
                // ---------------------------------------------------------------- everyone
                s(Audience.ALL, "SportEvent là gì",
                        "sportevent, gioi thieu, la gi, lam duoc gi, chuc nang, ban la ai, tro ly",
                        "SportEvent là nền tảng đặt sân thể thao và tổ chức giải phong trào. Menu chính: Trang chủ, Tìm sân, Ghép kèo, Giải đấu, "
                                + "Cửa hàng, Tin tức. Có 4 vai trò: khách hàng (đặt sân, ghép kèo, đăng ký giải, mua đồ), chủ sân (Kênh chủ sân), "
                                + "ban tổ chức (quản lý giải) và quản trị viên (duyệt đối tác, kiểm duyệt). Mỗi tài khoản chỉ làm việc của vai trò mình: "
                                + "chủ sân, ban tổ chức và quản trị viên chỉ xem các trang công khai, không đặt sân, mua hàng, ghép kèo hay đăng ký giải; "
                                + "muốn chơi thì dùng một tài khoản khách hàng riêng. Ai đăng ký cũng là khách hàng; muốn làm chủ sân hoặc ban tổ chức thì gửi "
                                + "yêu cầu ở mục \"Trở thành đối tác\" (/partner) để quản trị viên duyệt."),
                s(Audience.ALL, "Tài khoản, đăng nhập, quên mật khẩu",
                        "tai khoan, dang ky, dang nhap, mat khau, quen mat khau, doi mat khau, google, ho so, email, so dien thoai",
                        "• Đăng ký: bấm \"Đăng ký\" ở góc phải, nhập họ tên, email, mật khẩu. Có thể đăng nhập nhanh bằng Google.\n"
                                + "• Quên mật khẩu: trang Đăng nhập → \"Quên mật khẩu\", nhập email để nhận liên kết đặt lại.\n"
                                + "• Đổi mật khẩu, sửa họ tên, số điện thoại: khách hàng vào Tài khoản → tab \"Hồ sơ & bảo mật\"; chủ sân vào Kênh chủ sân → "
                                + "\"Hồ sơ kinh doanh\"; ban tổ chức và quản trị viên vào menu tên mình → \"Tài khoản của tôi\".\n"
                                + "• Thông báo (xác nhận lịch, nhắc giờ chơi, kết quả duyệt) hiện ở biểu tượng chuông."),
                s(Audience.ALL, "Trở thành đối tác (chủ sân, ban tổ chức)",
                        "doi tac, tro thanh chu san, lam chu san, dang san, cho thue san, kinh doanh san, hop tac, ban to chuc, to chuc giai",
                        "Đăng nhập → mục \"Trở thành đối tác\" (/partner) → chọn Chủ sân hoặc Ban tổ chức, điền tên cơ sở, địa chỉ, số điện thoại "
                                + "và giới thiệu ngắn. Quản trị viên duyệt xong, tài khoản được mở kênh quản lý riêng: chủ sân có \"Kênh chủ sân\", "
                                + "ban tổ chức có trang \"Quản lý giải của tôi\". Kết quả duyệt được báo qua thông báo."),

                // ---------------------------------------------------------------- customers
                s(Audience.CUSTOMER, "Tìm sân",
                        "tim san, san gan, gan toi, loc san, ban do, xem san, chon san",
                        "Vào \"Tìm sân\" (/venues): lọc theo môn, tỉnh/thành, mức giá; cho phép trình duyệt dùng vị trí để xếp sân gần nhất và "
                                + "xem khoảng cách, chỉ đường trên bản đồ. Trang chi tiết sân có ảnh, tiện ích, giá theo khung giờ, đánh giá và nút gọi/Zalo chủ sân. "
                                + "Bấm trái tim để lưu vào \"Sân yêu thích\"."),
                s(Audience.CUSTOMER, "Đặt sân",
                        "dat san, dat lich, cach dat, book, giu san, khung gio, san con, con trong, het cho",
                        "1. Mở trang chi tiết sân → chọn ngày.\n"
                                + "2. Chọn khung giờ còn trống (mỗi khung ghi \"Còn x/y sân\"); giá hiện đã tính ưu đãi theo giờ.\n"
                                + "3. Chọn sân con hoặc để hệ thống tự xếp, thêm ghi chú, chọn voucher nếu có.\n"
                                + "4. Chọn cách trả: trả tại sân hoặc chuyển khoản VietQR, rồi bấm đặt.\n"
                                + "Sân không yêu cầu cọc: lịch được xác nhận ngay. Sân có cọc: xem phần đặt cọc. Lịch vừa đặt nằm ở Tài khoản → \"Lịch đặt sân\"."),
                s(Audience.CUSTOMER, "Đặt cọc và chuyển khoản VietQR",
                        "coc, dat coc, tien coc, chuyen khoan, vietqr, qr ngan hang, giu cho, so tai khoan, da chuyen, ngan hang",
                        "• Sân ghi \"Cọc x%\" yêu cầu chuyển cọc. Sau khi đặt, sân được giữ " + r.holdMinutes() + " phút.\n"
                                + "• Mở mã VietQR, quét bằng app ngân hàng (hoặc bấm \"Lưu ảnh QR\" rồi chọn ảnh trong app ngân hàng), giữ nguyên số tiền và "
                                + "nội dung chuyển khoản, rồi bấm \"Tôi đã chuyển khoản\".\n"
                                + "• Tiền vào thẳng tài khoản chủ sân; chủ sân kiểm tra và xác nhận, lịch chuyển sang \"Đã cọc\". Phần còn lại trả tại sân.\n"
                                + "• Quá " + r.holdMinutes() + " phút chưa chuyển, lịch tự hủy để nhường chỗ.\n"
                                + "• SportEvent không bao giờ hỏi mật khẩu hay mã OTP ngân hàng."),
                s(Audience.CUSTOMER, "Lịch cố định hằng tuần",
                        "co dinh, hang tuan, moi tuan, dinh ky, lap lai, nhieu tuan",
                        "Ở bước đặt sân, chọn số tuần lặp lại (tối đa " + r.maxRepeatWeeks() + " tuần) để giữ cùng khung giờ, cùng thứ mỗi tuần. "
                                + "Hệ thống kiểm tra từng tuần: chỉ cần một tuần đã kín là cả chuỗi chưa được tạo và bạn thấy tuần bị trùng để đổi giờ. "
                                + "Mỗi buổi trong chuỗi hủy riêng được; voucher chỉ áp dụng cho buổi đầu."),
                s(Audience.CUSTOMER, "Hủy lịch và hoàn tiền",
                        "huy, huy lich, huy san, huy dat, hoan tien, hoan coc, doi lich, doi gio, dat nham",
                        "• Vào Tài khoản → \"Lịch đặt sân\" → \"Hủy lịch\" và chọn lý do; chủ sân nhận thông báo ngay.\n"
                                + "• Được tự hủy trước giờ chơi ít nhất " + r.cancelBeforeHours() + " tiếng. Sát giờ hơn thì không tự hủy được vì sân không kịp bán lại; "
                                + "lỡ đặt nhầm thì hủy trong " + grace + " phút đầu sau khi đặt, chậm nhất 1 tiếng trước giờ chơi.\n"
                                + "• Tương tự: đã được nhận vào kèo thì không rời kèo trong vòng " + r.cancelBeforeHours() + " tiếng trước giờ chơi; "
                                + "rút đăng ký giải phải làm trước ngày khai mạc.\n"
                                + "• Voucher đã dùng cho lịch bị hủy được trả lại. Lịch đã cọc: chủ sân hoàn tiền rồi đánh dấu \"Đã hoàn tiền\".\n"
                                + "• Muốn đổi giờ: hủy lịch cũ (nếu còn trong hạn) rồi đặt lịch mới. Quá hạn thì gọi trực tiếp cho chủ sân."),
                s(Audience.CUSTOMER, "Check-in khi đến sân",
                        "check in, checkin, ma qr, qr, den san, quet ma, ma check in, ma lich, luu anh qr",
                        "• Tài khoản → \"Lịch đặt sân\" → bấm \"Mã check-in\" để hiện mã QR (kèm mã lịch dạng SE-...).\n"
                                + "• Bấm \"Lưu ảnh QR vào máy\" để có sẵn ảnh trong điện thoại, không cần mạng khi tới sân.\n"
                                + "• Đưa mã cho quầy: chủ sân quét QR, chọn ảnh QR, hoặc tìm theo tên/số điện thoại.\n"
                                + "• Check-in mở từ " + early + " phút trước giờ chơi đến khi hết giờ. Chưa thanh toán thì trả luôn tại quầy."),
                s(Audience.CUSTOMER, "Ghép kèo tìm đồng đội",
                        "ghep keo, keo, thieu nguoi, tim nguoi choi, tim dong doi, ghep doi, choi cung, tim ban choi, xin vao keo",
                        "• Đã đặt sân mà thiếu người: Tài khoản → \"Lịch đặt sân\" → \"Tìm người chơi\", ghi số người cần, trình độ, tiền chia mỗi người.\n"
                                + "• Muốn chơi cùng: vào \"Ghép kèo\" (/ghep-keo), lọc theo môn, khu vực hoặc \"Kèo gần tôi\" → \"Xin vào kèo\".\n"
                                + "• Chủ kèo duyệt thì hai bên thấy số điện thoại để liên hệ. Tiền chia sân trả cho chủ kèo; lịch sân bị hủy thì kèo tự hủy."),
                s(Audience.CUSTOMER, "Đăng ký giải đấu và đội",
                        "giai, giai dau, dang ky giai, dang ky doi, thi dau, lap doi, tao doi, doi cua toi, le phi",
                        "• Tạo đội trước ở Tài khoản → \"Đội của tôi\" (tên đội, môn, đội trưởng, thành viên).\n"
                                + "• Vào \"Giải đấu\" → chọn giải \"Đang mở đăng ký\" → \"Đăng ký ngay\" → \"Chọn đội của bạn\" để điền sẵn, chọn hạng mục.\n"
                                + "• Ban tổ chức duyệt đăng ký và xác nhận lệ phí; kết quả báo qua thông báo. Theo dõi ở Tài khoản → tab \"Giải đấu\".\n"
                                + "• Trang giải có lịch thi đấu, kết quả và bảng xếp hạng."),
                s(Audience.CUSTOMER, "Điểm thưởng, hạng thành viên, voucher",
                        "diem thuong, tich diem, doi diem, bao nhieu diem, voucher, ma giam, hang thanh vien, doi qua, kim cuong, hang vang, hang bac",
                        "• Lịch hoàn tất được 1 điểm cho mỗi " + vnd(LoyaltyService.POINT_UNIT) + "; cứ " + LoyaltyService.MILESTONE_EVERY
                                + " lịch hoàn tất thưởng thêm " + LoyaltyService.MILESTONE_BONUS + " điểm.\n"
                                + "• Hạng: " + tiers + ".\n"
                                + "• Đổi điểm: " + rewards + ".\n"
                                + "• Tài khoản mới có voucher chào mừng 30.000đ, chỉ dùng cho lịch đặt sân đầu tiên. Xem và đổi ở \"Ưu đãi & điểm thưởng\" (/rewards); chọn voucher ở bước đặt sân.\n"
                                + "• Voucher do SportEvent chi trả và chỉ dùng được ở sân tham gia chương trình ưu đãi SportEvent (trang đặt sân của sân chưa tham gia sẽ ghi rõ)."),
                s(Audience.CUSTOMER, "Giá theo khung giờ",
                        "gia san, bang gia, gia thue, gio vang, re nhat, gio re, giam gia, khuyen mai, uu dai, cao diem, thap diem, gia cuoi tuan, gia theo gio",
                        "Mỗi sân có giá gốc mỗi giờ; chủ sân đặt thêm quy tắc giảm/tăng theo khung giờ và ngày trong tuần (thường giờ sáng và trưa ngày "
                                + "thường rẻ hơn, tối cao điểm đắt hơn). Trang đặt sân hiện giá đã tính sẵn cho từng khung giờ; dùng thêm voucher để giảm tiếp."),
                s(Audience.CUSTOMER, "Cửa hàng và mua đồ tại sân",
                        "cua hang, shop, mua do, mua hang, muon mua, mua vot, mua giay, ao dau, dung cu, nuoc uong, do an, giao hang, don hang, thue vot, phi ship, phi giao, bao lau, huy don, van don",
                        "• \"Cửa hàng\" (/shop): mua dụng cụ, trang phục, đồ uống của các sân. Chọn nhận tại quầy của sân hoặc giao tận nhà.\n"
                                + "• Có thể gọi đồ uống, thuê dụng cụ kèm khi đặt sân.\n"
                                + "• Giao tận nhà: shop của sân tự gửi hàng. Ghim nơi nhận trên bản đồ, phí giao và ngày nhận dự kiến tính theo khoảng cách từ sân "
                                + "(dưới 5 km 15.000đ, 1 ngày; xa hơn thì phí và số ngày tăng dần, liên tỉnh xa 45.000đ, 4–6 ngày; mỗi món thêm +3.000đ).\n"
                                + "• Theo dõi ở Tài khoản → tab \"Đơn hàng\": Chờ shop gửi → Đã gửi hàng (kèm hãng vận chuyển, mã vận đơn hoặc SĐT shipper) → Đã nhận. "
                                + "Bấm \"Hủy đơn\" được khi shop chưa gửi; giao không thành công thì shop hủy kèm lý do và hoàn tiền nếu bạn đã chuyển khoản."),
                s(Audience.CUSTOMER, "Đánh giá sân và khiếu nại",
                        "danh gia, review, cham sao, nhan xet, khieu nai, phan anh, to cao",
                        "• Đánh giá: được viết sau khi lịch đã hoàn tất và đã thanh toán, ngay trong lịch đó ở \"Lịch đặt sân\" (tab Đã qua).\n"
                                + "• Khiếu nại: Tài khoản → tab \"Khiếu nại\" để gửi và trao đổi với chủ sân hoặc quản trị viên; trạng thái cập nhật qua thông báo."),

                // ---------------------------------------------------------------- owners
                s(Audience.OWNER, "Kênh chủ sân: tổng quan",
                        "kenh chu san, tong quan, bat dau, viec can lam, quan ly san",
                        "Menu Kênh chủ sân: Tổng quan, Check-in khách, Lịch đặt, Thuê sân tổ chức giải, Sân của tôi, Doanh thu, Quầy hàng, Đơn quầy, "
                                + "Đánh giá & phản ánh, Hồ sơ kinh doanh. Số đỏ cạnh menu là việc đang chờ. \"Tổng quan\" cho thấy khách hôm nay, lịch chờ xác nhận, "
                                + "tiền chưa thu và nhắc thêm tài khoản nhận cọc nếu chưa có."),
                s(Audience.OWNER, "Thêm và sửa sân",
                        "them san, tao san, dang san, sua san, khung gio, san con, anh san, ban do, ghim, vi tri, ngung kinh doanh",
                        "Vào \"Sân của tôi\" → \"Thêm sân\": nhập tên, địa chỉ, tỉnh/thành, môn, giá gốc mỗi giờ, ảnh; ghim vị trí trên bản đồ (bắt buộc, "
                                + "khách dùng để tìm sân gần và chỉ đường); khung giờ nhận đặt mỗi dòng một khung (VD 17:00 - 18:30); các sân con mỗi dòng một sân; "
                                + "số điện thoại liên hệ; % cọc. Sân đã bị quản trị viên tạm ẩn thì sau khi sửa sẽ chờ duyệt lại."),
                s(Audience.OWNER, "Giá theo khung giờ và đặt cọc",
                        "dat gia, quy tac gia, gia khung gio, tang gia, giam gia, gia cuoi tuan, thu coc, dat coc, phan tram coc",
                        "• Mở sân trong \"Sân của tôi\" → tab \"Giá & khung giờ\": thêm quy tắc tăng/giảm % theo khung giờ và ngày trong tuần, xem trước giá khách thấy.\n"
                                + "• Dùng trang Doanh thu (Giờ khách hay đặt) để tăng giá giờ đông, giảm giá giờ vắng.\n"
                                + "• Muốn thu cọc: thêm tài khoản ngân hàng ở \"Hồ sơ kinh doanh\" trước, rồi đặt % cọc cho sân. Khách chuyển thẳng vào tài khoản của bạn qua VietQR."),
                s(Audience.OWNER, "Lịch đặt: xác nhận, khóa giờ, đặt hộ",
                        "lich dat, xac nhan, tu choi, khoa, khoa gio, khoa ca ngay, bao tri, dat ho, khach goi dien, khach vang lai, da thu tien, hoan tat, hoan tien",
                        "• \"Lịch đặt\" có 3 cách xem: Ngày (lưới giờ từng sân), Tháng, Danh sách; lọc theo sân.\n"
                                + "• Xác nhận hoặc từ chối (chọn lý do gửi khách); xác nhận khách đã chuyển cọc; đánh dấu đã thu tiền, hoàn tất, đã hoàn tiền.\n"
                                + "• \"Khóa\" một ô giờ hoặc \"Khóa cả ngày\" khi bảo trì, sân sẽ không nhận đặt giờ đó.\n"
                                + "• \"Đặt hộ\" ở ô trống để ghi lịch cho khách gọi điện hoặc khách vãng lai; chọn được nhiều khung giờ cho một khách, "
                                + "khung đã giữ sẽ khóa với khách đặt online.\n"
                                + "• Khách đến tận quầy: ở \"Tổng quan\", sân con đang trống có nút \"Khách tại quầy\" (giữ sân ngay khung hiện tại) và \"Khóa\"."),
                s(Audience.OWNER, "Check-in khách tại quầy",
                        "check in, checkin, quet ma, quet qr, camera, chon anh qr, khach da den, vang mat, khach den",
                        "Vào \"Check-in khách\": tìm theo tên, số điện thoại hoặc mã lịch; hoặc bấm \"Mở camera\" quét QR khách đưa, hoặc \"Chọn ảnh QR\" nếu "
                                + "khách gửi ảnh mã. Kiểm tra thông tin rồi bấm \"Khách đã đến\"; chưa thanh toán thì thu luôn. Check-in mở từ " + early
                                + " phút trước giờ chơi; khách không tới có thể đánh dấu vắng mặt."),
                s(Audience.OWNER, "Doanh thu và thống kê",
                        "doanh thu, thong ke, bao cao, loi nhuan, tien thu, xuat excel, xuat file, bieu do, luy ke, khach quen, ban chay",
                        "Vào \"Doanh thu\": chọn Theo ngày / Theo tháng / Theo năm, bấm mũi tên để đổi kỳ; \"Từng kỳ\" hoặc \"Lũy kế\"; xem Biểu đồ hoặc Bảng; "
                                + "lọc theo sân; \"Xuất Excel\" để tải số liệu. Bên dưới có giờ khách hay đặt, ngày trong tuần, khách quen, mặt hàng bán chạy và bảng "
                                + "từng sân (lấp đầy, tỷ trọng, còn phải thu). Doanh thu chỉ tính khoản đã thu, theo ngày chơi; lịch hủy không tính."),
                s(Audience.OWNER, "Phí nền tảng, voucher SportEvent và đối soát",
                        "voucher, ma giam, chuong trinh uu dai, tham gia uu dai, tien bu, bu voucher, doi soat, sportevent bu, phi nen tang, hoa hong, chiet khau, phan tram",
                        "• SportEvent thu phí nền tảng: một phần trăm tiền sân của lịch khách đặt qua app (lịch bạn tự nhập cho khách vãng lai không tính) "
                                + "và một phần trăm đơn hàng shop hoàn tất (không tính phí ship). Mức phí hiện hành xem ở \"Doanh thu\" → \"Đối soát với SportEvent\".\n"
                                + "• Bật \"Tham gia chương trình ưu đãi SportEvent\" trong form sửa sân để nhận khách dùng voucher; phần khách được giảm do SportEvent chịu.\n"
                                + "• Cuối tháng hai khoản bù trừ cho nhau, chỉ chuyển phần chênh lệch: nếu phí lớn hơn voucher bạn quét mã QR chuyển cho SportEvent, "
                                + "ngược lại SportEvent chuyển cho bạn. Quản trị viên xác nhận xong thì tháng đó hiện \"Đã đối soát\" và bạn nhận được thông báo."),
                s(Audience.OWNER, "Quầy hàng và đơn quầy",
                        "quay hang, san pham, mat hang, ton kho, nhap kho, gia ban, don quay, don hang, giao hang",
                        "• \"Quầy hàng\": thêm mặt hàng (nước, đồ ăn, thuê dụng cụ...), giá, ảnh; nút \"Kho\" để nhập/xuất tồn kho.\n"
                                + "• \"Đơn quầy\": đơn tại quầy chuyển \"Sẵn sàng tại quầy\" rồi \"Khách đã nhận\". Đơn giao tận nhà do shop của bạn gửi: "
                                + "bấm \"Đã gửi hàng\", chọn hãng vận chuyển và nhập mã vận đơn (hoặc SĐT người giao nếu shop tự giao); phí ship khách đã trả theo khoảng cách. "
                                + "Giao không thành công thì bấm \"Giao không thành công\" kèm lý do, đơn đã thu tiền thì hoàn cho khách rồi bấm \"Đã hoàn tiền\". Hủy đơn thì kho được hoàn."),
                s(Audience.OWNER, "Cho ban tổ chức thuê sân",
                        "thue san to chuc giai, thue san, cho thue, ban to chuc, giai dau, yeu cau thue",
                        "Mục \"Thuê sân tổ chức giải\" hiện các yêu cầu ban tổ chức gửi tới sân của bạn (ngày, khung giờ, số sân). Duyệt để giữ sân cho giải, hoặc từ chối kèm lý do. "
                                + "BTC thuê nhiều khung trong một ngày thì bấm \"Duyệt cả … khung ngày này\" để duyệt một lần."),
                s(Audience.OWNER, "Đánh giá, phản ánh và hồ sơ kinh doanh",
                        "danh gia, phan hoi, tra loi danh gia, khieu nai, phan anh, ho so kinh doanh, xac minh, tai khoan ngan hang, nhan coc",
                        "• \"Đánh giá & phản ánh\": trả lời đánh giá của khách và trao đổi trong các khiếu nại liên quan tới sân.\n"
                                + "• \"Hồ sơ kinh doanh\": thông tin cơ sở, hồ sơ xác minh, và tài khoản ngân hàng nhận cọc (dùng để tạo mã VietQR cho khách)."),

                // ---------------------------------------------------------------- organizers
                s(Audience.ORGANIZER, "Tạo và quản lý giải đấu",
                        "tao giai, mo giai, quan ly giai, sua giai, thong tin giai, hang muc, giai thuong, dieu le",
                        "Vào \"Quản lý giải của tôi\" → tạo giải: tên, môn, địa điểm (chọn sân trên SportEvent hoặc nhập địa chỉ rồi ghim vị trí trên bản đồ), ngày bắt đầu/kết thúc, số đội tối đa, lệ phí, hạng mục, điều lệ, giải thưởng, ảnh. "
                                + "Giải mở đăng ký ngay sau khi tạo. Mỗi giải có các tab: Đội đăng ký, Lệ phí, Lịch thi đấu, Thuê sân, Bảng xếp hạng, Tổng kết, Phản ánh, Thông tin giải."),
                s(Audience.ORGANIZER, "Duyệt đội, lệ phí, lịch thi đấu, xếp hạng",
                        "duyet doi, doi dang ky, le phi, lich thi dau, tao tran, ket qua, ty so, bang xep hang, tong ket, trao giai",
                        "• \"Đội đăng ký\": duyệt hoặc từ chối (kèm lý do).\n• \"Lệ phí\": đánh dấu đội đã đóng lệ phí.\n"
                                + "• \"Lịch thi đấu\": tạo trận, nhập tỉ số; \"Bảng xếp hạng\" tự cập nhật theo kết quả.\n"
                                + "• \"Thuê sân\": gửi yêu cầu thuê sân tới chủ sân trên SportEvent và theo dõi duyệt; chọn một lúc nhiều khung giờ hoặc bấm \"Cả ngày\" để thuê cả ngày.\n• \"Tổng kết\": ghi đội vô địch, giải thưởng."),

                // ---------------------------------------------------------------- admins
                s(Audience.ADMIN, "Trang quản trị",
                        "quan tri, admin, duyet doi tac, tai khoan, khoa tai khoan, duyet san, an san, kiem duyet, an danh gia, khieu nai, van hanh, "
                                + "thong ke, so lieu, tong quan, bao cao, nguoi dung, doi vai tro, xuat csv, toan he thong",
                        "Menu quản trị: Tổng quan (số liệu toàn hệ thống), Duyệt đối tác (yêu cầu làm chủ sân/ban tổ chức), Tài khoản (khóa/mở, đổi vai trò), "
                                + "Sân thể thao (duyệt, tạm ẩn sân kèm lý do), Giải đấu, Kiểm duyệt đánh giá (ẩn đánh giá vi phạm, ghi lý do), Khiếu nại & báo cáo "
                                + "(xử lý và trả lời), Vận hành (xem toàn bộ lịch đặt theo tháng, xuất CSV, đối soát hàng tháng), Voucher khuyến mãi (tặng voucher theo đợt)."),
                s(Audience.ADMIN, "Phí nền tảng và đối soát hàng tháng",
                        "voucher, doi soat, doi soat voucher, tien voucher, chuyen tien chu san, thanh toan voucher, bu voucher, phi nen tang, hoa hong, loi nhuan, thu nhap",
                        "Vào \"Vận hành\" → tab \"Đối soát hàng tháng\" → chọn tháng. Ô trên cùng: phí lịch đặt, phí đơn hàng, voucher SportEvent tài trợ và lợi nhuận nền tảng. "
                                + "Bảng từng chủ sân: phí, voucher, chênh lệch và chiều chuyển tiền. Bấm \"Đối soát\" để xem mã VietQR; khi tiền đã về hoặc đã chuyển cho chủ sân "
                                + "thì bấm xác nhận, hệ thống chặn đối soát trùng và gửi thông báo cho chủ sân. Mức phí (0–20%) và tài khoản nhận phí của SportEvent sửa ở phần \"Phí nền tảng\" bên dưới.")
        );
    }

    private static String trim(double d) {
        return d == Math.floor(d) ? String.valueOf((int) d) : String.valueOf(d);
    }
}
