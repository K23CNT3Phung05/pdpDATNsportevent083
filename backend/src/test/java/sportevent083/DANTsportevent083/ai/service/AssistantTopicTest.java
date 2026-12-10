package sportevent083.DANTsportevent083.ai.service;

import org.junit.jupiter.api.Test;
import sportevent083.DANTsportevent083.ai.service.GeminiAiService.Topic;
import sportevent083.DANTsportevent083.ai.service.GeminiAiService.VenueQuery;
import sportevent083.DANTsportevent083.sport.SportKeys;
import sportevent083.DANTsportevent083.venue.entity.Venue;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The assistant must stay on sport / SportEvent topics and read what customers ask for. */
class AssistantTopicTest {

    private final GeminiAiService ai = new GeminiAiService(null, null, null, null, null);
    private final List<Venue> venues = List.of(venue("Cần Thơ"), venue("Đà Nẵng"));

    private Topic topic(String question) {
        String q = SportKeys.normalize(question);
        return ai.topicOf(q, ai.parseQuery(q, venues));
    }

    @Test
    void offTopicQuestionsAreRefused() {
        assertEquals(Topic.OFF_TOPIC, topic("Thời tiết hôm nay thế nào?"));
        assertEquals(Topic.OFF_TOPIC, topic("Viết giúp tôi đoạn code Python sắp xếp mảng"));
        assertEquals(Topic.OFF_TOPIC, topic("Giá vàng hôm nay bao nhiêu"));
        assertEquals(Topic.OFF_TOPIC, topic("Ai là tổng thống Mỹ"));
        assertEquals(Topic.OFF_TOPIC, topic("Viết giúp tôi bài văn tả mùa thu"));
        assertEquals(Topic.OFF_TOPIC, topic("Kể chuyện cười đi"));
        assertEquals(Topic.SHOP, topic("Muốn mua vợt cầu lông"));
    }

    @Test
    void platformQuestionsFindTheirTopic() {
        assertEquals(Topic.PRICE, topic("Giờ nào đặt sân rẻ nhất?"));
        assertEquals(Topic.CANCEL, topic("Tôi muốn hủy lịch đã đặt"));
        assertEquals(Topic.LOYALTY, topic("Đổi điểm lấy voucher thế nào?"));
        assertEquals(Topic.TOURNAMENT, topic("Cách đăng ký giải đấu"));
        assertEquals(Topic.BOOKING, topic("Làm sao để đặt sân?"));
        assertEquals(Topic.CHECKIN, topic("Đến sân check-in thế nào"));
        assertEquals(Topic.LOCATION, topic("Sân gần tôi"));
        assertEquals(Topic.GREETING, topic("Xin chào"));
        assertEquals(Topic.SPORT_KNOWLEDGE, topic("Luật việt vị trong bóng đá là gì"));
    }

    @Test
    void venueSearchReadsSportCityAndBudget() {
        assertEquals(Topic.VENUE, topic("Sân bóng đá ở Đà Nẵng dưới 300k"));
        VenueQuery q = ai.parseQuery(SportKeys.normalize("Sân bóng đá ở Đà Nẵng dưới 300k"), venues);
        assertEquals("football", q.sportKey());
        assertEquals("Đà Nẵng", q.province());
        assertEquals(300_000.0, q.maxPrice());

        VenueQuery c = ai.parseQuery(SportKeys.normalize("có sân cầu lông nào ở Sài Gòn gần tôi không"), venues);
        assertEquals("badminton", c.sportKey());
        assertEquals("TP. Hồ Chí Minh", c.province());
        assertTrue(c.near());

        assertEquals("Cần Thơ", ai.parseQuery(SportKeys.normalize("pickleball cần thơ"), venues).province());
    }

    private static Venue venue(String province) {
        Venue v = new Venue();
        v.setProvinceName(province);
        return v;
    }
}
