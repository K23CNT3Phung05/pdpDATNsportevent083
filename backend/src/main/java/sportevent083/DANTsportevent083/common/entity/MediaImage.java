package sportevent083.DANTsportevent083.common.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/** One photo in a user's own image library ("kho ảnh"): uploaded once, reused in any venue/product/news/tournament form. */
@Entity
@Table(name = "media_images", indexes = @Index(name = "idx_media_images_owner", columnList = "owner_id"))
@Getter
@Setter
public class MediaImage extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    /** Stored file name under the upload folder, e.g. 3f2a…e1.jpg */
    @Column(name = "file_name", nullable = false, unique = true, length = 64)
    private String fileName;

    /** Name of the file on the user's device, shown as the caption. */
    @Column(name = "original_name", length = 160)
    private String originalName;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;
}
