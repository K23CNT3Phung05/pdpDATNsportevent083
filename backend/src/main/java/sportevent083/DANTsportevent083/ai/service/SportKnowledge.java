package sportevent083.DANTsportevent083.ai.service;

import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Sports know-how the assistant answers without Gemini: rules, technique, tactics and gear for every sport on
 * SportEvent, plus warm-up, injury and nutrition advice that applies to all of them. Gemini, when configured,
 * answers these questions itself; this is the offline answer.
 */
final class SportKnowledge {

    enum Topic { RULES, TECHNIQUE, TACTICS, GEAR, HEALTH }

    static final Map<Topic, String> TOPIC_NAMES = Map.of(
            Topic.RULES, "Luật và cách tính điểm", Topic.TECHNIQUE, "Kỹ thuật cơ bản", Topic.TACTICS, "Chiến thuật",
            Topic.GEAR, "Dụng cụ và trang phục", Topic.HEALTH, "Khởi động, chấn thương, dinh dưỡng");

    /** Accent-free words that point to each topic. Phrases score higher than single words. */
    private static final Map<Topic, List<String>> WORDS = new EnumMap<>(Map.of(
            Topic.RULES, List.of("luat", "luat choi", "luat thi dau", "tinh diem", "cach tinh diem", "mot set", "may set", "hiep", "viet vi",
                    "the vang", "the do", "phat den", "pham loi", "loi giao", "giao bong", "giao cau", "phat bong", "thoi gian tran",
                    "bao nhieu nguoi", "may nguoi", "deuce", "tie break", "kitchen", "nay hai lan", "bi 8", "bi 9", "par", "handicap"),
            Topic.TECHNIQUE, List.of("ky thuat", "cach cam", "cam vot", "cach danh", "cach da", "cach sut", "sut bong", "dap cau", "dap bong",
                    "forehand", "backhand", "thuan tay", "trai tay", "tang bong", "cach boi", "cach tho", "tho khi boi", "nem ro", "dan bong",
                    "chuyen bong", "chan bong", "dap nhay", "boi ech", "boi sai", "cach co", "ra co", "cach giao", "dink", "cach chay", "tu the"),
            Topic.TACTICS, List.of("chien thuat", "doi hinh", "so do", "danh doi", "choi doi", "phoi hop", "vi tri dung", "len luoi",
                    "phong ngu", "tan cong", "pressing", "chien luat", "cach thang", "danh don"),
            Topic.GEAR, List.of("dung cu", "chon vot", "vot nao", "chon giay", "giay nao", "giay da bong", "giay chay", "mua vot", "qua bong",
                    "bong so", "cau nao", "qua cau", "trang phuc", "kinh boi", "mu boi", "chon gay", "gay co", "can vot", "cuoc vot", "do cang",
                    "bao ve", "bang co tay", "gang tay", "mua gi"),
            Topic.HEALTH, List.of("khoi dong", "gian co", "chan thuong", "dau goi", "dau co chan", "bong gan", "lat co chan", "chuot rut",
                    "dau lung", "dau vai", "dau khuyu tay", "tennis elbow", "dinh duong", "an gi", "uong nuoc", "uong gi", "phuc hoi", "dau co",
                    "bai tap", "tap luyen", "the luc", "suc ben", "giam can", "lich tap", "nguoi moi", "moi tap", "bat dau choi", "say nang")));

    private static final String HEALTH = """
            • Khởi động 10–15 phút: chạy nhẹ cho ấm người, xoay các khớp (cổ, vai, hông, gối, cổ chân), giãn cơ động (đá lăng chân, xoay hông, bước dài). Không giãn tĩnh lâu trước khi chơi.
            • Sau buổi tập: đi bộ thả lỏng vài phút rồi giãn cơ tĩnh, mỗi nhóm cơ giữ 20–30 giây.
            • Chấn thương cấp (bong gân, lật cổ chân, va đập): dừng chơi ngay, chườm lạnh 15–20 phút mỗi lần trong 48 giờ đầu, băng ép nhẹ, kê cao chân tay. Không xoa dầu nóng hay chườm nóng lúc mới bị.
            • Chuột rút: dừng lại, kéo giãn nhẹ và giữ cơ bị rút, xoa bóp nhẹ, uống nước có điện giải.
            • Nước: uống khoảng 400–500 ml trước buổi chơi 2 giờ, trong lúc chơi vài ngụm mỗi 15–20 phút; buổi dài trên 60 phút hoặc trời nóng nên dùng nước điện giải.
            • Ăn: bữa chính trước 2–3 giờ; nếu đói, ăn nhẹ (chuối, bánh mì) trước 30–60 phút. Sau buổi tập bổ sung tinh bột và đạm trong khoảng 1–2 giờ.
            • Người mới: 2–3 buổi/tuần, mỗi buổi 45–60 phút, tăng dần cường độ; ngủ đủ giấc để phục hồi.
            • Đau nhiều, sưng to, không đi lại hoặc không chịu lực được, chóng mặt hay đau ngực khi vận động: đi khám bác sĩ, đừng cố chơi tiếp.""";

    private static final Map<String, Map<Topic, String>> SPORTS = new LinkedHashMap<>();

    private static void put(String sport, String rules, String technique, String tactics, String gear) {
        Map<Topic, String> m = new EnumMap<>(Topic.class);
        m.put(Topic.RULES, rules);
        m.put(Topic.TECHNIQUE, technique);
        m.put(Topic.TACTICS, tactics);
        m.put(Topic.GEAR, gear);
        SPORTS.put(sport, m);
    }

    static {
        put("football",
                """
                • Bóng đá 11 người: 2 hiệp 45 phút, mỗi đội 11 người (1 thủ môn). Có luật việt vị: cầu thủ nhận bóng ở phần sân đối phương mà đứng gần khung thành hơn cả bóng lẫn cầu thủ phòng ngự thứ hai từ cuối lên là việt vị.
                • Thẻ vàng là cảnh cáo, 2 thẻ vàng hoặc 1 thẻ đỏ thì bị truất quyền. Lỗi trong vòng cấm bị phạt đền 11 m.
                • Sân 5 và sân 7 người (phổ biến khi thuê sân cỏ nhân tạo) thường chơi 2 hiệp 20–30 phút, thay người tự do và hay bỏ việt vị; luật cụ thể tùy giải hoặc tùy nhóm thống nhất trước trận.
                • Futsal: 5 người, 2 hiệp 20 phút bấm giờ, bóng số 4 ít nảy, không có việt vị; từ lỗi tích lũy thứ 6 trong một hiệp, đội bị phạt đá phạt trực tiếp không hàng rào ở chấm 10 m.""",
                """
                • Chuyền ngắn bằng má trong: xoay mũi chân ra ngoài, chân trụ đặt cạnh bóng, mắt nhìn bóng lúc chạm, theo đà về hướng chuyền.
                • Sút mu bàn chân: chân trụ cạnh bóng, gối chân sút ở trên bóng, duỗi mũi chân, chạm phần giữa bóng để bóng đi thấp và mạnh.
                • Khống chế: thả lỏng bề mặt chạm (má trong, đùi, ngực) để "hút" lực bóng, chạm đầu tiên đẩy bóng ra khoảng trống.
                • Dẫn bóng: chạm nhẹ, giữ bóng gần chân, ngẩng đầu quan sát giữa các lần chạm.""",
                """
                • Sân 5: đội hình 1-2-1 (một chốt, hai biên, một mũi nhọn) hoặc 2-2; luôn có người chốt phía sau khi đồng đội dâng lên.
                • Sân 7: 2-3-1 hoặc 3-2-1 là cân bằng; giữ khoảng cách các tuyến gần nhau, chuyền nhanh 1–2 chạm.
                • Không bóng thì về vị trí, ép người cầm bóng theo cặp; có bóng thì kéo giãn đội hình ra hai biên để mở khoảng trống.""",
                """
                • Giày: sân cỏ nhân tạo dùng đế TF (đinh dăm cao su) hoặc AG; sân futsal trong nhà dùng đế IC phẳng; đế FG đinh cao chỉ hợp cỏ tự nhiên.
                • Bóng số 5 cho người lớn sân 11, số 4 cho futsal và trẻ em.
                • Nên có bọc ống đồng (bảo vệ ống chân) và tất dày; thủ môn dùng găng có đệm ngón."""
        );
        put("badminton",
                """
                • Tính điểm 21 theo mỗi pha bóng (bên nào thắng pha bóng được 1 điểm), trận 3 ván thắng 2. Hòa 20–20 phải hơn 2 điểm, tối đa đến 30 (29–29 thì ai được điểm thứ 30 thắng ván).
                • Giao cầu chéo sân, điểm tiếp xúc cầu phải dưới 1,15 m tính từ mặt sân, mặt vợt hướng lên. Điểm chẵn giao từ ô phải, điểm lẻ giao từ ô trái.
                • Sân đơn: hẹp (bỏ hai hành lang dọc) nhưng dài hết sân; sân đôi: rộng hết sân, khi giao cầu thì ô giao ngắn hơn (bỏ hành lang cuối).
                • Lỗi thường gặp: chạm lưới, cầu rơi ngoài sân, đánh hai lần, vợt sang phần sân đối phương.""",
                """
                • Cầm vợt kiểu bắt tay cho thuận tay; trái tay xoay nhẹ vợt, đặt ngón cái dọc cán để có lực đẩy.
                • Đập cầu: nghiêng người, tay không cầm vợt chỉ lên cầu, đánh ở điểm cao nhất phía trước đầu, cổ tay gập nhanh lúc chạm.
                • Phông cầu cao sâu về cuối sân để có thời gian lùi về; bỏ nhỏ sát lưới khi đối thủ đứng cuối sân.
                • Di chuyển: luôn trở về vị trí giữa sân sau mỗi cú đánh, bước nhún nhẹ khi đối thủ chạm cầu.""",
                """
                • Đánh đơn: điều cầu về bốn góc sân để đối thủ chạy nhiều, xen phông cao sâu với bỏ nhỏ.
                • Đánh đôi: khi tấn công đứng trước – sau (một người đập, một người chặn lưới); khi phòng thủ đứng ngang hai bên.
                • Giao cầu ngắn sát vạch trong đánh đôi để đối thủ khó tấn công ngay.""",
                """
                • Vợt nặng đầu (head heavy) hợp lối đập mạnh, nhẹ đầu hợp phản tạt nhanh; người mới chọn vợt cân bằng, trọng lượng 3U–4U (khoảng 80–88 g), độ cứng thân trung bình.
                • Căng dây 9–10 kg cho người mới; căng quá dễ đau tay và hỏng vợt.
                • Giày cầu lông đế cao su bám sàn, ôm cổ chân; không dùng giày chạy bộ vì dễ lật cổ chân khi di chuyển ngang.
                • Cầu lông vũ cho sân trong nhà, cầu nhựa bền hơn cho tập luyện."""
        );
        put("pickleball",
                """
                • Tính điểm truyền thống: chỉ đội đang giao bóng mới được điểm, ván chơi đến 11 và phải hơn 2 điểm.
                • Giao bóng dưới tay, chéo sân, điểm chạm bóng dưới rốn; mỗi lần chỉ được giao một quả (trừ khi bóng chạm lưới rồi rơi đúng ô thì vẫn tính).
                • Luật nảy hai lần: quả giao và quả trả giao đều phải để bóng nảy rồi mới đánh; sau đó mới được đánh bóng trên không (volley).
                • Vùng bếp (kitchen) sát lưới sâu 2,13 m: không được đánh volley khi đứng trong vùng này hoặc chạm vạch.
                • Đánh đôi gọi điểm 3 số: điểm đội giao – điểm đội nhận – người giao thứ mấy (1 hoặc 2).""",
                """
                • Dink: đánh nhẹ, bóng vồng thấp rơi vào vùng bếp đối phương, gối khụy, mặt vợt mở, đẩy từ vai không vung cổ tay.
                • Trả giao sâu về cuối sân rồi tiến lên vạch bếp.
                • Quả thứ ba (third shot drop): đánh nhẹ rơi vào bếp để có thời gian tiến lên lưới.
                • Giữ vợt trước ngực khi đứng ở lưới để phản xạ volley nhanh.""",
                """
                • Đội nào chiếm được vạch bếp trước thường kiểm soát trận; cả hai người tiến lên cùng nhau, đứng ngang hàng.
                • Kiên nhẫn đánh dink, chờ bóng cao mới tấn công xuống chân đối thủ.
                • Đánh vào giữa hai người đối phương để gây lúng túng ai đỡ.""",
                """
                • Vợt (paddle) composite hoặc graphite, nặng khoảng 220–240 g cho người mới; vợt nặng cho lực, nhẹ cho kiểm soát.
                • Bóng nhựa có lỗ: loại trong nhà lỗ to, nhẹ; loại ngoài trời lỗ nhỏ, cứng hơn.
                • Giày tennis hoặc giày sân trong nhà đế bằng, bám ngang tốt."""
        );
        put("tennis",
                """
                • Điểm trong một game: 0 – 15 – 30 – 40 – thắng game. Hòa 40–40 (deuce) phải thắng liền 2 điểm (advantage rồi game).
                • Set: thắng 6 game và hơn 2; hòa 6–6 thì đánh tie-break đến 7 điểm, hơn 2. Trận phong trào thường 3 set thắng 2 (hoặc 1 set, hay set 8 game tùy giải).
                • Mỗi điểm được giao 2 lần; hỏng cả hai là lỗi kép mất điểm. Bóng giao chạm lưới rồi rơi đúng ô là "let", giao lại.
                • Người giao đổi sau mỗi game; hai bên đổi sân sau các game lẻ.""",
                """
                • Thuận tay (forehand): cầm vợt kiểu semi-western, xoay vai về sau sớm, đánh bóng phía trước người, vung vợt từ thấp lên cao và kết thúc qua vai.
                • Trái tay hai tay: tay không thuận dẫn lực, xoay hông vai, đánh bóng ngang hông.
                • Giao bóng: tung bóng hơi phía trước bên tay thuận, cao hơn tầm với của vợt, bật người lên đánh ở điểm cao nhất.
                • Bước tách (split step) đúng lúc đối thủ chạm bóng để sẵn sàng di chuyển.""",
                """
                • Đánh đơn: đưa bóng sâu và chéo sân là an toàn nhất; đổi hướng dọc dây khi có bóng dễ.
                • Đánh đôi: người ở lưới chặn bóng, người cuối sân đánh sâu; khi đối thủ lên lưới thì lốp bóng qua đầu hoặc đánh xuống chân.
                • Giữ tỉ lệ bóng vào sân cao quan trọng hơn đánh mạnh.""",
                """
                • Người mới chọn vợt mặt rộng (100–105 inch²), nặng khoảng 270–290 g, dây căng vừa phải để đỡ đau khuỷu tay.
                • Cỡ cán vừa tay: nắm vợt còn khoảng một ngón tay giữa đầu ngón và lòng bàn tay.
                • Giày tennis đế chống mòn, hỗ trợ di chuyển ngang; không dùng giày chạy bộ."""
        );
        put("volleyball",
                """
                • Mỗi đội 6 người trên sân. Set đến 25 điểm, hơn 2; set quyết định (set 5) đến 15. Trận thắng 3 trong 5 set (phong trào hay đánh 3 set thắng 2).
                • Tính điểm theo mỗi pha bóng. Mỗi đội chạm tối đa 3 lần để đưa bóng qua lưới (chắn bóng không tính vào 3 lần); một người không chạm hai lần liên tiếp.
                • Khi giành lại quyền giao, đội xoay vị trí một lượt theo chiều kim đồng hồ.
                • Lỗi: chạm lưới, giẫm vạch giữa sân, cầm hoặc ném bóng, giao bóng giẫm vạch cuối.""",
                """
                • Đệm bóng: hai tay khép, cẳng tay phẳng, khuỵu gối, đỡ bóng bằng cẳng tay và đẩy bằng chân, không vung tay.
                • Chuyền bóng cao tay: các ngón tay tạo hình chiếc rổ trên trán, đẩy bóng bằng ngón và duỗi gối.
                • Đập bóng: chạy đà 3 bước, bật hai chân, đánh bóng ở điểm cao nhất phía trước, gập cổ tay.
                • Giao bóng: người mới giao thấp tay cho chắc, sau đó tập giao cao tay.""",
                """
                • Chuyền một – chuyền hai – đập: ưu tiên quả đỡ một chính xác về vị trí chuyền hai.
                • Phòng thủ: hai người chắn ở lưới, các vị trí còn lại khụy thấp sẵn sàng đỡ bóng dội.
                • Giao bóng vào khoảng giữa hai người hoặc vào người đỡ yếu.""",
                """
                • Bóng size 5 cho người lớn; bóng mềm cho người mới tập để đỡ đau tay.
                • Giày bóng chuyền đế cao su bám sàn, đệm gót tốt; nên có bó gối khi tập đỡ bóng ngã người."""
        );
        put("basketball",
                """
                • Mỗi đội 5 người trên sân. Luật FIBA: 4 hiệp × 10 phút (NBA là 12 phút).
                • Ném trong vạch 3 điểm được 2 điểm, ngoài vạch (6,75 m theo FIBA) được 3 điểm, ném phạt 1 điểm.
                • Đội tấn công có 24 giây để ném chạm vành, 8 giây để đưa bóng qua giữa sân; cầu thủ tấn công không đứng quá 3 giây trong vùng cấm.
                • Lỗi chạy bước (đi quá hai bước khi cầm bóng), hai lần dẫn bóng; theo FIBA cầu thủ phạm 5 lỗi cá nhân phải rời sân.
                • Bóng rổ 3x3: một rổ, ván đến 21 điểm hoặc 10 phút, 12 giây tấn công.""",
                """
                • Dẫn bóng: dùng các đầu ngón tay ấn bóng, giữ bóng ngang hông, mắt không nhìn bóng.
                • Ném rổ: chân rộng bằng vai, khuỷu tay thẳng hướng rổ, đẩy bóng bằng đầu ngón và bật cổ tay, kết thúc tay như "thò vào hũ bánh".
                • Lên rổ (layup): bước phải – trái rồi bật lên bằng chân trái (người thuận tay phải), đặt bóng vào bảng.
                • Phòng thủ: khụy thấp, hai tay mở, giữ mình giữa người đối thủ và rổ.""",
                """
                • Tấn công: chuyền nhanh, cắt vào rổ khi người kèm lơ là, dùng chắn người (pick and roll).
                • Phòng thủ kèm người cho đội đồng đều; phòng thủ khu vực (2-3) khi đối thủ ném xa kém.
                • Tranh bóng bật bảng: chặn người (box out) trước rồi mới nhảy.""",
                """
                • Bóng số 7 cho nam, số 6 cho nữ, số 5 cho trẻ em; bóng da tổng hợp cho sân trong nhà, cao su cho sân ngoài trời.
                • Giày cổ cao hoặc cổ vừa, đệm tốt để bảo vệ cổ chân khi bật nhảy."""
        );
        put("table-tennis",
                """
                • Ván đến 11 điểm, phải hơn 2. Trận thường 3 trong 5 ván (hoặc 4 trong 7).
                • Mỗi người giao 2 quả rồi đổi; từ 10–10 thì luân phiên mỗi người 1 quả.
                • Giao bóng: bóng đặt trên lòng bàn tay mở, tung thẳng lên ít nhất 16 cm, đánh khi bóng rơi xuống; bóng phải nảy bên bàn mình rồi qua lưới sang bàn đối phương. Đánh đôi giao chéo từ nửa phải.
                • Bóng giao chạm lưới rồi rơi đúng sang bàn đối phương thì giao lại.""",
                """
                • Cầm vợt kiểu ngang (bắt tay) dễ học cả thuận tay lẫn trái tay.
                • Đánh thuận tay: xoay hông, đánh bóng trước người, kết thúc vợt ngang trán.
                • Giật bóng (topspin): vợt hơi úp, vung từ dưới lên trước, cọ bóng để tạo xoáy lên.
                • Gò bóng (chặn ngắn) khi đối thủ giao ngắn; luôn trở về tư thế chuẩn bị giữa bàn.""",
                """
                • Giao bóng xoáy và ngắn để đối thủ khó tấn công, rồi tấn công quả thứ ba.
                • Đánh vào khuỷu tay thuận của đối thủ (điểm khó chọn thuận hay trái tay).
                • Đổi nhịp: xen bóng xoáy mạnh với bóng không xoáy.""",
                """
                • Người mới chọn cốt vợt tốc độ vừa (ALL hoặc ALL+), mặt cao su gai úp mềm cho dễ kiểm soát.
                • Bóng 40+ ly (đường kính 40 mm) loại 3 sao cho thi đấu.
                • Giày đế cao su mỏng, bám sàn."""
        );
        put("swimming",
                """
                • Bốn kiểu bơi thi đấu: tự do (thường là bơi sải), bơi ếch, bơi ngửa và bơi bướm.
                • Quy tắc an toàn ở hồ: chỉ bơi khi có cứu hộ, trẻ em phải có người lớn đi kèm, không xuống nước khi vừa ăn no hoặc đang đói lả, không chạy nhảy quanh thành hồ.
                • Tuân thủ làn bơi: bơi bên phải làn, nhường người bơi nhanh vượt ở đầu hồ.""",
                """
                • Thở: thở ra đều bằng mũi và miệng khi mặt ở dưới nước, chỉ hít vào khi nghiêng đầu (bơi sải) hoặc ngẩng đầu (bơi ếch).
                • Bơi sải: thân nằm ngang, mắt nhìn đáy hồ, quạt tay hình chữ S dưới bụng, đập chân từ hông, chân duỗi thẳng.
                • Bơi ếch: kéo tay – thở – đạp chân – lướt; lướt đủ lâu mới bắt đầu chu kỳ mới.
                • Người mới tập nổi và thở với phao tay hoặc ván bơi trước, rồi mới tập động tác.""",
                """
                • Bơi giữ sức: nhịp đều, thở mỗi 2–3 lần quạt tay, ưu tiên lướt dài.
                • Tập theo hiệp ngắn (25–50 m) nghỉ giữa hiệp để tăng sức bền dần.""",
                """
                • Kính bơi ôm mặt, chống mờ; mũ bơi silicon giữ tóc và bảo vệ tóc khỏi clo.
                • Đồ bơi ôm người, chất liệu chống clo; người mới có thể dùng ván bơi, phao kẹp chân để tập riêng tay hoặc chân."""
        );
        put("billiards",
                """
                • Pool 8 bi: một người bi trơn (1–7), người kia bi sọc (9–15); đưa hết bi nhóm mình rồi đưa bi 8 vào lỗ đã báo trước thì thắng. Đưa bi 8 vào sớm hoặc vào lỗ sai là thua.
                • Pool 9 bi: cơ phải chạm bi có số nhỏ nhất trên bàn trước; ai đưa bi 9 vào hợp lệ là thắng.
                • Lỗi (bi cái rơi lỗ, không chạm bi mục tiêu trước, không bi nào chạm băng sau va chạm): đối thủ được đặt bi cái ở bất kỳ đâu.
                • Carom 3 băng (bàn không lỗ): bi cái phải chạm băng ít nhất 3 lần trước khi chạm bi mục tiêu thứ hai.""",
                """
                • Tư thế: chân trụ thẳng hướng đường cơ, người cúi thấp, cằm gần cơ, mắt nhìn bi mục tiêu lúc đánh.
                • Cầu tay (bridge) chắc, cách bi cái khoảng 15–20 cm; chỉ cẳng tay đánh, khuỷu tay và vai giữ yên.
                • Đánh giữa bi cái cho bi đi thẳng; đánh trên để bi cái chạy theo, đánh dưới để bi cái lùi về.""",
                """
                • Tính trước vị trí bi cái cho cú tiếp theo, đừng chỉ nghĩ cú đang đánh.
                • Khi không có cú chắc, đánh an toàn để bi cái nằm ở chỗ đối thủ khó đánh.""",
                """
                • Cơ nặng khoảng 18–21 oz (510–600 g), đầu cơ 12–13 mm cho pool; tán phấn đầu cơ trước mỗi lượt để tránh trượt cơ.
                • Găng tay bida giúp cơ trượt đều trên tay cầu."""
        );
        put("golf",
                """
                • Một vòng 18 lỗ; mỗi lỗ có số gậy chuẩn (par 3, 4 hoặc 5). Đánh vòng với tổng số gậy ít nhất là thắng (stroke play).
                • Mỗi người mang tối đa 14 gậy trong túi. Handicap giúp người chơi khác trình độ thi đấu công bằng.
                • Bóng rơi ra ngoài biên (OB) hoặc mất bóng: phạt 1 gậy và đánh lại từ vị trí cũ.
                • Nghi thức: giữ im lặng khi người khác đánh, người ở xa lỗ hơn đánh trước, sửa lại mảng cỏ (divot) và vết bóng trên green.""",
                """
                • Cầm gậy kiểu chồng ngón (overlap) hoặc đan ngón (interlock), lực cầm vừa phải.
                • Tư thế: hai chân rộng bằng vai, gập hông, gối hơi chùng, mắt nhìn bóng.
                • Vung gậy: xoay vai lên đỉnh rồi kéo về bằng hông, giữ đầu ổn định; gạt bóng trên green bằng chuyển động vai như con lắc.""",
                """
                • Chọn gậy theo khoảng cách và chướng ngại; ưu tiên đưa bóng vào fairway hơn đánh xa.
                • Tập kỹ cú gạt và cú đánh gần green, nơi tiết kiệm nhiều gậy nhất.""",
                """
                • Người mới chỉ cần bộ gậy cơ bản: driver, vài gậy sắt (7, 9), gậy kỹ thuật (wedge) và gậy gạt (putter).
                • Giày golf có đinh mềm, găng tay một bên cho tay trên."""
        );
        put("running",
                """
                • Chạy bộ phong trào không có luật thi đấu riêng; ở giải chạy cần chạy đúng đường đua, đeo số áo (bib) và qua điểm tính giờ.
                • Quy tắc an toàn: chạy bên trái đường khi chạy ngoài đường phố để nhìn thấy xe ngược chiều, mặc đồ có phản quang khi chạy tối.""",
                """
                • Tư thế: người hơi đổ về trước từ cổ chân, mắt nhìn xa, vai thả lỏng, tay vung trước – sau, khuỷu tay gập khoảng 90 độ.
                • Bước ngắn, tần số cao (khoảng 170–180 bước/phút), tiếp đất dưới trọng tâm thay vì vươn chân quá xa.
                • Thở theo nhịp, ví dụ hít 2 bước – thở 2 bước; chạy nhẹ đến mức vẫn nói chuyện được.""",
                """
                • Phần lớn quãng chạy trong tuần nên ở cường độ nhẹ; chỉ 1–2 buổi chạy nhanh hoặc chạy biến tốc.
                • Tăng tổng quãng đường mỗi tuần không quá khoảng 10% để tránh chấn thương.""",
                """
                • Giày chạy hợp dáng bàn chân, đệm tốt, rộng mũi; thay giày sau khoảng 500–800 km.
                • Quần áo thoáng khí, tất chống phồng rộp; trời nắng mang mũ và nước."""
        );
    }

    private SportKnowledge() { }

    /** The topic a question asks about, or null. Phrases count more than single words. */
    static Topic topicOf(String normalizedQuestion) {
        Topic best = null;
        int bestScore = 0;
        for (Map.Entry<Topic, List<String>> e : WORDS.entrySet()) {
            int score = 0;
            for (String w : e.getValue()) if (GeminiAiService.hasWord(normalizedQuestion, w)) score += w.contains(" ") ? 3 : 2;
            if (score > bestScore) { best = e.getKey(); bestScore = score; }
        }
        return best;
    }

    static boolean covers(String sportKey) { return sportKey != null && SPORTS.containsKey(sportKey); }

    /** One topic for one sport; health advice is shared by all sports. */
    static String answer(String sportKey, String sportName, Topic topic) {
        if (topic == Topic.HEALTH) return TOPIC_NAMES.get(topic) + (sportName != null ? " khi chơi " + sportName : "") + ":\n" + HEALTH;
        return TOPIC_NAMES.get(topic) + " – " + sportName + ":\n" + SPORTS.get(sportKey).get(topic);
    }

    /** Everything about one sport, for "chi tiết hơn" after a sports answer. */
    static String full(String sportKey, String sportName, Topic already) {
        StringBuilder sb = new StringBuilder("Thêm về " + sportName + ":\n");
        for (Topic t : List.of(Topic.RULES, Topic.TECHNIQUE, Topic.TACTICS, Topic.GEAR)) {
            if (t == already) continue;
            sb.append('\n').append(TOPIC_NAMES.get(t)).append(":\n").append(SPORTS.get(sportKey).get(t)).append('\n');
        }
        return sb.toString().trim();
    }

    static String general() { return HEALTH; }
}
