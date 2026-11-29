package sportevent083.DANTsportevent083.sport.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.sport.dto.SportRequest;
import sportevent083.DANTsportevent083.sport.dto.SportResponse;
import sportevent083.DANTsportevent083.sport.service.SportService;

import java.util.List;

@RestController
@RequestMapping("/api/sports")
@CrossOrigin(origins = "http://localhost:8080")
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
}