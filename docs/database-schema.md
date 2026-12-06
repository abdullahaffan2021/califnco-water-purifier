# Firestore Database Schema

Project ID: `califnco-water-purifier-18270` (Standard edition, default database).

## Collections
1. `users/{uid}`: `uid`, `name`, `email`, `phone`, `role` (`customer` | `dealer` | `admin`), `dealerStatus` (`none` | `pending` | `approved` | `rejected`), `createdAt`, `updatedAt`.
2. `dealers/{uid}`: `uid`, `businessName`, `gstNumber`, `licenseNumber`, `contactName`, `email`, `phone`, `address`, `city`, `state`, `pincode`, `status`, `reviewedBy`, `reviewedAt`, `rejectionReason`.
3. `categories/{categoryId}`: 6 categories (`water-purifiers`, `water-dispensers`, `ro-pumps`, `filters`, `membranes`, `spare-parts`).
4. `products/{productId}`: `sku`, `name`, `categoryId`, `categoryName`, `description`, `specifications`, `customerPrice`, `dealerPrice`, `minDealerQty`, `stockQuantity`, `imageUrl`, `galleryUrls`, `isFeatured`, `isBestSeller`, `isActive`.
5. `carts/{uid}`: `uid`, `role`, `items` (`[{ productId, quantity, addedAt }]`), `updatedAt`.
6. `addresses/{addressId}`: `uid`, `label`, `recipientName`, `phone`, `line1`, `city`, `state`, `pincode`, `latitude`, `longitude`, `isDefault`.
7. `orders/{orderId}`: `orderNumber`, `userId`, `userRole`, `items` (immutable price snapshots), `subtotal`, `deliveryFee`, `totalAmount`, `shippingAddress`, `orderStatus`, `paymentStatus`, `paymentId`, `razorpayOrderId`, `statusHistory`.
8. `payments/{paymentId}`: `orderId`, `userId`, `gateway`, `razorpayOrderId`, `razorpayPaymentId`, `amount`, `currency`, `status`, `verifiedAt`.
9. `services/{serviceId}`: `userId`, `serviceType`, `productName`, `preferredDate`, `addressSnapshot`, `issueDescription`, `status`, `technicianNote`, `assignedTo`.
10. `notifications/{notifId}`: `userId`, `title`, `body`, `type`, `referenceId`, `channels` (`{ push, email, sms }`), `isRead`, `createdAt`.
11. `deviceTokens/{tokenId}`: `uid`, `token`, `platform`, `updatedAt`.
