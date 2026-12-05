package sportevent083.DANTsportevent083.sport.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.sport.dto.SportRequest;
import sportevent083.DANTsportevent083.sport.dto.SportResponse;
import sportevent083.DANTsportevent083.sport.service.SportService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sports")
public class SportController {

    private final SportService sportService;

    public SportController(SportService sportService) {
        this.sportService = sportService;
    }

    @GetMapping
    public ResponseEntity<List<SportResponse>> getAllSports() {
        return ResponseEntity.ok(sportService.getAllSports());
    }

    @PostMapping
    public ResponseEntity<SportResponse> createSport(@Valid @RequestBody SportRequest request) {
        SportResponse response = sportService.createSport(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    public ResponseEntity<SportResponse> updateSport(
            @PathVariable Long id,
            @Valid @RequestBody SportRequest request) {
        return ResponseEntity.ok(sportService.updateSport(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteSport(@PathVariable Long id) {
        sportService.deleteSport(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa môn thể thao thành công."));
    }
}
