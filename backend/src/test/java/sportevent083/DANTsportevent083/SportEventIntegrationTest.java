package sportevent083.DANTsportevent083;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class SportEventIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginAndGetToken(String email, String password) throws Exception {
        String body = objectMapper.writeValueAsString(new LoginPayload(email, password));
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", notNullValue()))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    @Test
    void testAuthAndRoleBasedAccessControl() throws Exception {
        // 1. Endpoint yeu cau dang nhap khong co token -> 401
        mockMvc.perform(get("/api/user/me"))
                .andExpect(status().isUnauthorized());

        // 2. Customer dang nhap thanh cong
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");

        mockMvc.perform(get("/api/user/me")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("customer@sportevent.vn"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"));

        // 3. Customer khong duoc truy cap /api/admin/** -> 403
        mockMvc.perform(get("/api/admin/dashboard/stats")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        // 4. Admin truy cap thong ke thanh cong (du lieu thuc tu DB, khong hardcode)
        String adminToken = loginAndGetToken("admin@sportevent.vn", "Admin@123");
        mockMvc.perform(get("/api/admin/dashboard/stats")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers", greaterThanOrEqualTo(4)))
                .andExpect(jsonPath("$.totalVenues", greaterThanOrEqualTo(8)))
                .andExpect(jsonPath("$.pendingVenues", greaterThanOrEqualTo(2)));
    }

    @Test
    void testRegisterAndLogoutRevokesToken() throws Exception {
        String uniqueEmail = "newuser_" + System.currentTimeMillis() + "@sportevent.vn";
        String registerBody = """
                {
                  "fullName": "Nguyen Van Test",
                  "email": "%s",
                  "password": "Password@123",
                  "phone": "091%d",
                  "role": "CUSTOMER"
                }
                """.formatted(uniqueEmail, (int) (1000000 + (System.currentTimeMillis() % 8999999)));

        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token", notNullValue()))
                .andReturn();

        String token = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("token").asText();

        // Token hoat dong truoc khi logout
        mockMvc.perform(get("/api/user/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // Logout thu hoi token
        mockMvc.perform(post("/api/auth/logout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + token + "\"}"))
                .andExpect(status().isOk());

        // Token bi thu hoi khong con truy cap duoc -> 401
        mockMvc.perform(get("/api/user/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void testVenueApprovalAndBookingOverlapAndPaymentFlow() throws Exception {
        String ownerToken = loginAndGetToken("owner@sportevent.vn", "Owner@123");
        String adminToken = loginAndGetToken("admin@sportevent.vn", "Admin@123");
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");

        // 1. Owner tao san moi -> PENDING
        String venueBody = """
                {
                  "name": "San Test Tich Hop",
                  "address": "123 Le Loi, Quan 1, TP.HCM",
                  "description": "San dat chuan thi dau",
                  "pricePerHour": 200000,
                  "sportName": "Bóng đá"
                }
                """;
        MvcResult createVenueRes = mockMvc.perform(post("/api/venues")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(venueBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();

        long venueId = objectMapper.readTree(createVenueRes.getResponse().getContentAsString()).get("id").asLong();

        // 2. Admin duyet san -> APPROVED
        mockMvc.perform(put("/api/admin/venues/" + venueId + "/approval")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\",\"reason\":\"\"}"))
                .andExpect(status().isOk());

        // 3. Customer dat san khung gio 19:00 - 20:30
        String targetDate = LocalDate.now().plusDays(5).toString();
        String bookingBody = """
                {
                  "venueId": %d,
                  "bookingDate": "%s",
                  "timeSlot": "19:00 - 20:30",
                  "customerName": "Pham Dinh Phung",
                  "customerPhone": "0904000004",
                  "paymentMethod": "CASH"
                }
                """.formatted(venueId, targetDate);

        MvcResult bookingRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();

        long bookingId = objectMapper.readTree(bookingRes.getResponse().getContentAsString()).get("id").asLong();

        // 4. Dat trung khung gio -> bi chan 409 Conflict
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody))
                .andExpect(status().isConflict());

        // 5. Kiem tra booked-slots cong khai
        mockMvc.perform(get("/api/bookings/venue/" + venueId + "/booked-slots?date=" + targetDate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasItem("19:00 - 20:30")));

        // 6. Thanh toan online qua VNPay -> CONFIRMED & SUCCESS
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingId\":" + bookingId + ",\"amount\":300000,\"paymentMethod\":\"VNPAY\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUCCESS"));

        // 7. Customer huy don thanh cong
        mockMvc.perform(patch("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void testTournamentRegistrationMatchStandingsShopNewsAndAi() throws Exception {
        String organizerToken = loginAndGetToken("organizer@sportevent.vn", "Organizer@123");
        String adminToken = loginAndGetToken("admin@sportevent.vn", "Admin@123");
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");

        // 1. Organizer tao giai dau -> PENDING
        String tournamentBody = """
                {
                  "name": "Giai Test Tich Hop 2026",
                  "sport": "Bóng đá",
                  "location": "San Hoa Lu",
                  "startDate": "%s",
                  "endDate": "%s",
                  "maxTeams": 8,
                  "fee": 500000
                }
                """.formatted(LocalDate.now().plusDays(10), LocalDate.now().plusDays(15));

        MvcResult tRes = mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + organizerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tournamentBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();

        long tournamentId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asLong();

        // 2. Admin duyet giai dau -> OPEN
        mockMvc.perform(put("/api/admin/tournaments/" + tournamentId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\"}"))
                .andExpect(status().isOk());

        // 3. Customer dang ky doi tham gia giai dau
        String regBody = """
                {
                  "tournamentId": %d,
                  "teamName": "FC Integration",
                  "captainName": "Pham Dinh Phung",
                  "phone": "0904000004",
                  "category": "Hang muc chung",
                  "paymentMethod": "BANK_TRANSFER"
                }
                """.formatted(tournamentId);

        MvcResult regRes = mockMvc.perform(post("/api/tournaments/register")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.regCode", startsWith("TOUR-")))
                .andReturn();

        long regId = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("id").asLong();

        // 4. Organizer duyet doi & tao tran dau + cap nhat ty so -> tinh BXH
        mockMvc.perform(put("/api/tournaments/registrations/" + regId + "/status")
                        .header("Authorization", "Bearer " + organizerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        String matchBody = """
                {
                  "tournamentId": %d,
                  "roundName": "Luot 1",
                  "team1Name": "FC Integration",
                  "team2Name": "FC Guest",
                  "matchTime": "%s",
                  "location": "San 1"
                }
                """.formatted(tournamentId, LocalDateTime.now().plusDays(11));

        MvcResult mRes = mockMvc.perform(post("/api/matches")
                        .header("Authorization", "Bearer " + organizerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(matchBody))
                .andExpect(status().isCreated())
                .andReturn();

        long matchId = objectMapper.readTree(mRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/matches/" + matchId + "/result")
                        .header("Authorization", "Bearer " + organizerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"team1Score\":2,\"team2Score\":0,\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/tournaments/" + tournamentId + "/standings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].teamName").value("FC Integration"))
                .andExpect(jsonPath("$[0].points").value(3));

        // 5. Shop products, News, and AI Chat
        mockMvc.perform(get("/api/shop/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(6))));

        mockMvc.perform(get("/api/news"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))));

        mockMvc.perform(post("/api/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Làm sao để đặt sân?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.answer", containsString("đặt sân")));
    }

    private record LoginPayload(String email, String password) {}
}
