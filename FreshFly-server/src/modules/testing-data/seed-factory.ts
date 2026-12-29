import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { computeDiscount } from "../coupons/coupons.service.js";
import { TEST_DATA_BATCH_ID } from "./isolation.js";

const identities = [
  ["Ayesha Rahman", "Dhanmondi", "Road 8"],
  ["Tanvir Hossain", "Mohammadpur", "Ring Road"],
  ["Nusrat Jahan", "Uttara", "Sector 7"],
  ["Mehedi Hasan", "Mirpur", "Section 10"],
  ["Farzana Akter", "Bashundhara", "Block C"],
  ["Imran Chowdhury", "Banasree", "Road 4"],
  ["Sadia Islam", "Lalmatia", "Block B"],
  ["Rafi Ahmed", "Rampura", "East Rampura"],
  ["Maliha Sultana", "Shyamoli", "Ring Road"],
  ["Arif Mahmud", "Gulshan", "Road 21"],
  ["Jannatul Ferdous", "Khilgaon", "Taltola"],
  ["Sabbir Alam", "Adabor", "Road 12"],
] as const;

const orderStatuses = [
  ...Array.from({ length: 6 }, () => "pending_payment" as const),
  ...Array.from({ length: 4 }, () => "confirmed" as const),
  ...Array.from({ length: 5 }, () => "processing" as const),
  ...Array.from({ length: 4 }, () => "out_for_delivery" as const),
  ...Array.from({ length: 5 }, () => "delivered" as const),
  ...Array.from({ length: 4 }, () => "cancelled" as const),
];

const paymentStatuses = ["initiated", "initiated", "failed", "failed", "cancelled", "cancelled"] as const;

export function deterministicObjectId(kind: string, key: string): Types.ObjectId {
  const hex = createHash("sha256")
    .update(`${TEST_DATA_BATCH_ID}:${kind}:${key}`)
    .digest("hex")
    .slice(0, 24);
  return new Types.ObjectId(hex);
}

export function buildSeedFixtureBundle(input: {
  storeId: string;
  categoryId: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const mark = { isTestData: true, seedBatchId: TEST_DATA_BATCH_ID };
  const users = identities.map(([name, area, street], index) => {
    const id = deterministicObjectId("user", String(index + 1));
    const createdAt = new Date(now.getTime() - (index * 9 + 2) * 86_400_000);
    return {
      _id: id,
      email: `ff-test-customer-${String(index + 1).padStart(2, "0")}@example.invalid`,
      name,
      emailVerified: false,
      phone: `+880000000${String(index + 1).padStart(4, "0")}`,
      image: null,
      role: "customer",
      status: "active",
      createdAt,
      updatedAt: createdAt,
      ...mark,
      address: {
        _id: deterministicObjectId("address", String(index + 1)),
        userId: id,
        label: "Home",
        name,
        phone: `+880000000${String(index + 1).padStart(4, "0")}`,
        street: `${street}, House ${10 + index}`,
        apartment: `Flat ${index + 1}B`,
        area,
        city: "Dhaka",
        postalCode: "1200",
        notes: null,
        isDefault: true,
        createdAt,
        updatedAt: createdAt,
        ...mark,
      },
    };
  });

  const fixtureTypes = [
    { type: "normal", stockQty: 200, name: "Normal stock" },
    { type: "low_stock", stockQty: 3, name: "Low stock" },
    { type: "out_of_stock", stockQty: 0, name: "Out of stock" },
    { type: "restock", stockQty: 12, name: "Restock scenario" },
  ] as const;
  const products = fixtureTypes.map((fixture) => ({
    _id: deterministicObjectId("product", fixture.type),
    name: `Internal test fixture — ${fixture.name}`,
    slug: `ff-test-${fixture.type}-${TEST_DATA_BATCH_ID}`,
    sku: `FFTEST-${fixture.type.toUpperCase()}-V1`,
    unit: "500 g pack",
    description: "Private Fresh Fly testing fixture; never displayed in the public catalogue.",
    images: [],
    pricePoisha: 24_000,
    compareAtPoisha: null,
    categoryId: new Types.ObjectId(input.categoryId),
    storeId: new Types.ObjectId(input.storeId),
    stockQty: Number(fixture.stockQty),
    reservedQty: 0,
    status: "active",
    ratingSum: 0,
    ratingAvg: 0,
    reviewCount: 0,
    badges: [],
    createdBy: null,
    testFixtureType: fixture.type,
    createdAt: new Date(now.getTime() - 3 * 86_400_000),
    updatedAt: now,
    ...mark,
  }));
  const normalProduct = products[0]!;

  const couponDocs = [
    {
      key: "percent",
      code: "FFTEST10",
      type: "percent",
      valuePoisha: null,
      valuePercent: 10,
      maxDiscountPoisha: 10_000,
      minSubtotalPoisha: null,
      startsAt: new Date(now.getTime() - 30 * 86_400_000),
      endsAt: null,
      isActive: true,
      usageLimit: null,
      perUserLimit: null,
      usedCount: 0,
    },
    {
      key: "fixed",
      code: "FFTESTFIXED",
      type: "fixed",
      valuePoisha: 3_000,
      valuePercent: null,
      maxDiscountPoisha: null,
      minSubtotalPoisha: null,
      startsAt: null,
      endsAt: null,
      isActive: true,
      usageLimit: null,
      perUserLimit: null,
      usedCount: 0,
    },
    {
      key: "expired",
      code: "FFTESTEXPIRED",
      type: "fixed",
      valuePoisha: 2_000,
      valuePercent: null,
      maxDiscountPoisha: null,
      minSubtotalPoisha: null,
      startsAt: null,
      endsAt: new Date(now.getTime() - 86_400_000),
      isActive: true,
      usageLimit: null,
      perUserLimit: null,
      usedCount: 0,
    },
    {
      key: "limit",
      code: "FFTESTLIMIT",
      type: "fixed",
      valuePoisha: 1_000,
      valuePercent: null,
      maxDiscountPoisha: null,
      minSubtotalPoisha: null,
      startsAt: null,
      endsAt: null,
      isActive: true,
      usageLimit: 1,
      perUserLimit: 1,
      usedCount: 1,
    },
    {
      key: "minimum",
      code: "FFTESTMIN",
      type: "percent",
      valuePoisha: null,
      valuePercent: 15,
      maxDiscountPoisha: 20_000,
      minSubtotalPoisha: 1_000_000,
      startsAt: null,
      endsAt: null,
      isActive: true,
      usageLimit: null,
      perUserLimit: null,
      usedCount: 0,
    },
  ] as const;
  const coupons = couponDocs.map((coupon) => ({
    _id: deterministicObjectId("coupon", coupon.key),
    code: coupon.code,
    type: coupon.type,
    valuePoisha: coupon.valuePoisha,
    valuePercent: coupon.valuePercent,
    maxDiscountPoisha: coupon.maxDiscountPoisha,
    minSubtotalPoisha: coupon.minSubtotalPoisha,
    startsAt: coupon.startsAt,
    endsAt: coupon.endsAt,
    isActive: coupon.isActive,
    usageLimit: coupon.usageLimit,
    perUserLimit: coupon.perUserLimit,
    usedCount: coupon.usedCount,
    applicableProductIds: [],
    applicableStoreIds: [],
    createdAt: new Date(now.getTime() - 2 * 86_400_000),
    updatedAt: now,
    ...mark,
  }));
  const limitCoupon = coupons.find((coupon) => coupon.code === "FFTESTLIMIT")!;
  const redemptionId = deterministicObjectId("redemption", "limit-order");
  const couponOrderId = deterministicObjectId("order", "order-7");

  const quantities = orderStatuses.map((_, index) => 1 + (index % 2));
  const reservedQty = orderStatuses.reduce(
    (sum, status, index) => sum + (status === "pending_payment" ? quantities[index]! : 0),
    0,
  );
  const committedQty = orderStatuses.reduce(
    (sum, status, index) =>
      sum + (status !== "pending_payment" && status !== "cancelled" ? quantities[index]! : 0),
    0,
  );
  normalProduct.stockQty = 200 - committedQty;
  normalProduct.reservedQty = reservedQty;

  const orders = orderStatuses.map((status, index) => {
    const key = `order-${index + 1}`;
    const user = users[index % users.length]!;
    const id = deterministicObjectId("order", key);
    const quantity = quantities[index]!;
    const subtotalPoisha = normalProduct.pricePoisha * quantity;
    const couponCode = index === 6 ? "FFTESTLIMIT" : null;
    const discountPoisha =
      couponCode === "FFTESTLIMIT"
        ? computeDiscount({
            type: "fixed",
            valuePoisha: 1_000,
            valuePercent: null,
            maxDiscountPoisha: null,
            eligibleSubtotalPoisha: subtotalPoisha,
          })
        : 0;
    const deliveryFeePoisha = 8_000;
    const createdAt = new Date(now.getTime() - (index * 3 + 1) * 86_400_000);
    const address = {
      name: user.address.name,
      phone: user.address.phone,
      street: user.address.street,
      apartment: user.address.apartment,
      area: user.address.area,
      city: user.address.city,
      postalCode: user.address.postalCode,
      notes: user.address.notes,
      ...mark,
    };
    const paymentStatus = "unpaid";
    const paymentMethod = status === "pending_payment" ? "sslcommerz" : "cod";
    const paymentIndex = index < paymentStatuses.length ? index : -1;
    const activePaymentAttemptId =
      paymentIndex >= 0 && paymentStatuses[paymentIndex] === "initiated"
        ? deterministicObjectId("payment", String(paymentIndex + 1))
        : null;
    return {
      _id: id,
      publicOrderNo: `#FF-TEST-${String(index + 1).padStart(3, "0")}`,
      userId: user._id,
      idempotencyKey: `${TEST_DATA_BATCH_ID}:${key}`,
      items: [
        {
          productId: normalProduct._id,
          storeId: new Types.ObjectId(input.storeId),
          name: normalProduct.name,
          slug: normalProduct.slug,
          unit: normalProduct.unit,
          image: null,
          pricePoisha: normalProduct.pricePoisha,
          quantity,
          lineSubtotalPoisha: subtotalPoisha,
          ...mark,
        },
      ],
      totals: {
        subtotalPoisha,
        discountPoisha,
        deliveryFeePoisha,
        totalPoisha: subtotalPoisha - discountPoisha + deliveryFeePoisha,
      },
      currency: "BDT",
      address: { ...address, ...mark },
      billingAddress: { ...address, ...mark },
      deliveryMethod: index % 4 === 0 ? "express" : "standard",
      paymentMethod,
      status,
      paymentStatus,
      stockState:
        status === "pending_payment" ? "reserved" : status === "cancelled" ? "released" : "committed",
      couponCode,
      couponRedemptionId: index === 6 ? redemptionId : null,
      fulfilmentGroups: [
        {
          storeId: new Types.ObjectId(input.storeId),
          status,
          productIds: [normalProduct._id],
          ...mark,
        },
      ],
      paymentExpiresAt:
        status === "pending_payment" && index % 2 === 0
          ? new Date(now.getTime() + 30 * 60_000)
          : null,
      activePaymentAttemptId,
      placedAt: createdAt,
      createdAt,
      updatedAt: createdAt,
      ...mark,
    };
  });

  const payments = paymentStatuses.map((status, index) => {
    const order = orders[index]!;
    const createdAt = new Date(order.createdAt.getTime() + 5 * 60_000);
    return {
      _id: deterministicObjectId("payment", String(index + 1)),
      orderId: order._id,
      publicOrderNo: order.publicOrderNo,
      userId: order.userId,
      tranId: `TEST_ONLY_NO_GATEWAY_${String(index + 1).padStart(4, "0")}`,
      amountPoisha: order.totals.totalPoisha,
      currency: "BDT",
      method: "sslcommerz",
      status,
      gatewayUrl: null,
      valId: null,
      bankTranId: null,
      cardBrand: null,
      gatewayStatus: null,
      gatewayValidationStatus: null,
      gatewayResponseRef: null,
      failureReason: null,
      riskHold: false,
      initiatedAt: createdAt,
      confirmedAt: null,
      verifiedAt: null,
      lastNotificationType: null,
      lastCallbackAt: null,
      callbackCount: 0,
      refundRef: null,
      createdAt,
      updatedAt: createdAt,
      ...mark,
    };
  });

  const redemption = {
    _id: redemptionId,
    couponId: limitCoupon._id,
    userId: orders[6]!.userId,
    orderId: couponOrderId,
    discountPoisha: orders[6]!.totals.discountPoisha,
    subtotalPoisha: orders[6]!.totals.subtotalPoisha,
    createdAt: orders[6]!.createdAt,
    updatedAt: orders[6]!.createdAt,
    ...mark,
  };
  const reviews = Array.from({ length: 8 }, (_, index) => {
    const user = users[index]!;
    const product = products[index % products.length]!;
    const createdAt = new Date(now.getTime() - (index + 1) * 5 * 86_400_000);
    return {
      _id: deterministicObjectId("review", String(index + 1)),
      productId: product._id,
      userId: user._id,
      rating: [5, 4, 3, 5, 4, 2, 5, 3][index]!,
      comment: "Internal test review for moderation and rating-display checks.",
      verifiedPurchase: false,
      createdAt,
      updatedAt: createdAt,
      ...mark,
    };
  });

  return {
    users,
    addresses: users.map((user) => user.address),
    products,
    orders,
    payments,
    coupons,
    redemptions: [redemption],
    reviews,
    /** Used by a focused test to prove the linkage is deterministic. */
    couponOrderId,
  };
}

export const seedCounts = {
  customers: identities.length,
  addresses: identities.length,
  products: 4,
  orders: orderStatuses.length,
  payments: paymentStatuses.length,
  coupons: 5,
  redemptions: 1,
  reviews: 8,
};
