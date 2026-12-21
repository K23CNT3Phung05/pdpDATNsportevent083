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
        LocalDateTime createdAt,
        String courtName,
        String serveSlot,
        java.time.LocalDate serveDate,
        Long servedBookingId,
        String customerName,
        String deliveryNote,
        /** When the customer said the transfer was made; the shop then checks its account. */
        java.time.LocalDateTime transferClaimedAt,
        /** Home delivery: carrier, waybill or shipper phone, when it left the shop, and why a shop cancelled. */
        String carrier,
        String trackingCode,
        java.time.LocalDateTime shippedAt,
        String cancelReason,
        /** Home delivery: shipping fee included in totalAmount, and the days the customer can expect it. */
        Double shippingFee,
        java.time.LocalDate expectedFrom,
        java.time.LocalDate expectedTo,
        Double distanceKm
) {
    /** Same order, with where and when to serve it filled in. */
    public OrderResponse withServe(String court, String slot, java.time.LocalDate date, String customer) {
        return new OrderResponse(id, orderCode, userId, productId, bookingId, productName, quantity, unitPrice, totalAmount, status,
                fulfillmentType, venueId, venueName, shippingAddress, phone, paymentMethod, paymentStatus, createdAt,
                court, slot, date, servedBookingId, customerName != null ? customerName : customer, deliveryNote, transferClaimedAt, carrier, trackingCode, shippedAt, cancelReason, shippingFee, expectedFrom, expectedTo, distanceKm);
    }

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
                order.getCreatedAt(),
                order.getCourtName(),
                order.getServeSlot(),
                order.getServeDate(),
                order.getServedBookingId(),
                order.getCustomerName(),
                order.getDeliveryNote(),
                order.getTransferClaimedAt(),
                order.getCarrier(),
                order.getTrackingCode(),
                order.getShippedAt(),
                order.getCancelReason(),
                order.getShippingFee(),
                order.getExpectedFrom(),
                order.getExpectedTo(),
                order.getDistanceKm()
        );
    }
}
