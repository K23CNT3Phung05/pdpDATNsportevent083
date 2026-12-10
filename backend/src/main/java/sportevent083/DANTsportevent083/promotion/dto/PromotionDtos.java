package sportevent083.DANTsportevent083.promotion.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import sportevent083.DANTsportevent083.promotion.entity.PointTransaction;
import sportevent083.DANTsportevent083.promotion.entity.PriceRule;
import sportevent083.DANTsportevent083.promotion.entity.UserVoucher;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

public final class PromotionDtos {
    private PromotionDtos() { }

    private static final String[] DAY_SHORT = {"", "T2", "T3", "T4", "T5", "T6", "T7", "CN"};

    public record PriceRuleRequest(
            @NotBlank(message = "Vui lòng nhập tên khung giá") @Size(max = 100) String name,
            List<Integer> days,
            LocalTime startTime,
            LocalTime endTime,
            @NotNull(message = "Vui lòng nhập phần trăm điều chỉnh")
            @Min(value = -70, message = "Giảm tối đa 70%") @Max(value = 100, message = "Phụ thu tối đa 100%") Integer percent,
            Boolean active) { }

    public record PriceRuleResponse(Long id, Long venueId, String name, List<Integer> days, LocalTime startTime,
                                    LocalTime endTime, Integer percent, boolean active, String summary) {
        public static PriceRuleResponse from(PriceRule r) {
            List<Integer> days = r.days().stream().sorted().toList();
            return new PriceRuleResponse(r.getId(), r.getVenueId(), r.getName(), days, r.getStartTime(), r.getEndTime(),
                    r.getPercent(), r.isActive(), summary(days, r.getStartTime(), r.getEndTime()));
        }

        static String summary(List<Integer> days, LocalTime start, LocalTime end) {
            String d;
            if (days.size() == 7) d = "Hằng ngày";
            else if (days.equals(List.of(1, 2, 3, 4, 5))) d = "T2 – T6";
            else if (days.equals(List.of(6, 7))) d = "Cuối tuần";
            else d = String.join(", ", days.stream().map(i -> DAY_SHORT[i]).toList());
            String h = (start == null || end == null) ? "cả ngày" : start + " – " + end;
            return d + " · " + h;
        }
    }

    public record SlotPrice(String slot, LocalTime startTime, LocalTime endTime, double basePrice, double finalPrice,
                            int percent, List<String> rules, boolean booked, boolean past, boolean blocked,
                            /** Courts in the venue and the 1-based courts still free in this slot. */
                            int courts, List<Integer> freeCourts) { }

    public record VenuePricing(Long venueId, LocalDate date, boolean weekend, double pricePerHour,
                               double minPrice, double maxPrice, List<SlotPrice> slots, List<PriceRuleResponse> rules) { }

    public record Quote(Long venueId, LocalDate date, String slot, double basePrice, int adjustPercent,
                        double adjustAmount, List<String> rules, double courtPrice, double shopTotal, String voucherCode,
                        double voucherDiscount, String voucherMessage, boolean voucherApplied, double total,
                        int pointsPreview) { }

    public record VoucherResponse(Long id, String code, String title, String discountType, double discountValue,
                                  Double maxDiscount, double minSpend, String status, String source,
                                  LocalDateTime expiresAt, LocalDateTime createdAt, Long usedBookingId, String description) {
        public static VoucherResponse from(UserVoucher v) {
            String status = v.getStatus() == UserVoucher.Status.AVAILABLE && !v.getExpiresAt().isAfter(LocalDateTime.now())
                    ? "EXPIRED" : v.getStatus().name();
            return new VoucherResponse(v.getId(), v.getCode(), v.getTitle(), v.getDiscountType().name(), v.getDiscountValue(),
                    v.getMaxDiscount(), v.getMinSpend() == null ? 0 : v.getMinSpend(), status, v.getSource(),
                    v.getExpiresAt(), v.getCreatedAt(), v.getUsedBookingId(), describe(v));
        }

        public static String describe(UserVoucher v) {
            String main = v.getDiscountType() == UserVoucher.Type.PERCENT
                    ? "Giảm " + Math.round(v.getDiscountValue()) + "%" + (v.getMaxDiscount() != null ? " tối đa " + vnd(v.getMaxDiscount()) : "")
                    : "Giảm " + vnd(v.getDiscountValue());
            double min = v.getMinSpend() == null ? 0 : v.getMinSpend();
            return main + (min > 0 ? " cho đơn từ " + vnd(min) : " cho mọi đơn");
        }
    }

    public record Reward(String id, String title, int pointsCost, String discountType, double discountValue,
                         Double maxDiscount, double minSpend, int validDays, String description) { }

    public record Tier(String key, String name, long minPoints, double multiplier, List<String> perks) { }

    public record PointHistory(Long id, int points, String type, String description, Long bookingId, LocalDateTime createdAt) {
        public static PointHistory from(PointTransaction t) {
            return new PointHistory(t.getId(), t.getPoints(), t.getType().name(), t.getDescription(), t.getBookingId(), t.getCreatedAt());
        }
    }

    public record LoyaltySummary(long balance, long lifetime, Tier tier, Tier nextTier, long pointsToNextTier,
                                 int tierProgress, long completedBookings, int milestoneEvery, int milestoneBonus,
                                 long bookingsToNextMilestone, int pointUnit, List<Tier> tiers, List<Reward> rewards,
                                 List<VoucherResponse> vouchers, List<PointHistory> history) { }

    public record RedeemRequest(@NotBlank(message = "Vui lòng chọn phần quà") String rewardId) { }

    public static String vnd(double value) {
        return String.format(java.util.Locale.US, "%,.0f", value).replace(',', '.') + "đ";
    }
}
