import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonClasses } from "../../../src/lib/button-classes";
import { EmptyState } from "../../../src/components/ui/EmptyState";
import { CustomerShell } from "../../../src/components/customer/CustomerSidebar";

/** Stitch "Order not found" state for unknown order references. */
export default function OrderNotFound() {
  return (
    <CustomerShell>
      <EmptyState
        icon={<SearchX className="size-10" />}
        title="Order not found"
        description="We couldn’t find an order matching that reference in your account."
        action={
          <Link href="/orders" className={buttonClasses("primary")}>
            Return to My Orders
          </Link>
        }
      />
    </CustomerShell>
  );
}
