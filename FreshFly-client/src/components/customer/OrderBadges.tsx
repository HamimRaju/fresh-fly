import { ORDER_STATUS_CLASSES, PAYMENT_STATUS_CLASSES, type OrderStatus, type PaymentStatus } from "../../lib/customer-data";
import { cx } from "../../lib/cx";

/** Shared order/payment status pills (Dashboard, My Orders, Order Details). */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={cx("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", ORDER_STATUS_CLASSES[status])}>
      {status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span className={cx("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", PAYMENT_STATUS_CLASSES[status])}>
      {status}
    </span>
  );
}
