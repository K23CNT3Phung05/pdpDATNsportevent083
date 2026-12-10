package sportevent083.DANTsportevent083;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** VNPay with test keys: signed URL, tampered callback rejected, valid callback pays the booking once. */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:vnpaydb;MODE=MySQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE",
        "vnpay.tmn-code=TESTCODE",
        "vnpay.hash-secret=TESTSECRET0123456789",
        "vnpay.return-url=http://localhost:5173/payment/vnpay-return"
})
class VnPayFlowTest {

    private static final String SECRET = "TESTSECRET0123456789";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    private String token(String email, String password) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("token").asText();
    }

    private static String sign(Map<String, String> fields) throws Exception {
        String data = new TreeMap<>(fields).entrySet().stream()
                .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.US_ASCII) + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.US_ASCII))
                .collect(Collectors.joining("&"));
        Mac mac = Mac.getInstance("HmacSHA512");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
        return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void vnPaySignedUrlAndCallbackPayBookingOnce() throws Exception {
        String owner = token("owner@sportevent.vn", "Owner@123");
        String customer = token("customer@sportevent.vn", "Customer@123");

        MvcResult venueRes = mockMvc.perform(post("/api/venues").header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"San VNPay","address":"3 Pasteur, Quan 1, TP.HCM","pricePerHour":200000,
                                 "sportName":"Bóng đá","latitude":10.7769,"longitude":106.7009,"slots":"17:00 - 18:30,19:00 - 20:30"}
                                """))
                .andExpect(status().isCreated()).andReturn();
        long venueId = objectMapper.readTree(venueRes.getResponse().getContentAsString()).get("id").asLong();
        MvcResult bookingRes = mockMvc.perform(post("/api/bookings").header("Authorization", "Bearer " + customer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"venueId":%d,"bookingDate":"%s","timeSlot":"19:00 - 20:30","customerName":"Khach VNPay",
                                 "customerPhone":"0904000004","paymentMethod":"CASH"}
                                """.formatted(venueId, LocalDate.now().plusDays(4))))
                .andExpect(status().isCreated()).andReturn();
        JsonNode booking = objectMapper.readTree(bookingRes.getResponse().getContentAsString());
        long bookingId = booking.get("id").asLong();
        long total = Math.round(booking.get("totalPrice").asDouble());

        mockMvc.perform(get("/api/payments/vnpay/status")).andExpect(jsonPath("$.enabled").value(true));

        // 1. Signed URL with the amount due ×100 and a valid signature
        MvcResult urlRes = mockMvc.perform(post("/api/payments/vnpay/create").header("Authorization", "Bearer " + customer)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"bookingId\":" + bookingId + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payUrl", startsWith("https://sandbox.vnpayment.vn/")))
                .andReturn();
        String url = objectMapper.readTree(urlRes.getResponse().getContentAsString()).get("payUrl").asText();
        Map<String, String> sent = new TreeMap<>();
        for (String pair : url.substring(url.indexOf('?') + 1).split("&")) {
            String[] kv = pair.split("=", 2);
            sent.put(kv[0], URLDecoder.decode(kv[1], StandardCharsets.US_ASCII));
        }
        String givenHash = sent.remove("vnp_SecureHash");
        org.junit.jupiter.api.Assertions.assertEquals(sign(sent), givenHash);
        org.junit.jupiter.api.Assertions.assertEquals(String.valueOf(total * 100), sent.get("vnp_Amount"));

        // 2. What VNPay sends back after paying
        Map<String, String> back = new TreeMap<>();
        back.put("vnp_TmnCode", "TESTCODE");
        back.put("vnp_Amount", sent.get("vnp_Amount"));
        back.put("vnp_TxnRef", sent.get("vnp_TxnRef"));
        back.put("vnp_ResponseCode", "00");
        back.put("vnp_TransactionStatus", "00");
        back.put("vnp_TransactionNo", "14123456");
        back.put("vnp_OrderInfo", sent.get("vnp_OrderInfo"));
        String hash = sign(back);

        // tampered amount -> invalid signature
        mockMvc.perform(get("/api/payments/vnpay/ipn").params(toParams(back, hash, "vnp_Amount", "100")))
                .andExpect(jsonPath("$.RspCode").value("97"));
        // valid -> recorded; second time -> already confirmed
        mockMvc.perform(get("/api/payments/vnpay/ipn").params(toParams(back, hash, null, null)))
                .andExpect(jsonPath("$.RspCode").value("00"));
        mockMvc.perform(get("/api/payments/vnpay/return").params(toParams(back, hash, null, null)))
                .andExpect(jsonPath("$.paid").value(true))
                .andExpect(jsonPath("$.applied").value(false));
        mockMvc.perform(get("/api/payments/vnpay/ipn").params(toParams(back, hash, null, null)))
                .andExpect(jsonPath("$.RspCode").value("02"));

        mockMvc.perform(get("/api/bookings/my-bookings").header("Authorization", "Bearer " + customer))
                .andExpect(jsonPath("$[?(@.id == " + bookingId + ")].paymentStatus", hasItem("SUCCESS")))
                .andExpect(jsonPath("$[?(@.id == " + bookingId + ")].paymentMethod", hasItem("VNPAY")));
        mockMvc.perform(get("/api/bookings/" + bookingId + "/logs").header("Authorization", "Bearer " + customer))
                .andExpect(jsonPath("$[?(@.action == 'Thanh toán')]").isNotEmpty());
    }

    private static org.springframework.util.MultiValueMap<String, String> toParams(Map<String, String> fields, String hash,
                                                                                 String overrideKey, String overrideValue) {
        org.springframework.util.LinkedMultiValueMap<String, String> m = new org.springframework.util.LinkedMultiValueMap<>();
        fields.forEach(m::add);
        if (overrideKey != null) m.set(overrideKey, overrideValue);
        m.add("vnp_SecureHash", hash);
        return m;
    }
}
