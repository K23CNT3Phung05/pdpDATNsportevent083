package sportevent083.DANTsportevent083.shop.dto;

import sportevent083.DANTsportevent083.shop.entity.Product;
import sportevent083.DANTsportevent083.shop.entity.FulfillmentType;

import java.time.LocalDateTime;

public record ProductResponse(
        Long id,
        String name,
        String category,
        String brand,
        String description,
        Double price,
        Integer stockQuantity,
        String imageUrl,
        LocalDateTime createdAt,
        Long ownerId,
        Long venueId,
        String venueName,
        FulfillmentType fulfillmentType
) {
    public static ProductResponse from(Product product) {
        return from(product, null);
    }

    public static ProductResponse from(Product product, String venueName) {
        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getCategory(),
                product.getBrand(),
                product.getDescription(),
                product.getPrice(),
                product.getStockQuantity(),
                product.getImageUrl(),
                product.getCreatedAt(),
                product.getOwnerId(),
                product.getVenueId(),
                venueName,
                product.resolvedFulfillmentType()
        );
    }
}
