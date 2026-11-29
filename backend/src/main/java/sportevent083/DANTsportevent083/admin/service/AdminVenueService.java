package sportevent083.DANTsportevent083.admin.service;

import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class AdminVenueService {

    public List<Object> getPendingVenues() {
        // Sau khi hoàn thành package venue, thay List.of() bằng venueRepository.findByStatus("PENDING")
        return List.of();
    }

    public void updateVenueStatus(Long venueId, String status, String reason) {
        // Xử lý logic tìm sân theo ID và cập nhật trạng thái APPROVED/REJECTED kèm lý do
    }
}