package sportevent083.DANTsportevent083.shop.dto;

import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.entity.FulfillmentType;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.time.LocalDateTime;

public record OrderResponse(
        Long id,
        String orderCode,
        Long userId,
        Long productId,
        Long bookingId,
        String productName,
        Integer quantity,
        Double unitPrice,
        Double totalAmount,
        OrderStatus status,
        FulfillmentType fulfillmentType,
        Long venueId,
        String venueName,
        String shippingAddress,
        String phone,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        LocalDateTime createdAt
) {
    public static OrderResponse from(Order order) {
        return new OrderResponse(
                order.getId(),
                order.getOrderCode(),
                order.getUserId(),
                order.getProductId(),
                order.getBookingId(),
                order.getProductName(),
                order.getQuantity(),
                order.getUnitPrice(),
                order.getTotalAmount(),
                order.getStatus(),
                order.resolvedFulfillmentType(),
                order.getVenueId(),
                order.getVenueName(),
                order.getShippingAddress(),
                order.getPhone(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getCreatedAt()
        );
    }
}
