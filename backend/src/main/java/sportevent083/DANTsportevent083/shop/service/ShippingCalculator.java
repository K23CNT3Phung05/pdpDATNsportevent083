package sportevent083.DANTsportevent083.shop.service;

/**
 * Shipping price and delivery time from the shop (the venue's pin) to the customer's pin,
 * tiered by road distance the way local carriers quote: nearer is cheaper and faster.
 */
public final class ShippingCalculator {

    /** Straight-line distance is shorter than the road; carriers' road distance runs about 30% longer in town. */
    static final double ROAD_FACTOR = 1.3;

    public record Quote(double distanceKm, double fee, int daysMin, int daysMax, String zone) {}

    private record Tier(double upToKm, double fee, int daysMin, int daysMax, String zone) {}

    private static final Tier[] TIERS = {
            new Tier(5, 15_000, 1, 1, "Nội khu (dưới 5 km)"),
            new Tier(15, 22_000, 1, 2, "Nội thành"),
            new Tier(50, 30_000, 2, 3, "Ngoại thành / lân cận"),
            new Tier(300, 38_000, 3, 4, "Liên tỉnh gần"),
            new Tier(Double.MAX_VALUE, 45_000, 4, 6, "Liên tỉnh xa"),
    };

    /** Each extra item adds weight: 3.000đ per item after the first, at most 30.000đ extra. */
    static final double PER_EXTRA_ITEM = 3_000;
    static final double MAX_EXTRA = 30_000;

    private ShippingCalculator() {}

    public static boolean validPoint(Double lat, Double lng) {
        return lat != null && lng != null && Double.isFinite(lat) && Double.isFinite(lng)
                && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !(lat == 0 && lng == 0);
    }

    public static Quote quote(double shopLat, double shopLng, double lat, double lng, int quantity) {
        double km = haversineKm(shopLat, shopLng, lat, lng) * ROAD_FACTOR;
        Tier tier = TIERS[TIERS.length - 1];
        for (Tier t : TIERS) {
            if (km <= t.upToKm()) { tier = t; break; }
        }
        double extra = Math.min(MAX_EXTRA, Math.max(0, quantity - 1) * PER_EXTRA_ITEM);
        double rounded = Math.round(km * 10) / 10.0;
        return new Quote(rounded, tier.fee() + extra, tier.daysMin(), tier.daysMax(), tier.zone());
    }

    static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 6371.0 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
