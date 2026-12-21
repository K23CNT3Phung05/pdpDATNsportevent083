package sportevent083.DANTsportevent083.news.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.news.dto.NewsRequest;
import sportevent083.DANTsportevent083.news.dto.NewsResponse;
import sportevent083.DANTsportevent083.news.entity.NewsArticle;
import sportevent083.DANTsportevent083.news.repository.NewsRepository;

import java.time.LocalDate;
import java.util.List;

// CN: Nghiệp vụ quản lý tin tức
@Service
public class NewsService {

    private final NewsRepository newsRepository;

    public NewsService(NewsRepository newsRepository) {
        this.newsRepository = newsRepository;
    }

    public List<NewsResponse> getAllNews(String category) {
        List<NewsArticle> list = (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category))
                ? newsRepository.findByCategoryIgnoreCaseOrderByPublishedDateDescIdDesc(category.trim())
                : newsRepository.findAllByOrderByPublishedDateDescIdDesc();
        return list.stream().map(NewsResponse::from).toList();
    }

    public NewsResponse getNewsById(Long id) {
        NewsArticle article = newsRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài viết với ID: " + id));
        return NewsResponse.from(article);
    }

    @Transactional
    public NewsResponse createNews(NewsRequest request) {
        NewsArticle article = new NewsArticle();
        article.setTitle(request.title().trim());
        article.setCategory(request.category() != null && !request.category().isBlank()
                ? request.category().trim().toUpperCase() : "COMMUNITY");
        article.setSummary(request.summary() != null ? request.summary().trim() : null);
        article.setContent(request.content().trim());
        article.setAuthor(request.author() != null && !request.author().isBlank() ? request.author().trim() : "Ban Biên Tập SportEvent");
        article.setImageUrl(request.imageUrl() != null ? request.imageUrl().trim() : null);
        article.setPublishedDate(request.publishedDate() != null ? request.publishedDate() : LocalDate.now());
        return NewsResponse.from(newsRepository.save(article));
    }

    @Transactional
    public NewsResponse updateNews(Long id, NewsRequest request) {
        NewsArticle article = newsRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài viết với ID: " + id));
        article.setTitle(request.title().trim());
        if (request.category() != null && !request.category().isBlank()) article.setCategory(request.category().trim().toUpperCase());
        if (request.summary() != null) article.setSummary(request.summary().trim());
        article.setContent(request.content().trim());
        if (request.author() != null && !request.author().isBlank()) article.setAuthor(request.author().trim());
        if (request.imageUrl() != null) article.setImageUrl(request.imageUrl().trim());
        if (request.publishedDate() != null) article.setPublishedDate(request.publishedDate());
        return NewsResponse.from(newsRepository.save(article));
    }

    @Transactional
    public void deleteNews(Long id) {
        if (!newsRepository.existsById(id)) {
            throw new IllegalArgumentException("Không tìm thấy bài viết với ID: " + id);
        }
        newsRepository.deleteById(id);
    }
}
