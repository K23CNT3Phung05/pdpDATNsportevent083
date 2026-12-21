package sportevent083.DANTsportevent083.news.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.news.dto.NewsRequest;
import sportevent083.DANTsportevent083.news.dto.NewsResponse;
import sportevent083.DANTsportevent083.news.service.NewsService;

import java.util.List;
import java.util.Map;

// CN: API tin tức: xem công khai, admin đăng/sửa/xóa
@RestController
@RequestMapping("/api/news")
public class NewsController {

    private final NewsService newsService;

    public NewsController(NewsService newsService) {
        this.newsService = newsService;
    }

    // CN: Tin tuc - danh sach
    @GetMapping
    public ResponseEntity<List<NewsResponse>> getAllNews(@RequestParam(required = false) String category) {
        return ResponseEntity.ok(newsService.getAllNews(category));
    }

    // CN: Tin tuc - chi tiet
    @GetMapping("/{id}")
    public ResponseEntity<NewsResponse> getNewsById(@PathVariable Long id) {
        return ResponseEntity.ok(newsService.getNewsById(id));
    }

    // CN: Tin tuc - them
    @PostMapping
    public ResponseEntity<NewsResponse> createNews(@Valid @RequestBody NewsRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(newsService.createNews(request));
    }

    // CN: Tin tuc - sua
    @PutMapping("/{id}")
    public ResponseEntity<NewsResponse> updateNews(@PathVariable Long id, @Valid @RequestBody NewsRequest request) {
        return ResponseEntity.ok(newsService.updateNews(id, request));
    }

    // CN: Tin tuc - xoa
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteNews(@PathVariable Long id) {
        newsService.deleteNews(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa tin tức thành công."));
    }
}
