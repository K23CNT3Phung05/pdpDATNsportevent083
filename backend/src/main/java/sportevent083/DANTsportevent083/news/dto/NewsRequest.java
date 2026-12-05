package sportevent083.DANTsportevent083.news.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record NewsRequest(
        @NotBlank(message = "Tiêu đề bài viết không được để trống")
        @Size(max = 200)
        String title,

        @Size(max = 40)
        String category,

        @Size(max = 500)
        String summary,

        @NotBlank(message = "Nội dung bài viết không được để trống")
        String content,

        @Size(max = 100)
        String author,

        @Size(max = 500)
        String imageUrl,

        LocalDate publishedDate
) {
}
