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
    void testEachRoleKeepsToItsOwnFeatures() throws Exception {
        String ownerToken = loginAndGetToken("owner@sportevent.vn", "Owner@123");
        String organizerToken = loginAndGetToken("organizer@sportevent.vn", "Organizer@123");
        String adminToken = loginAndGetToken("admin@sportevent.vn", "Admin@123");
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");

        // Player actions (book, buy, join a game, register a team, redeem points) are refused before any validation for non-customers.
        String[] playerActions = {"/api/bookings", "/api/bookings/recurring", "/api/shop/orders", "/api/pickups", "/api/pickups/1/join",
                "/api/tournaments/register", "/api/teams", "/api/loyalty/redeem", "/api/payments/vnpay/create", "/api/favorites/1"};
        for (String token : new String[]{ownerToken, organizerToken, adminToken}) {
            for (String path : playerActions) {
                mockMvc.perform(post(path).header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                        .andExpect(status().isForbidden());
            }
        }

        // Admins moderate through /api/admin/** only; partner operations stay with the partner.
        mockMvc.perform(get("/api/venues/my-venues").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/tournaments").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/bookings/owner-bookings").header("Authorization", "Bearer " + organizerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/venues").header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());

        // Each partner still reaches its own channel.
        mockMvc.perform(get("/api/venues/my-venues").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/tournaments/my-tournaments").header("Authorization", "Bearer " + organizerToken))
                .andExpect(status().isOk());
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

        // 1. Chu san (da duoc admin xac minh khi duyet yeu cau doi tac) tao san -> hien thi ngay (APPROVED)
        String venueBody = """
                {
                  "name": "San Test Tich Hop",
                  "address": "123 Le Loi, Quan 1, TP.HCM",
                  "description": "San dat chuan thi dau",
                  "pricePerHour": 200000,
                  "sportName": "Bóng đá",
                  "latitude": 10.7769,
                  "longitude": 106.7009,
                  "slots": "17:00 - 18:30,19:00 - 20:30"
                }
                """;
        MvcResult createVenueRes = mockMvc.perform(post("/api/venues")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(venueBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andReturn();

        long venueId = objectMapper.readTree(createVenueRes.getResponse().getContentAsString()).get("id").asLong();

        // 2. Admin tam an san vi pham (bat buoc co ly do) -> khong con tren trang cong khai
        mockMvc.perform(put("/api/admin/venues/" + venueId + "/hide")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/admin/venues/" + venueId + "/hide")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Thong tin sai su that\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
        mockMvc.perform(get("/api/venues"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + venueId + ")]").isEmpty());

        // 3. Chu san sua lai -> cho duyet lai; admin duyet -> hien thi tro lai
        mockMvc.perform(put("/api/venues/" + venueId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(venueBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"));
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
                // Khung gio trong va dung gio mo cua -> tu xac nhan, chu san khong phai duyet
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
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

        // 6. Cong thanh toan online chua cau hinh -> 409; chuyen khoan -> cho quay xac nhan da nhan tien (PENDING)
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingId\":" + bookingId + ",\"amount\":300000,\"paymentMethod\":\"VNPAY\"}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingId\":" + bookingId + ",\"amount\":300000,\"paymentMethod\":\"BANK_TRANSFER\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"));

        // 7. Customer huy don thanh cong
        mockMvc.perform(patch("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void testOwnerWalkInBooking() throws Exception {
        String ownerToken = loginAndGetToken("owner@sportevent.vn", "Owner@123");
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");

        MvcResult venueRes = mockMvc.perform(post("/api/venues")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"San Dat Ho","address":"1 Nguyen Hue, Quan 1, TP.HCM","pricePerHour":150000,
                                 "sportName":"Bóng đá","latitude":10.7769,"longitude":106.7009,"slots":"17:00 - 18:30,19:00 - 20:30"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long venueId = objectMapper.readTree(venueRes.getResponse().getContentAsString()).get("id").asLong();
        String day = LocalDate.now().plusDays(4).toString();
        String walkIn = """
                {"venueId":%d,"bookingDate":"%s","timeSlot":"17:00 - 18:30","customerName":"Anh Minh",
                 "customerPhone":"0912 345 678","note":"Khach goi dien","paid":true}
                """.formatted(venueId, day);

        // 1. Khach hang khong duoc goi API dat ho -> 403
        mockMvc.perform(post("/api/owner/walk-in-bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(walkIn))
                .andExpect(status().isForbidden());

        // 2. Chu san dat ho -> xac nhan ngay, da thu tien, gia theo bang gia
        mockMvc.perform(post("/api/owner/walk-in-bookings")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(walkIn))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.paymentStatus").value("SUCCESS"))
                .andExpect(jsonPath("$.walkIn").value(true))
                .andExpect(jsonPath("$.customerPhone").value("0912345678"))
                .andExpect(jsonPath("$.totalPrice", greaterThan(0.0)));

        // 3. Khung gio da kin -> khach online khong dat trung duoc
        mockMvc.perform(get("/api/bookings/venue/" + venueId + "/booked-slots?date=" + day))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasItem("17:00 - 18:30")));
        mockMvc.perform(post("/api/owner/walk-in-bookings")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(walkIn))
                .andExpect(status().isConflict());

        // 4. Thieu so dien thoai / ngoai gio mo cua -> 400
        mockMvc.perform(post("/api/owner/walk-in-bookings")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(walkIn.replace("0912 345 678", "12")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/owner/walk-in-bookings")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(walkIn.replace("17:00 - 18:30", "05:00 - 06:00")))
                .andExpect(status().isBadRequest());

        // 5. Lich dat ho hien trong lich chu san, khong lan vao "lich cua toi" cua chu san
        mockMvc.perform(get("/api/bookings/owner-bookings").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.venueId == " + venueId + " && @.walkIn == true)]").isNotEmpty());
        mockMvc.perform(get("/api/bookings/my-bookings").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.walkIn == true)]").isEmpty());
    }

    @Test
    void testSeveralSlotsInOneGoForWalkInAndTournamentRental() throws Exception {
        String ownerToken = loginAndGetToken("owner@sportevent.vn", "Owner@123");
        String organizerToken = loginAndGetToken("organizer@sportevent.vn", "Organizer@123");

        MvcResult venueRes = mockMvc.perform(post("/api/venues")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"San Nhieu Khung","address":"2 Le Loi, Quan 1, TP.HCM","pricePerHour":200000,
                                 "sportName":"Bóng đá","latitude":10.7769,"longitude":106.7009,
                                 "slots":"07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,10:00 - 11:00"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long venueId = objectMapper.readTree(venueRes.getResponse().getContentAsString()).get("id").asLong();
        String day = LocalDate.now().plusDays(12).toString();

        // 1. Khach tai quay choi 2 tieng: chu san giu 2 khung trong mot lan
        String walkIn = """
                {"venueId":%d,"bookingDate":"%s","timeSlots":[%s],"customerName":"Chi Lan","customerPhone":"0987654321","paid":false}
                """;
        mockMvc.perform(post("/api/owner/walk-in-bookings/batch")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(walkIn.formatted(venueId, day, "\"07:00 - 08:00\",\"08:00 - 09:00\"")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].walkIn", everyItem(is(true))));

        // 2. Mot khung da kin thi ca lo khong duoc giu (khung 09:00 van trong)
        mockMvc.perform(post("/api/owner/walk-in-bookings/batch")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(walkIn.formatted(venueId, day, "\"08:00 - 09:00\",\"09:00 - 10:00\"")))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/bookings/venue/" + venueId + "/booked-slots?date=" + day))
                .andExpect(jsonPath("$", not(hasItem("09:00 - 10:00"))));

        // 3. Ban to chuc thue 2 khung con lai trong mot yeu cau, chu san duyet tung khung
        MvcResult tRes = mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + organizerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Giai Thue Ca Ngay","sport":"Bóng đá","location":"San Nhieu Khung",
                                 "startDate":"%s","endDate":"%s","maxTeams":4,"fee":0,"latitude":10.7769,"longitude":106.7009}
                                """.formatted(day, day)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.lat").value(10.7769))
                .andExpect(jsonPath("$.lng").value(106.7009))
                .andReturn();
        long tournamentId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asLong();
        String rental = """
                {"venueId":%d,"tournamentId":%d,"playDate":"%s","timeSlots":["09:00 - 10:00","10:00 - 11:00"],"matchLabel":"Vong bang"}
                """.formatted(venueId, tournamentId, day);
        MvcResult rRes = mockMvc.perform(post("/api/organizer/rental-requests")
                        .header("Authorization", "Bearer " + organizerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(rental))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].status", everyItem(is("PENDING"))))
                .andReturn();
        // Gui lai cung cac khung khi chua duyet -> bi chan
        mockMvc.perform(post("/api/organizer/rental-requests")
                        .header("Authorization", "Bearer " + organizerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(rental))
                .andExpect(status().isConflict());
        for (JsonNode r : objectMapper.readTree(rRes.getResponse().getContentAsString())) {
            mockMvc.perform(put("/api/owner/rental-requests/" + r.get("id").asLong() + "/approve")
                            .header("Authorization", "Bearer " + ownerToken)
                            .contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("APPROVED"));
        }
        mockMvc.perform(get("/api/bookings/venue/" + venueId + "/booked-slots?date=" + day))
                .andExpect(jsonPath("$", hasItems("07:00 - 08:00", "08:00 - 09:00", "09:00 - 10:00", "10:00 - 11:00")));

        // 4. Doi tu rut dang ky truoc khi chot danh sach; ban to chuc khong rut ho duoc qua API nay
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");
        MvcResult regRes = mockMvc.perform(post("/api/tournaments/register")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tournamentId":%d,"teamName":"FC Rut Dang Ky","captainName":"Anh Nam","phone":"0904000009","paymentMethod":"CASH"}
                                """.formatted(tournamentId)))
                .andExpect(status().isCreated())
                .andReturn();
        long regId = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("id").asLong();
        mockMvc.perform(delete("/api/tournaments/registrations/" + regId).header("Authorization", "Bearer " + organizerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/tournaments/registrations/" + regId).header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/tournaments/my-registrations").header("Authorization", "Bearer " + customerToken))
                .andExpect(jsonPath("$[?(@.id == " + regId + ")]").isEmpty());
    }

    @Test
    void testTournamentRegistrationMatchStandingsShopNewsAndAi() throws Exception {
        String organizerToken = loginAndGetToken("organizer@sportevent.vn", "Organizer@123");
        String adminToken = loginAndGetToken("admin@sportevent.vn", "Admin@123");
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");

        // 1. Ban to chuc (da duoc xac minh) tao giai dau -> mo dang ky ngay (OPEN)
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
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andReturn();

        long tournamentId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asLong();

        // 2. Admin chi xem duoc giai trong danh sach quan tri (khong can duyet lai)
        mockMvc.perform(get("/api/admin/tournaments")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + tournamentId + ")]").isNotEmpty());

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

    @Test
    void testCounterOrderIsBroughtToBookedCourtAndPaymentHistory() throws Exception {
        String ownerToken = loginAndGetToken("owner@sportevent.vn", "Owner@123");
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");

        // 1. Chu san co san 2 san con va mon ban tai quay
        MvcResult venueRes = mockMvc.perform(post("/api/venues")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"San Giao Nuoc","address":"5 Ly Tu Trong, Quan 1, TP.HCM","pricePerHour":180000,
                                 "sportName":"Bóng đá","latitude":10.7769,"longitude":106.7009,"slots":"17:00 - 18:30,19:00 - 20:30"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long venueId = objectMapper.readTree(venueRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult productRes = mockMvc.perform(post("/api/shop/owner/products")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Nuoc suoi","price":10000,"stockQuantity":50,"venueId":%d,"fulfillmentType":"ON_SITE"}
                                """.formatted(venueId)))
                .andExpect(status().is2xxSuccessful())
                .andReturn();
        long productId = objectMapper.readTree(productRes.getResponse().getContentAsString()).get("id").asLong();

        // 2. Khach dat san
        MvcResult bookingRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"venueId":%d,"bookingDate":"%s","timeSlot":"19:00 - 20:30","customerName":"Khach Goi Nuoc",
                                 "customerPhone":"0904000004","paymentMethod":"CASH"}
                                """.formatted(venueId, LocalDate.now().plusDays(3))))
                .andExpect(status().isCreated())
                .andReturn();
        long bookingId = objectMapper.readTree(bookingRes.getResponse().getContentAsString()).get("id").asLong();

        // 3. Goi nuoc chon lich dat -> quay biet mang toi san con nao, khung gio nao
        mockMvc.perform(post("/api/shop/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":" + productId + ",\"quantity\":2,\"paymentMethod\":\"CASH\",\"serveBookingId\":" + bookingId + ",\"deliveryNote\":\"Them da\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.servedBookingId").value(bookingId))
                .andExpect(jsonPath("$.courtName", notNullValue()))
                .andExpect(jsonPath("$.serveSlot").value("19:00 - 20:30"))
                .andExpect(jsonPath("$.customerName").value("Khach Goi Nuoc"))
                .andExpect(jsonPath("$.deliveryNote").value("Them da"));

        // 4. Tu lay tai quay -> van gan lich dat nhung khong mang ra san con
        mockMvc.perform(post("/api/shop/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":" + productId + ",\"quantity\":1,\"paymentMethod\":\"CASH\",\"pickupAtCounter\":true,\"serveBookingId\":" + bookingId + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.servedBookingId").value(bookingId))
                .andExpect(jsonPath("$.courtName").doesNotExist());

        // 5. Nguoi khac khong the gan don vao lich dat cua khach
        String otherEmail = "drink_" + System.currentTimeMillis() + "@sportevent.vn";
        MvcResult reg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Khach Khac","email":"%s","password":"Password@123","phone":"093%d","role":"CUSTOMER"}
                                """.formatted(otherEmail, (int) (1000000 + (System.currentTimeMillis() % 8999999)))))
                .andExpect(status().isCreated())
                .andReturn();
        String otherToken = objectMapper.readTree(reg.getResponse().getContentAsString()).get("token").asText();
        mockMvc.perform(post("/api/shop/orders")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":" + productId + ",\"quantity\":1,\"paymentMethod\":\"CASH\",\"serveBookingId\":" + bookingId + "}"))
                .andExpect(status().is4xxClientError());
        // 5b. Chua dat san o san nay thi khong goi mon tai quay duoc
        mockMvc.perform(post("/api/shop/orders")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":" + productId + ",\"quantity\":1,\"paymentMethod\":\"CASH\",\"pickupAtCounter\":true}"))
                .andExpect(status().isConflict());

        // 6. Chu san thay don kem san con can mang toi
        mockMvc.perform(get("/api/shop/owner/orders").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.servedBookingId == " + bookingId + " && @.serveSlot == '19:00 - 20:30')]").isNotEmpty());

        // 7. Lich su thanh toan cua khach co giao dich cua lich dat
        mockMvc.perform(get("/api/payments/my-payments").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.bookingId == " + bookingId + ")]").isNotEmpty());
    }

    @Test
    void testBookingHistoryStockSlipsPagingAndVnPayOff() throws Exception {
        String ownerToken = loginAndGetToken("owner@sportevent.vn", "Owner@123");
        String customerToken = loginAndGetToken("customer@sportevent.vn", "Customer@123");
        String organizerToken = loginAndGetToken("organizer@sportevent.vn", "Organizer@123");

        MvcResult venueRes = mockMvc.perform(post("/api/venues")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"San Nhat Ky","address":"9 Hai Ba Trung, Quan 1, TP.HCM","pricePerHour":160000,
                                 "sportName":"Bóng đá","latitude":10.7769,"longitude":106.7009,"slots":"17:00 - 18:30,19:00 - 20:30"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long venueId = objectMapper.readTree(venueRes.getResponse().getContentAsString()).get("id").asLong();

        // 1. Nhat ky lich dat: tao + huy, ghi ten nguoi thuc hien
        MvcResult bookingRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"venueId":%d,"bookingDate":"%s","timeSlot":"17:00 - 18:30","customerName":"Khach Nhat Ky",
                                 "customerPhone":"0904000004","paymentMethod":"CASH"}
                                """.formatted(venueId, LocalDate.now().plusDays(6))))
                .andExpect(status().isCreated())
                .andReturn();
        long bookingId = objectMapper.readTree(bookingRes.getResponse().getContentAsString()).get("id").asLong();
        mockMvc.perform(patch("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Ban viec dot xuat\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/bookings/" + bookingId + "/logs").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].action").value("Tạo lịch"))
                .andExpect(jsonPath("$[?(@.action == 'Đổi trạng thái' && @.detail =~ /.*Đã hủy.*/)]").isNotEmpty())
                .andExpect(jsonPath("$[?(@.action == 'Đổi trạng thái')].actorName", hasItem(notNullValue())));
        mockMvc.perform(get("/api/bookings/" + bookingId + "/logs").header("Authorization", "Bearer " + organizerToken))
                .andExpect(status().isForbidden());

        // 2. Phieu kho: nhap, xuat qua so ton bi chan, kiem ke, ban hang tu ghi
        MvcResult productRes = mockMvc.perform(post("/api/shop/owner/products")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Nuoc tang luc\",\"price\":15000,\"stockQuantity\":10,\"venueId\":" + venueId + ",\"fulfillmentType\":\"ON_SITE\"}"))
                .andExpect(status().is2xxSuccessful())
                .andReturn();
        long productId = objectMapper.readTree(productRes.getResponse().getContentAsString()).get("id").asLong();
        mockMvc.perform(post("/api/shop/owner/products/" + productId + "/stock")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"IN\",\"quantity\":5,\"note\":\"Nhap tu dai ly\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stockQuantity").value(15));
        mockMvc.perform(post("/api/shop/owner/products/" + productId + "/stock")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"OUT\",\"quantity\":99}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/shop/owner/products/" + productId + "/stock")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"ADJUST\",\"quantity\":12,\"note\":\"Kiem kho cuoi ngay\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stockQuantity").value(12));
        // Goi mon tai quay can lich dat cua khach o san nay
        MvcResult playRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"venueId":%d,"bookingDate":"%s","timeSlot":"19:00 - 20:30","customerName":"Khach Mua Nuoc",
                                 "customerPhone":"0904000004","paymentMethod":"CASH"}
                                """.formatted(venueId, LocalDate.now().plusDays(6))))
                .andExpect(status().isCreated())
                .andReturn();
        long playId = objectMapper.readTree(playRes.getResponse().getContentAsString()).get("id").asLong();
        mockMvc.perform(post("/api/shop/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":" + productId + ",\"quantity\":2,\"paymentMethod\":\"CASH\",\"pickupAtCounter\":true,\"serveBookingId\":" + playId + "}"))
                .andExpect(status().isCreated());
        mockMvc.perform(get("/api/shop/owner/stock-movements?productId=" + productId).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].type").value("SALE"))
                .andExpect(jsonPath("$[0].quantity").value(-2))
                .andExpect(jsonPath("$[0].balanceAfter").value(10))
                .andExpect(jsonPath("$[?(@.type == 'IN' && @.quantity == 5)]").isNotEmpty())
                .andExpect(jsonPath("$[?(@.type == 'ADJUST' && @.balanceAfter == 12)]").isNotEmpty());
        mockMvc.perform(get("/api/shop/owner/stock-movements?productId=" + productId).header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        // 3. Phan trang danh sach san: cung dang mang, tong so trong X-Total-Count
        mockMvc.perform(get("/api/venues?page=0&size=3"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Total-Count"))
                .andExpect(jsonPath("$", hasSize(3)));

        // 4. VNPay chua cau hinh -> tat, khong tao duoc link
        mockMvc.perform(get("/api/payments/vnpay/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));
        mockMvc.perform(post("/api/payments/vnpay/create")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingId\":" + bookingId + "}"))
                .andExpect(status().isConflict());
    }

    private record LoginPayload(String email, String password) {}
}
