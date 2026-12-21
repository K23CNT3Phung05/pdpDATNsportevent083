package sportevent083.DANTsportevent083.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationRequest;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationRequest.ChatHistoryItem;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationResponse;
import sportevent083.DANTsportevent083.ai.dto.GeminiRequest;
import sportevent083.DANTsportevent083.ai.service.GeminiAiService.Ctx;
import sportevent083.DANTsportevent083.ai.service.GeminiAiService.VenueQuery;
import sportevent083.DANTsportevent083.sport.SportKeys;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.venue.entity.Venue;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** The chatbot: Gemini request shape, fallback when Gemini fails, and answers built from the guide without Gemini. */
class GeminiChatbotTest {

    private final RestTemplate rest = new RestTemplate();
    private final GeminiAiService ai = new GeminiAiService(rest, null, null, null, null, null, null);
    private final List<Venue> venues = List.of(venue(1L, "Cần Thơ", "pickleball", 180_000), venue(2L, "Đà Nẵng", "football", 250_000));

    private Ctx ctx(String question, UserRole role) {
        String q = SportKeys.normalize(question);
        User user = null;
        if (role != null) { user = new User(); user.setFullName("Test"); user.setRole(role); }
        VenueQuery query = ai.parseQuery(q, venues);
        return new Ctx(q, user, "/owner/bookings", query, null, null, venues,
                venues.stream().filter(v -> query.sportKey() == null || query.sportKey().equals(v.getSportKey())).toList());
    }

    @Test
    void requestCarriesRulesGuideAndAlternatingTurns() {
        var history = List.of(new ChatHistoryItem("model", "Xin chào"), new ChatHistoryItem("user", "Sân ở Đà Nẵng"),
                new ChatHistoryItem("model", "Có 1 sân"), new ChatHistoryItem("user", "Giá bao nhiêu?"), new ChatHistoryItem("user", "trả lời đi"));
        GeminiRequest body = ai.geminiRequest(new AiConsultationRequest("Cách khóa giờ sân?", history), "Cách khóa giờ sân?", ctx("Cách khóa giờ sân?", UserRole.OWNER));

        String system = body.systemInstruction().parts().get(0).text();
        assertTrue(system.contains("chủ sân"));
        assertTrue(system.contains("Khóa cả ngày"), "the whole guide is in the system instruction");
        assertTrue(system.indexOf("[chủ sân]") < system.indexOf("[khách hàng]"), "the asker's own role comes first");

        List<GeminiRequest.Content> turns = body.contents();
        assertEquals("user", turns.get(0).role(), "a chat starts with the user");
        for (int i = 1; i < turns.size(); i++) assertNotEquals(turns.get(i - 1).role(), turns.get(i).role(), "user and model alternate");
        String last = turns.get(turns.size() - 1).parts().get(0).text();
        assertTrue(last.startsWith("DỮ LIỆU HIỆN TẠI") && last.endsWith("CÂU HỎI: Cách khóa giờ sân?"));
        assertTrue(last.contains("/owner/bookings"), "the page the asker is on is passed along");
        assertNull(body.generationConfig().thinkingConfig(), "lite models get no thinking config");
        GeminiRequest flash = ai.geminiRequest(new AiConsultationRequest("Cách khóa giờ sân?", history), "Cách khóa giờ sân?", ctx("Cách khóa giờ sân?", UserRole.OWNER), "gemini-3.8-flash");
        assertEquals("low", flash.generationConfig().thinkingConfig().thinkingLevel());
    }

    @Test
    void geminiAnswerIsReturnedAndFailureFallsBack() throws Exception {
        ReflectionTestUtils.setField(ai, "geminiApiKey", "test-key");
        MockRestServiceServer server = MockRestServiceServer.bindTo(rest).build();
        String reply = new ObjectMapper().writeValueAsString(java.util.Map.of("candidates", List.of(java.util.Map.of(
                "content", java.util.Map.of("parts", List.of(java.util.Map.of("text", "nghĩ...", "thought", true), java.util.Map.of("text", "Luật việt vị là ...")))))));
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "test-key"))
                .andExpect(jsonPath("$.systemInstruction.parts[0].text").exists())
                .andExpect(jsonPath("$.contents[0].role").value("user"))
                .andRespond(withSuccess(reply, MediaType.APPLICATION_JSON));
        AiConsultationResponse ok = ai.consult(new AiConsultationRequest("Luật việt vị là gì?", List.of()), null);
        assertEquals("GEMINI", ok.provider());
        assertEquals("Luật việt vị là ...", ok.answer(), "thought parts are left out");

        // A busy model hands over to the next one in the list.
        server.reset();
        server.expect(requestTo(org.hamcrest.Matchers.containsString("gemini-3.5-flash-lite"))).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(requestTo(org.hamcrest.Matchers.containsString("gemini-3.1-flash-lite"))).andRespond(withSuccess(reply, MediaType.APPLICATION_JSON));
        assertEquals("GEMINI", ai.consult(new AiConsultationRequest("Luật việt vị là gì?", List.of()), null).provider());

        // Every model failing falls back to the local answer.
        server.reset();
        server.expect(org.springframework.test.web.client.ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.containsString("generateContent")))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        AiConsultationResponse fallback = ai.consult(new AiConsultationRequest("Làm sao để hủy lịch?", List.of()), null);
        assertEquals("LOCAL", fallback.provider());
        assertTrue(fallback.answer().contains("Hủy lịch"));
        server.verify();
    }

    @Test
    void withoutGeminiTheGuideAnswersByRole() {
        assertTrue(ai.localReply(ctx("Làm sao để hủy lịch đã đặt?", null)).contains("Hủy lịch"));
        assertTrue(ai.localReply(ctx("Khách gọi điện thì đặt hộ thế nào?", UserRole.OWNER)).contains("Đặt hộ"));
        assertTrue(ai.localReply(ctx("Xem doanh thu theo tháng ở đâu", UserRole.OWNER)).contains("Theo tháng"));
        assertTrue(ai.localReply(ctx("Duyệt đội đăng ký giải", UserRole.ORGANIZER)).contains("Đội đăng ký"));
        assertTrue(ai.localReply(ctx("Đổi điểm lấy voucher thế nào?", UserRole.CUSTOMER)).contains("điểm"));
        assertTrue(ai.localReply(ctx("Xin chào", UserRole.OWNER)).contains("Kênh chủ sân"));
        assertTrue(ai.localReply(ctx("Đối soát voucher ở đâu", UserRole.ADMIN)).contains("Đối soát hàng tháng"));
        // "chi tiết hơn" is answered from the previous question instead of being refused
        assertTrue(GeminiAiService.isFollowUp(SportKeys.normalize("chi tiết hơn")));
        assertTrue(ai.followUpReply(ctx("Làm sao để hủy lịch đã đặt?", null)).contains("Hủy lịch"));
        assertTrue(ai.followUpReply(ctx("Thời tiết hôm nay", UserRole.ADMIN)).contains("Duyệt đối tác"));
        assertTrue(ai.localReply(ctx("Xem thống kê ở đâu", UserRole.ADMIN)).contains("Duyệt đối tác"));
    }

    @Test
    void withoutGeminiSportsQuestionsGetExpertAnswers() {
        assertTrue(ai.localReply(ctx("Luật pickleball thế nào", null)).contains("kitchen"));
        assertTrue(ai.localReply(ctx("Cách đập cầu lông mạnh", UserRole.CUSTOMER)).contains("Đập cầu"));
        assertTrue(ai.localReply(ctx("Việt vị là gì", null)).contains("việt vị"));
        assertTrue(ai.localReply(ctx("Chọn giày đá bóng sân cỏ nhân tạo", null)).contains("TF"));
        assertTrue(ai.localReply(ctx("Bị lật cổ chân phải làm gì", UserRole.OWNER)).contains("chườm lạnh"));
        assertTrue(ai.localReply(ctx("Luật chơi thế nào", null)).contains("môn nào"));
        assertTrue(ai.followUpReply(ctx("Luật tennis", null)).contains("Kỹ thuật cơ bản"));
        // Questions about using SportEvent still get the guide, not sports advice.
        assertTrue(ai.localReply(ctx("Cách hủy lịch đã đặt", null)).contains("Hủy") || ai.localReply(ctx("Cách hủy lịch đã đặt", null)).contains("hủy"));
    }

    @Test
    void offTopicIsRefusedAndVenueSearchUsesData() {
        for (String q : List.of("Thời tiết hôm nay thế nào?", "Viết giúp tôi đoạn code Python sắp xếp mảng", "Giá vàng hôm nay bao nhiêu", "Kể chuyện cười đi")) {
            assertTrue(ai.localReply(ctx(q, null)).startsWith("Xin lỗi"), q);
        }
        String found = ai.localReply(ctx("Sân pickleball ở Cần Thơ", null));
        assertTrue(found.contains("/venues/1") && !found.contains("/venues/2"));

        VenueQuery q = ai.parseQuery(SportKeys.normalize("Sân bóng đá ở Đà Nẵng dưới 300k"), venues);
        assertEquals("football", q.sportKey());
        assertEquals("Đà Nẵng", q.province());
        assertEquals(300_000.0, q.maxPrice());
        VenueQuery c = ai.parseQuery(SportKeys.normalize("có sân cầu lông nào ở Sài Gòn gần tôi không"), venues);
        assertEquals("badminton", c.sportKey());
        assertEquals("TP. Hồ Chí Minh", c.province());
        assertTrue(c.near());
        assertFalse(ai.wantsVenues(SportKeys.normalize("Cách hủy lịch sân bóng đá"), ai.parseQuery(SportKeys.normalize("Cách hủy lịch sân bóng đá"), venues)));
    }

    private static Venue venue(Long id, String province, String sport, double price) {
        Venue v = new Venue();
        v.setId(id);
        v.setName("Sân " + id);
        v.setProvinceName(province);
        v.setSportName(sport);
        v.setSportKey(sport);
        v.setPricePerHour(price);
        v.setAddress("Địa chỉ " + id);
        return v;
    }
}
