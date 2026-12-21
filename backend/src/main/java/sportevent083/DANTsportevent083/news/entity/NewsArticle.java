package sportevent083.DANTsportevent083.news.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

// CN: Bảng bài viết tin tức
@Entity
@Table(name = "news_articles")
@Getter
@Setter
@NoArgsConstructor
public class NewsArticle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 40)
    private String category = "COMMUNITY"; // TOURNAMENT, TIPS, COMMUNITY

    @Column(length = 500)
    private String summary;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(length = 100)
    private String author = "Ban Biên Tập SportEvent";

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(name = "published_date", nullable = false)
    private LocalDate publishedDate = LocalDate.now();

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (publishedDate == null) publishedDate = LocalDate.now();
        if (category == null || category.isBlank()) category = "COMMUNITY";
        if (author == null || author.isBlank()) author = "Ban Biên Tập SportEvent";
    }
}
