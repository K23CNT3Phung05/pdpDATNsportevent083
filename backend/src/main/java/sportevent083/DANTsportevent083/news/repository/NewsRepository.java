package sportevent083.DANTsportevent083.news.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.news.entity.NewsArticle;

import java.util.List;

@Repository
public interface NewsRepository extends JpaRepository<NewsArticle, Long> {
    List<NewsArticle> findAllByOrderByPublishedDateDescIdDesc();
    List<NewsArticle> findByCategoryIgnoreCaseOrderByPublishedDateDescIdDesc(String category);
}
