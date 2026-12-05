package sportevent083.DANTsportevent083.news.dto;

import sportevent083.DANTsportevent083.news.entity.NewsArticle;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record NewsResponse(
        Long id,
        String title,
        String category,
        String summary,
        String content,
        String author,
        String image,
        String imageUrl,
        LocalDate date,
        LocalDate publishedDate,
        LocalDateTime createdAt
) {
    public static NewsResponse from(NewsArticle article) {
        return new NewsResponse(
                article.getId(),
                article.getTitle(),
                article.getCategory(),
                article.getSummary(),
                article.getContent(),
                article.getAuthor(),
                article.getImageUrl(),
                article.getImageUrl(),
                article.getPublishedDate(),
                article.getPublishedDate(),
                article.getCreatedAt()
        );
    }
}
