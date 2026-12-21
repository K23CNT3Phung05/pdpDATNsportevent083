package sportevent083.DANTsportevent083.common.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.PathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import sportevent083.DANTsportevent083.common.dto.ApiResponse;
import sportevent083.DANTsportevent083.common.entity.MediaImage;
import sportevent083.DANTsportevent083.common.repository.MediaImageRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Each owner / organizer / admin keeps a personal image library: upload photos from the device, pick them in any form, delete them when no longer needed.
 * Files are checked by their first bytes (not the browser's claim), renamed to a random id and served at /api/files/images/{name}.
 * Deleting an image removes the record and the file; a venue or product still pointing at it falls back to its sport photo.
 */
@RestController
@RequestMapping("/api")
public class UploadController {

    public record MediaImageResponse(Long id, String url, String name, long sizeBytes, LocalDateTime createdAt) {}

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final int MAX_PER_USER = 200;
    private static final Map<String, MediaType> TYPES = Map.of(
            "jpg", MediaType.IMAGE_JPEG,
            "png", MediaType.IMAGE_PNG,
            "webp", MediaType.parseMediaType("image/webp"),
            "gif", MediaType.IMAGE_GIF);

    private final Path imageDir;
    private final MediaImageRepository images;
    private final UserRepository users;

    public UploadController(@Value("${app.upload.dir:uploads}") String uploadDir, MediaImageRepository images, UserRepository users) {
        this.imageDir = Path.of(uploadDir, "images").toAbsolutePath().normalize();
        this.images = images;
        this.users = users;
    }

    // CN: Danh sach anh da tai len
    @GetMapping("/uploads/images")
    public ApiResponse<List<MediaImageResponse>> myImages(Authentication auth) {
        return ApiResponse.success("OK", images.findByOwnerIdOrderByCreatedAtDesc(me(auth).getId()).stream().map(UploadController::toResponse).toList());
    }

    // CN: Tai anh len (anh san, san pham...)
    @PostMapping(value = "/uploads/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<MediaImageResponse> upload(Authentication auth, @RequestParam("file") MultipartFile file) throws IOException {
        User user = me(auth);
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("Chưa chọn ảnh để tải lên.");
        if (file.getSize() > MAX_BYTES) throw new IllegalArgumentException("Ảnh tối đa 5 MB.");
        if (images.findByOwnerIdOrderByCreatedAtDesc(user.getId()).size() >= MAX_PER_USER) {
            throw new IllegalStateException("Kho ảnh đã đủ " + MAX_PER_USER + " ảnh. Hãy xóa bớt ảnh không dùng.");
        }
        byte[] head = new byte[12];
        int read;
        try (InputStream in = file.getInputStream()) { read = in.readNBytes(head, 0, head.length); }
        String ext = detect(head, read);
        if (ext == null) throw new IllegalArgumentException("Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.");

        Files.createDirectories(imageDir);
        String name = UUID.randomUUID() + "." + ext;
        try (InputStream in = file.getInputStream()) { Files.copy(in, imageDir.resolve(name)); }

        MediaImage image = new MediaImage();
        image.setOwnerId(user.getId());
        image.setFileName(name);
        image.setOriginalName(cleanName(file.getOriginalFilename()));
        image.setSizeBytes(file.getSize());
        return ApiResponse.success("Đã thêm ảnh vào kho", toResponse(images.save(image)));
    }

    // CN: Xoa anh da tai
    @DeleteMapping("/uploads/images/{id}")
    public ApiResponse<Void> delete(Authentication auth, @PathVariable Long id) throws IOException {
        User user = me(auth);
        MediaImage image = images.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy ảnh trong kho."));
        if (!image.getOwnerId().equals(user.getId())) throw new SecurityException("Ảnh này không thuộc kho của bạn.");
        images.delete(image);
        Files.deleteIfExists(imageDir.resolve(image.getFileName()).normalize());
        return ApiResponse.success("Đã xóa ảnh khỏi kho", null);
    }

    // CN: Tra file anh cho trinh duyet
    @GetMapping("/files/images/{name:[0-9a-f\\-]{36}\\.(?:jpg|png|webp|gif)}")
    public ResponseEntity<Resource> image(@PathVariable String name) {
        Path file = imageDir.resolve(name).normalize();
        if (!file.startsWith(imageDir) || !Files.isRegularFile(file)) return ResponseEntity.notFound().build();
        MediaType type = TYPES.get(name.substring(name.lastIndexOf('.') + 1));
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                .body(new PathResource(file));
    }

    private User me(Authentication auth) {
        if (auth == null || auth.getName() == null) throw new SecurityException("Bạn cần đăng nhập.");
        return users.findByEmailIgnoreCase(auth.getName()).orElseThrow(() -> new SecurityException("Bạn cần đăng nhập."));
    }

    private static MediaImageResponse toResponse(MediaImage m) {
        return new MediaImageResponse(m.getId(), "/api/files/images/" + m.getFileName(), m.getOriginalName(), m.getSizeBytes(), m.getCreatedAt());
    }

    private static String cleanName(String original) {
        if (original == null) return null;
        String base = original.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1).trim();
        return base.length() > 160 ? base.substring(0, 160) : base;
    }

    /** Recognises the image formats we accept from their magic numbers. */
    private static String detect(byte[] b, int n) {
        if (n >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return "jpg";
        if (n >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "png";
        if (n >= 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') return "gif";
        if (n >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "webp";
        return null;
    }
}
