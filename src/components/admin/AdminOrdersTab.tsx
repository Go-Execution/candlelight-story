import {
  Ban,
  Check,
  CheckSquare,
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Gift,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import {
  cancelOrderAndRestock,
  createManualOrder,
  deleteOrder,
  formatMoney,
  Order,
  ORDER_STATUS_LABELS,
  OrderStatus,
  PaymentStatus,
  refreshAdminCloudData,
  ShippingMethodType,
  showStoreToast,
  updateOrderCustomerAndAddress,
  updateOrderPaymentStatus,
  updateOrderStatus,
  updateOrderTracking,
  useEcommerceStore,
} from "@/lib/ecommerce-store";
import { verifyReturnedStripeSession } from "@/lib/supabase";

const STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  pending: "bg-amber-100 text-amber-900 border-amber-300",
  processing: "bg-sky-100 text-sky-900 border-sky-300",
  packed: "bg-indigo-100 text-indigo-900 border-indigo-300",
  shipped: "bg-emerald-100 text-emerald-900 border-emerald-300",
  delivered: "bg-sage/40 text-midnight border-earth/40",
  cancelled: "bg-red-100 text-red-900 border-red-300",
};

const PAYMENT_BADGE_STYLES: Record<PaymentStatus, string> = {
  paid: "bg-emerald-50 text-emerald-800 border-emerald-300",
  awaiting_stripe: "bg-amber-50 text-amber-800 border-amber-300",
  refunded: "bg-stone-100 text-stone-700 border-stone-300",
  failed: "bg-red-50 text-red-800 border-red-300",
};

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  paid: "Paid",
  awaiting_stripe: "Awaiting Stripe",
  refunded: "Refunded",
  failed: "Failed",
};

function getCarrierTrackingUrl(carrier: string, trackingNumber: string): string {
  const num = encodeURIComponent(trackingNumber.trim());
  if (!num) return "";
  switch (carrier.toUpperCase()) {
    case "USPS":
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${num}`;
    case "UPS":
      return `https://www.ups.com/track?tracknum=${num}`;
    case "FEDEX":
      return `https://www.fedex.com/fedextrack/?trknbr=${num}`;
    case "DHL":
      return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${num}`;
    default:
      return "";
  }
}

type DateFilter = "all" | "today" | "7d" | "30d";
type SortOrder = "newest" | "oldest" | "total_desc" | "total_asc";

export function AdminOrdersTab({
  initialSelectedOrderId = null,
  onClearInitialOrder,
}: {
  initialSelectedOrderId?: string | null;
  onClearInitialOrder?: () => void;
}) {
  const state = useEcommerceStore();
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [paymentFilter, setPaymentFilter] = useState<"all" | PaymentStatus>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [sortBy, setSortBy] = useState<SortOrder>("newest");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialSelectedOrderId,
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [printSlipOrder, setPrintSlipOrder] = useState<Order | null>(null);
  const [printInvoiceOrder, setPrintInvoiceOrder] = useState<Order | null>(null);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const activeSelectedId = selectedOrderId ?? initialSelectedOrderId;
  const selectedOrder =
    state.orders.find((o) => o.id === activeSelectedId) ?? null;

  const countsByStatus = useMemo(() => {
    const counts: Record<"all" | OrderStatus, number> = {
      all: state.orders.length,
      pending: 0,
      processing: 0,
      packed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of state.orders) {
      counts[o.orderStatus] += 1;
    }
    return counts;
  }, [state.orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nowMs = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const list = state.orders.filter((order) => {
      if (statusFilter !== "all" && order.orderStatus !== statusFilter) return false;
      if (paymentFilter !== "all" && order.paymentStatus !== paymentFilter) return false;

      if (dateFilter !== "all") {
        const orderTime = new Date(order.createdAt).getTime();
        if (dateFilter === "today" && orderTime < startOfToday.getTime()) return false;
        if (dateFilter === "7d" && nowMs - orderTime > 7 * 86400_000) return false;
        if (dateFilter === "30d" && nowMs - orderTime > 30 * 86400_000) return false;
      }

      if (!q) return true;
      const matchesItems = order.items.some(
        (i) => i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q),
      );
      return (
        order.id.toLowerCase().includes(q) ||
        order.customer.fullName.toLowerCase().includes(q) ||
        order.customer.email.toLowerCase().includes(q) ||
        order.trackingNumber.toLowerCase().includes(q) ||
        order.shippingAddress.city.toLowerCase().includes(q) ||
        matchesItems
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === "total_desc") return b.total - a.total;
      if (sortBy === "total_asc") return a.total - b.total;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [dateFilter, paymentFilter, searchQuery, sortBy, state.orders, statusFilter]);

  const filteredRevenue = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.orderStatus !== "cancelled")
        .reduce((s, o) => s + o.total, 0),
    [filteredOrders],
  );

  const exportOrdersCsv = (ordersToExport: Order[]) => {
    const headers = [
      "Order ID",
      "Created At",
      "Customer Name",
      "Customer Email",
      "Order Status",
      "Payment Status",
      "Items",
      "Discount Code",
      "Total USD",
      "Carrier",
      "Tracking Number",
      "Street",
      "City",
      "State",
      "Postal Code",
    ];
    const rows = ordersToExport.map((o) => [
      o.id,
      o.createdAt,
      `"${o.customer.fullName.replace(/"/g, '""')}"`,
      o.customer.email,
      o.orderStatus,
      o.paymentStatus,
      `"${o.items.map((i) => `${i.name} x${i.quantity}`).join("; ")}"`,
      o.discountCode,
      o.total.toFixed(2),
      o.trackingCarrier,
      o.trackingNumber,
      `"${o.shippingAddress.street.replace(/"/g, '""')}"`,
      `"${o.shippingAddress.city}"`,
      o.shippingAddress.state,
      o.shippingAddress.postalCode,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `madeleine-lucia-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showStoreToast(`Exported ${ordersToExport.length} order(s) to CSV`);
  };

  const toggleSelectOrder = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allFilteredSelected =
    filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds.has(o.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredOrders.map((o) => o.id)));
    }
  };

  const runBulkStatus = (nextStatus: OrderStatus) => {
    const ids = Array.from(selectedIds);
    for (const id of ids) {
      updateOrderStatus(id, nextStatus);
    }
    setSelectedIds(new Set());
    showStoreToast(`${ids.length} order(s) updated to ${ORDER_STATUS_LABELS[nextStatus]}`);
  };

  const handleRefreshCloud = async () => {
    setRefreshing(true);
    await refreshAdminCloudData();
    setRefreshing(false);
    showStoreToast("Orders refreshed from database");
  };

  const closeDetail = () => {
    setSelectedOrderId(null);
    if (onClearInitialOrder) onClearInitialOrder();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-earth">
            Fulfillment, Dispatch & Invoices
          </p>
          <h2 className="mt-1 font-display text-4xl text-midnight">Order Management</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              void handleRefreshCloud();
            }}
            className="inline-flex items-center gap-1.5 border border-border bg-ivory px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[.14em] text-charcoal hover:border-midnight"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} /> Sync
          </button>
          <button
            type="button"
            onClick={() => exportOrdersCsv(filteredOrders)}
            className="inline-flex items-center gap-1.5 border border-midnight bg-ivory px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.14em] text-midnight transition hover:bg-midnight hover:text-primary-foreground"
          >
            <Download size={13} /> Export CSV ({filteredOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setManualOrderOpen(true)}
            className="inline-flex items-center gap-1.5 bg-midnight px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.15em] text-primary-foreground transition hover:bg-earth"
          >
            <Plus size={14} /> Create Manual Order
          </button>
        </div>
      </div>

      {/* Quick Order Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="border border-border bg-card p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
            Pending
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">{countsByStatus.pending}</p>
        </div>
        <div className="border border-border bg-card p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
            Processing
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">{countsByStatus.processing}</p>
        </div>
        <div className="border border-border bg-card p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
            Ready / Packed
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">{countsByStatus.packed}</p>
        </div>
        <div className="border border-border bg-card p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
            Shipped + Delivered
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">
            {countsByStatus.shipped + countsByStatus.delivered}
          </p>
        </div>
        <div className="col-span-2 border border-border bg-cream/70 p-3.5 sm:col-span-1">
          <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-earth">
            Filtered Value
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">
            {formatMoney(filteredRevenue)}
          </p>
        </div>
      </div>

      {/* Pipeline Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "All Orders"],
            ["pending", "Pending"],
            ["processing", "Processing"],
            ["packed", "Packed"],
            ["shipped", "Shipped"],
            ["delivered", "Delivered"],
            ["cancelled", "Cancelled"],
          ] as Array<["all" | OrderStatus, string]>
        ).map(([key, label]) => {
          const active = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`inline-flex items-center gap-2 border px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[.14em] transition ${
                active
                  ? "border-midnight bg-midnight text-primary-foreground"
                  : "border-border bg-card text-charcoal hover:border-midnight"
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] ${
                  active ? "bg-ivory/20 text-ivory" : "bg-cream text-midnight"
                }`}
              >
                {countsByStatus[key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Payment, Date Range & Sort */}
      <div className="grid gap-3 border border-border bg-card p-4 md:grid-cols-[1fr_170px_140px_150px]">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Order #MLC, customer, email, city, candle, or tracking..."
            className="w-full border border-border bg-ivory py-2.5 pl-9 pr-8 text-xs outline-none focus:border-midnight"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-midnight"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as "all" | PaymentStatus)}
          aria-label="Filter by payment status"
          className="border border-border bg-ivory px-3 py-2.5 text-xs outline-none focus:border-midnight"
        >
          <option value="all">All Payments</option>
          <option value="paid">Paid</option>
          <option value="awaiting_stripe">Awaiting Stripe</option>
          <option value="refunded">Refunded</option>
          <option value="failed">Failed</option>
        </select>
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as DateFilter)}
          aria-label="Filter by date range"
          className="border border-border bg-ivory px-3 py-2.5 text-xs outline-none focus:border-midnight"
        >
          <option value="all">All Dates</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOrder)}
          aria-label="Sort orders"
          className="border border-border bg-ivory px-3 py-2.5 text-xs outline-none focus:border-midnight"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="total_desc">Highest Total</option>
          <option value="total_asc">Lowest Total</option>
        </select>
      </div>

      {/* Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-midnight bg-powder/45 px-4 py-3 text-xs">
          <span className="font-semibold text-midnight">
            {selectedIds.size} order(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runBulkStatus("processing")}
              className="border border-midnight bg-ivory px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:bg-midnight hover:text-primary-foreground"
            >
              Mark Processing
            </button>
            <button
              type="button"
              onClick={() => runBulkStatus("packed")}
              className="border border-midnight bg-ivory px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:bg-midnight hover:text-primary-foreground"
            >
              Mark Packed
            </button>
            <button
              type="button"
              onClick={() =>
                exportOrdersCsv(filteredOrders.filter((o) => selectedIds.has(o.id)))
              }
              className="border border-midnight bg-ivory px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:bg-midnight hover:text-primary-foreground"
            >
              Export Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2 py-1 text-[10px] uppercase text-muted-foreground hover:text-midnight"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="overflow-x-auto border border-border bg-card">
        <table className="w-full min-w-[880px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-cream/70 text-[10px] font-semibold uppercase tracking-[.15em] text-charcoal">
              <th className="w-10 px-4 py-3.5">
                <input
                  type="checkbox"
                  aria-label="Select all filtered orders"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAll}
                  className="accent-midnight"
                />
              </th>
              <th className="px-3 py-3.5">Order</th>
              <th className="px-4 py-3.5">Date</th>
              <th className="px-4 py-3.5">Customer & Destination</th>
              <th className="px-4 py-3.5">Candles</th>
              <th className="px-4 py-3.5">Total</th>
              <th className="px-4 py-3.5">Payment</th>
              <th className="px-4 py-3.5">Fulfillment</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-sm text-muted-foreground">
                  <p>No orders match your current filters.</p>
                  <button
                    type="button"
                    onClick={() => setManualOrderOpen(true)}
                    className="mt-3 inline-flex items-center gap-1.5 bg-midnight px-4 py-2 text-[10px] font-semibold uppercase tracking-[.15em] text-primary-foreground"
                  >
                    <Plus size={12} /> Create First Manual Order
                  </button>
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => {
                const totalUnits = order.items.reduce((s, i) => s + i.quantity, 0);
                const checked = selectedIds.has(order.id);
                return (
                  <tr
                    key={order.id}
                    onClick={() => setSelectedOrderId(order.id)}
                    className={`cursor-pointer transition hover:bg-ivory/80 ${
                      checked ? "bg-powder/25" : ""
                    }`}
                  >
                    <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select order ${order.id}`}
                        checked={checked}
                        onChange={() => toggleSelectOrder(order.id)}
                        className="accent-midnight"
                      />
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex items-center gap-1.5 font-semibold text-midnight">
                        <span>#{order.id}</span>
                        {order.giftNote && (
                          <span title="Contains Gift Card Note">
                            <Gift size={13} className="text-earth" />
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] uppercase text-muted-foreground">
                        {order.shippingMethod === "express" ? "Express Air" : "Standard"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">
                      {new Date(order.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-midnight">{order.customer.fullName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {order.shippingAddress.city}, {order.shippingAddress.state}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-charcoal">
                        {totalUnits} {totalUnits === 1 ? "candle" : "candles"}
                      </p>
                      <p className="max-w-[190px] truncate text-[11px] text-muted-foreground">
                        {order.items.map((i) => `${i.name} (${i.quantity})`).join(", ")}
                      </p>
                    </td>
                    <td className="px-4 py-4 font-semibold text-midnight">
                      {formatMoney(order.total)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-block border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${PAYMENT_BADGE_STYLES[order.paymentStatus]}`}
                      >
                        {PAYMENT_LABELS[order.paymentStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-block border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${STATUS_BADGE_STYLES[order.orderStatus]}`}
                      >
                        {ORDER_STATUS_LABELS[order.orderStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className="inline-flex items-center gap-1.5 border border-midnight bg-ivory px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.14em] text-midnight transition hover:bg-midnight hover:text-primary-foreground"
                      >
                        <Eye size={12} /> Manage
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Slide-Over Order Fulfillment Drawer */}
      {selectedOrder && (
        <OrderFulfillmentDrawer
          key={selectedOrder.id}
          order={selectedOrder}
          onClose={closeDetail}
          onPrintSlip={() => setPrintSlipOrder(selectedOrder)}
          onPrintInvoice={() => setPrintInvoiceOrder(selectedOrder)}
        />
      )}

      {/* Printables */}
      {printSlipOrder && (
        <PackingSlipModal
          order={printSlipOrder}
          mode="packing_slip"
          onClose={() => setPrintSlipOrder(null)}
        />
      )}
      {printInvoiceOrder && (
        <PackingSlipModal
          order={printInvoiceOrder}
          mode="invoice"
          onClose={() => setPrintInvoiceOrder(null)}
        />
      )}

      {/* Manual Order Modal */}
      {manualOrderOpen && <ManualOrderModal onClose={() => setManualOrderOpen(false)} />}
    </div>
  );
}

function OrderFulfillmentDrawer({
  order,
  onClose,
  onPrintSlip,
  onPrintInvoice,
}: {
  order: Order;
  onClose: () => void;
  onPrintSlip: () => void;
  onPrintInvoice: () => void;
}) {
  const [carrier, setCarrier] = useState(order.trackingCarrier || "USPS");
  const [trackingNum, setTrackingNum] = useState(order.trackingNumber);
  const [internalNotes, setInternalNotes] = useState(order.internalNotes);
  const [statusNote, setStatusNote] = useState("");
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [editingAddress, setEditingAddress] = useState(false);
  const [verifyingStripe, setVerifyingStripe] = useState(false);

  const [editName, setEditName] = useState(order.customer.fullName);
  const [editEmail, setEditEmail] = useState(order.customer.email);
  const [editStreet, setEditStreet] = useState(order.shippingAddress.street);
  const [editApt, setEditApt] = useState(order.shippingAddress.apartment);
  const [editCity, setEditCity] = useState(order.shippingAddress.city);
  const [editState, setEditState] = useState(order.shippingAddress.state);
  const [editZip, setEditZip] = useState(order.shippingAddress.postalCode);
  const [editCountry, setEditCountry] = useState(order.shippingAddress.country);

  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    payment: order.paymentStatus === "paid",
    inspect: order.orderStatus !== "pending",
    wrap: order.orderStatus === "packed" || order.orderStatus === "shipped" || order.orderStatus === "delivered",
    gift: !order.giftNote || order.orderStatus === "packed" || order.orderStatus === "shipped" || order.orderStatus === "delivered",
    label: order.orderStatus === "shipped" || order.orderStatus === "delivered",
  });

  const carrierTrackUrl = getCarrierTrackingUrl(carrier, trackingNum);

  const copyAddress = () => {
    const lines = [
      order.customer.fullName,
      order.shippingAddress.street,
      order.shippingAddress.apartment,
      `${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}`,
      order.shippingAddress.country,
    ]
      .filter(Boolean)
      .join("\n");
    void navigator.clipboard.writeText(lines);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  const handleStatusChange = (nextStatus: OrderStatus) => {
    updateOrderStatus(
      order.id,
      nextStatus,
      statusNote.trim(),
      carrier.trim(),
      trackingNum.trim(),
    );
    setStatusNote("");
    showStoreToast(`Order #${order.id} marked ${ORDER_STATUS_LABELS[nextStatus]}`);
  };

  const handleSaveShippingAndNotes = () => {
    updateOrderTracking(order.id, carrier, trackingNum, internalNotes);
    showStoreToast(`Tracking & studio notes saved for #${order.id}`);
  };

  const handleDispatchNow = () => {
    updateOrderTracking(order.id, carrier, trackingNum, internalNotes);
    updateOrderStatus(
      order.id,
      "shipped",
      statusNote.trim() ||
        (trackingNum.trim()
          ? `Dispatched via ${carrier} (#${trackingNum.trim()})`
          : `Dispatched via ${carrier}`),
      carrier.trim(),
      trackingNum.trim(),
    );
    setStatusNote("");
    showStoreToast(`Order #${order.id} dispatched & customer tracking updated!`);
  };

  const handleSaveAddress = (e: FormEvent) => {
    e.preventDefault();
    updateOrderCustomerAndAddress(
      order.id,
      { fullName: editName.trim(), email: editEmail.trim() },
      {
        street: editStreet.trim(),
        apartment: editApt.trim(),
        city: editCity.trim(),
        state: editState.trim(),
        postalCode: editZip.trim(),
        country: editCountry.trim(),
      },
    );
    setEditingAddress(false);
    showStoreToast(`Customer & shipping address updated for #${order.id}`);
  };

  const handleVerifyStripe = async () => {
    if (!order.stripeSessionId.startsWith("cs_")) {
      showStoreToast("No live Stripe cs_ session ID attached to this order");
      return;
    }
    setVerifyingStripe(true);
    const res = await verifyReturnedStripeSession(order.stripeSessionId, order.id);
    setVerifyingStripe(false);
    if (res.verified && res.paid) {
      updateOrderPaymentStatus(order.id, "paid");
      showStoreToast(`Stripe confirmed order #${order.id} is PAID!`);
    } else if (res.verified) {
      showStoreToast(`Stripe status checked: payment not completed yet`);
    } else {
      showStoreToast(`Could not verify Stripe session (${order.stripeSessionId})`);
    }
  };

  const handleCancelAndRestock = () => {
    const shouldRefund =
      order.paymentStatus === "paid" &&
      window.confirm("Also mark payment status as REFUNDED after cancelling?");
    cancelOrderAndRestock(order.id, shouldRefund);
    showStoreToast(`Order #${order.id} cancelled & stock restored`);
  };

  const handleDeleteOrder = () => {
    if (window.confirm(`Permanently delete order #${order.id}? This cannot be undone.`)) {
      deleteOrder(order.id);
      showStoreToast(`Order #${order.id} deleted`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-midnight/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-ivory shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-cream px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="font-display text-3xl text-midnight">Order #{order.id}</h3>
              <span
                className={`border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${STATUS_BADGE_STYLES[order.orderStatus]}`}
              >
                {ORDER_STATUS_LABELS[order.orderStatus]}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Placed{" "}
              {new Date(order.createdAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPrintInvoice}
              className="inline-flex items-center gap-1 border border-border bg-ivory px-3 py-2 text-[10px] font-semibold uppercase tracking-[.12em] text-midnight hover:border-midnight"
            >
              <FileText size={13} /> Invoice
            </button>
            <button
              type="button"
              onClick={onPrintSlip}
              className="inline-flex items-center gap-1 border border-border bg-ivory px-3 py-2 text-[10px] font-semibold uppercase tracking-[.12em] text-midnight hover:border-midnight"
            >
              <Printer size={13} /> Packing Slip
            </button>
            <button
              type="button"
              aria-label="Close drawer"
              onClick={onClose}
              className="grid size-9 place-items-center border border-border bg-ivory hover:bg-cream"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* 1. Fulfillment Stage Selector */}
          <div className="border border-border bg-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-earth">
              1. Update Fulfillment Stage
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(
                [
                  "pending",
                  "processing",
                  "packed",
                  "shipped",
                  "delivered",
                  "cancelled",
                ] as OrderStatus[]
              ).map((st) => {
                const current = order.orderStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    className={`border px-2 py-2 text-[10px] font-semibold uppercase tracking-wider transition ${
                      current
                        ? "border-midnight bg-midnight text-primary-foreground"
                        : "border-border bg-ivory text-charcoal hover:border-midnight"
                    }`}
                  >
                    {ORDER_STATUS_LABELS[st]}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional timeline note before clicking a stage above..."
              className="mt-3 w-full border border-border bg-ivory px-3 py-2 text-xs outline-none focus:border-midnight"
            />
          </div>

          {/* 2. Studio Packing Checklist */}
          <div className="border border-border bg-card p-5 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.18em] text-earth">
              <ClipboardCheck size={14} /> Studio Fulfillment Checklist
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["payment", "Payment confirmed via Stripe"],
                  ["inspect", "Scent jars & labels inspected"],
                  ["wrap", "Cushioned in protective honeycomb wrap"],
                  [
                    "gift",
                    order.giftNote
                      ? "Handwritten gift card enclosed"
                      : "Thank-you care card included",
                  ],
                  ["label", "Shipping label attached & weighed"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2 border border-border/60 bg-ivory px-3 py-2"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checklist[key])}
                    onChange={() =>
                      setChecklist((c) => ({ ...c, [key]: !c[key] }))
                    }
                    className="accent-midnight"
                  />
                  <span className={checklist[key] ? "line-through text-muted-foreground" : "text-midnight"}>
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* 3. Carrier & Tracking Dispatch Box */}
          <div className="border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.18em] text-earth">
                <Truck size={13} /> 2. Carrier Tracking & Studio Notes
              </p>
              <div className="flex items-center gap-3">
                {carrierTrackUrl && (
                  <a
                    href={carrierTrackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-earth underline"
                  >
                    Live {carrier} Status <ExternalLink size={11} />
                  </a>
                )}
                <a
                  href="/track-order"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-midnight underline"
                >
                  Store Tracker <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-[140px_1fr]">
              <select
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                aria-label="Shipping carrier"
                className="border border-border bg-ivory px-3 py-2.5 text-xs outline-none focus:border-midnight"
              >
                <option value="USPS">USPS</option>
                <option value="UPS">UPS</option>
                <option value="FedEx">FedEx</option>
                <option value="DHL">DHL</option>
              </select>
              <input
                type="text"
                value={trackingNum}
                onChange={(e) => setTrackingNum(e.target.value)}
                placeholder="Enter tracking number (e.g. 940551189922...)"
                className="border border-border bg-ivory px-3.5 py-2.5 font-mono text-xs outline-none focus:border-midnight"
              />
            </div>

            <label className="mt-3 block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
                Internal Studio Notes (Private)
              </span>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Packaging notes, ribbon preference, VIP instructions..."
                className="w-full border border-border bg-ivory p-3 text-xs outline-none focus:border-midnight"
              />
            </label>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveShippingAndNotes}
                className="border border-midnight bg-ivory px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.15em] text-midnight hover:bg-cream"
              >
                Save Tracking / Notes
              </button>
              {order.orderStatus !== "shipped" && order.orderStatus !== "delivered" && (
                <button
                  type="button"
                  onClick={handleDispatchNow}
                  className="inline-flex items-center gap-1.5 bg-midnight px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.15em] text-primary-foreground hover:bg-earth"
                >
                  <Package size={13} /> Save & Mark Shipped
                </button>
              )}
            </div>
          </div>

          {/* 4. Customer & Stripe Record */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="border border-border bg-card p-5 text-xs">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-earth">
                  Customer & Destination
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingAddress((v) => !v)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:text-earth"
                  >
                    <Edit3 size={11} /> {editingAddress ? "Cancel" : "Edit"}
                  </button>
                  <button
                    type="button"
                    onClick={copyAddress}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:text-earth"
                  >
                    {copiedAddr ? <Check size={12} /> : <Copy size={12} />}
                    {copiedAddr ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              {editingAddress ? (
                <form onSubmit={handleSaveAddress} className="mt-3 space-y-2">
                  <input
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full border border-border bg-ivory px-2.5 py-1.5"
                  />
                  <input
                    required
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full border border-border bg-ivory px-2.5 py-1.5"
                  />
                  <input
                    required
                    value={editStreet}
                    onChange={(e) => setEditStreet(e.target.value)}
                    placeholder="Street"
                    className="w-full border border-border bg-ivory px-2.5 py-1.5"
                  />
                  <input
                    value={editApt}
                    onChange={(e) => setEditApt(e.target.value)}
                    placeholder="Apt / Suite"
                    className="w-full border border-border bg-ivory px-2.5 py-1.5"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      required
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      placeholder="City"
                      className="border border-border bg-ivory px-2 py-1.5"
                    />
                    <input
                      required
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      placeholder="State"
                      className="border border-border bg-ivory px-2 py-1.5"
                    />
                    <input
                      required
                      value={editZip}
                      onChange={(e) => setEditZip(e.target.value)}
                      placeholder="ZIP"
                      className="border border-border bg-ivory px-2 py-1.5"
                    />
                  </div>
                  <input
                    required
                    value={editCountry}
                    onChange={(e) => setEditCountry(e.target.value)}
                    placeholder="Country"
                    className="w-full border border-border bg-ivory px-2.5 py-1.5"
                  />
                  <button
                    type="submit"
                    className="w-full bg-midnight py-2 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground"
                  >
                    Save Shipping Details
                  </button>
                </form>
              ) : (
                <>
                  <p className="mt-3 font-semibold text-midnight">{order.customer.fullName}</p>
                  <a
                    href={`mailto:${order.customer.email}?subject=Your Madeleine Lucia Order %23${order.id}`}
                    className="text-earth underline"
                  >
                    {order.customer.email}
                  </a>
                  <div className="mt-3 space-y-0.5 border-t border-border pt-3 text-charcoal">
                    <p>{order.shippingAddress.street}</p>
                    {order.shippingAddress.apartment && <p>{order.shippingAddress.apartment}</p>}
                    <p>
                      {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                      {order.shippingAddress.postalCode}
                    </p>
                    <p>{order.shippingAddress.country}</p>
                  </div>
                </>
              )}
            </div>

            <div className="border border-border bg-card p-5 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.16em] text-earth">
                <ShieldCheck size={13} /> Stripe Payment Record
              </p>
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <select
                    value={order.paymentStatus}
                    onChange={(e) => {
                      updateOrderPaymentStatus(order.id, e.target.value as PaymentStatus);
                      showStoreToast("Payment status updated");
                    }}
                    className="border border-border bg-ivory px-2 py-1 text-[11px] font-semibold outline-none"
                  >
                    <option value="paid">Paid (Stripe)</option>
                    <option value="awaiting_stripe">Awaiting Stripe</option>
                    <option value="refunded">Refunded</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Method:</span>
                  <span className="font-medium text-midnight">
                    {order.paymentMethod === "stripe_payment_link"
                      ? "Stripe Payment Link"
                      : "Stripe Checkout"}
                  </span>
                </div>
                <div>
                  <span className="block text-muted-foreground">Session / Ref ID:</span>
                  <code className="mt-0.5 block break-all bg-ivory px-2 py-1 text-[11px] text-midnight">
                    {order.stripeSessionId}
                  </code>
                </div>
                {order.stripeSessionId.startsWith("cs_") && (
                  <button
                    type="button"
                    disabled={verifyingStripe}
                    onClick={() => {
                      void handleVerifyStripe();
                    }}
                    className="mt-1 inline-flex w-full items-center justify-center gap-1.5 border border-midnight bg-ivory py-2 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:bg-midnight hover:text-primary-foreground"
                  >
                    <CheckSquare size={12} />
                    {verifyingStripe ? "Checking Stripe..." : "Verify with Live Stripe API"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {order.giftNote && (
            <div className="border border-earth/40 bg-powder/35 p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.16em] text-earth">
                <Gift size={13} /> Handwritten Gift Card Requested
              </p>
              <p className="mt-1.5 font-display text-xl italic text-midnight">
                “{order.giftNote}”
              </p>
            </div>
          )}

          {/* 5. Line Items */}
          <div className="border border-border bg-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-earth">
              Line Items ({order.items.reduce((s, i) => s + i.quantity, 0)} units)
            </p>
            <div className="mt-3 divide-y divide-border/70">
              {order.items.map((item) => (
                <div key={item.productId} className="flex items-center gap-3 py-3 first:pt-0">
                  <img src={item.image} alt={item.name} className="h-14 w-12 object-cover" />
                  <div className="flex-1 text-xs">
                    <p className="font-semibold text-midnight">{item.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      SKU: {item.sku} • {item.size}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-semibold text-midnight">
                      {formatMoney(item.price)} × {item.quantity}
                    </p>
                    <p className="text-muted-foreground">
                      {formatMoney(item.price * item.quantity)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatMoney(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-earth">
                  <span>Promo ({order.discountCode})</span>
                  <span>-{formatMoney(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Shipping ({order.shippingMethod})
                </span>
                <span>{order.shippingCost === 0 ? "FREE" : formatMoney(order.shippingCost)}</span>
              </div>
              {order.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span>{formatMoney(order.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 font-display text-2xl text-midnight">
                <span>Total</span>
                <span>{formatMoney(order.total)}</span>
              </div>
            </div>
          </div>

          {/* 6. Activity Log */}
          <div className="border border-border bg-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-earth">
              Order Activity Log
            </p>
            <div className="mt-4 space-y-3">
              {[...order.timeline].reverse().map((ev) => (
                <div key={ev.id} className="border-l-2 border-earth/50 pl-3.5 text-xs">
                  <p className="font-semibold text-midnight">{ev.label}</p>
                  <p className="text-muted-foreground">{ev.note}</p>
                  <p className="text-[10px] text-muted-foreground/80">
                    {new Date(ev.timestamp).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 7. Danger Zone: Cancel & Restock / Delete Order */}
          <div className="flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50/60 p-4 text-xs">
            <div>
              <p className="font-semibold text-red-950">Order Cancellation & Removal</p>
              <p className="text-[11px] text-red-900/80">
                Cancel restores candle inventory automatically. Delete removes test records.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {order.orderStatus !== "cancelled" && (
                <button
                  type="button"
                  onClick={handleCancelAndRestock}
                  className="inline-flex items-center gap-1 border border-amber-700 bg-white px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-amber-900 hover:bg-amber-50"
                >
                  <Ban size={12} /> Cancel & Restock
                </button>
              )}
              <button
                type="button"
                onClick={handleDeleteOrder}
                className="inline-flex items-center gap-1 border border-red-700 bg-white px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-red-800 hover:bg-red-100"
              >
                <Trash2 size={12} /> Delete Order
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ManualOrderModal({ onClose }: { onClose: () => void }) {
  const state = useEcommerceStore();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [street, setStreet] = useState("");
  const [apartment, setApartment] = useState("");
  const [city, setCity] = useState("");
  const [regionState, setRegionState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [shippingMethod, setShippingMethod] = useState<ShippingMethodType>("standard");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("paid");
  const [promoCode, setPromoCode] = useState("");
  const [giftNote, setGiftNote] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);

  const selectedItems = Object.entries(quantities)
    .map(([pid, qty]) => ({ productId: Number(pid), quantity: qty }))
    .filter((i) => i.quantity > 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      showStoreToast("Select at least 1 candle for the manual order");
      return;
    }
    setSaving(true);
    const created = await createManualOrder({
      customer: { fullName: fullName.trim(), email: email.trim() },
      shippingAddress: {
        street: street.trim(),
        apartment: apartment.trim(),
        city: city.trim(),
        state: regionState.trim(),
        postalCode: postalCode.trim(),
        country: "United States",
      },
      items: selectedItems,
      shippingMethod,
      promoCode: promoCode.trim(),
      giftNote: giftNote.trim(),
      paymentStatus,
      internalNotes: internalNotes.trim(),
    });
    setSaving(false);
    if (created) {
      showStoreToast(`Order #${created.id} created`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-midnight/65 p-4 backdrop-blur-xs">
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="my-6 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden bg-ivory shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border bg-cream px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-earth">
              Phone / Instagram / Event Orders
            </p>
            <h3 className="font-display text-3xl text-midnight">Create Manual Order</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 place-items-center border border-border bg-ivory"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Customer Full Name *"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Customer Email *"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
            <input
              required
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street Address *"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight sm:col-span-2"
            />
            <input
              value={apartment}
              onChange={(e) => setApartment(e.target.value)}
              placeholder="Apt / Suite (Optional)"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City *"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
            <input
              required
              value={regionState}
              onChange={(e) => setRegionState(e.target.value)}
              placeholder="State *"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
            <input
              required
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="ZIP Code *"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </div>

          {/* Select Candles */}
          <div className="border border-border bg-card p-4">
            <p className="font-semibold uppercase tracking-wider text-midnight">
              Select Candles & Quantities *
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {state.products.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between border border-border/60 bg-ivory px-3 py-2"
                >
                  <div>
                    <p className="font-medium text-midnight">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatMoney(p.price)} • {p.stock} in stock
                    </p>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={Math.max(0, p.stock)}
                    value={quantities[p.id] ?? 0}
                    onChange={(e) =>
                      setQuantities((prev) => ({
                        ...prev,
                        [p.id]: Number.parseInt(e.target.value, 10) || 0,
                      }))
                    }
                    className="w-16 border border-border bg-card px-2 py-1 text-center font-semibold outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={shippingMethod}
              onChange={(e) => setShippingMethod(e.target.value as ShippingMethodType)}
              className="border border-border bg-card px-3 py-2.5 outline-none focus:border-midnight"
            >
              <option value="standard">Standard Shipping</option>
              <option value="express">Express Air</option>
            </select>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              className="border border-border bg-card px-3 py-2.5 outline-none focus:border-midnight"
            >
              <option value="paid">Paid</option>
              <option value="awaiting_stripe">Awaiting Payment</option>
            </select>
            <input
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Coupon Code (Optional)"
              className="border border-border bg-card px-3 py-2.5 uppercase outline-none focus:border-midnight"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={giftNote}
              onChange={(e) => setGiftNote(e.target.value)}
              placeholder="Customer Gift Card Note (Optional)"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
            <input
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Internal Studio Note (e.g. Instagram DM)"
              className="border border-border bg-card px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-border bg-cream px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="border border-border bg-ivory px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="bg-midnight px-6 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-earth"
          >
            {saving ? "Creating..." : "Save Order"}
          </button>
        </div>
      </form>
    </div>
  );
}

function PackingSlipModal({
  order,
  mode,
  onClose,
}: {
  order: Order;
  mode: "packing_slip" | "invoice";
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-midnight/70 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto bg-white p-8 text-charcoal shadow-2xl">
        <div className="flex items-start justify-between border-b border-border pb-6">
          <div>
            <h3 className="font-display text-3xl text-midnight">
              Madeleine Lucia Candle Co.
            </h3>
            <p className="text-xs text-muted-foreground">
              {mode === "invoice" ? "Official Customer Receipt & Invoice" : "Studio Packing Slip • Hand-Poured"}
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="font-bold text-midnight">Order #{order.id}</p>
            <p>{new Date(order.createdAt).toLocaleDateString()}</p>
            <p className="mt-0.5 uppercase text-earth">{PAYMENT_LABELS[order.paymentStatus]}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-6 text-xs">
          <div>
            <p className="font-semibold uppercase tracking-wider text-muted-foreground">Ship To</p>
            <p className="mt-1 font-semibold text-midnight">{order.customer.fullName}</p>
            <p>{order.customer.email}</p>
            <p>{order.shippingAddress.street}</p>
            {order.shippingAddress.apartment && <p>{order.shippingAddress.apartment}</p>}
            <p>
              {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
              {order.shippingAddress.postalCode}
            </p>
            <p>{order.shippingAddress.country}</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-muted-foreground">
              Delivery Method
            </p>
            <p className="mt-1 font-medium text-midnight">
              {order.shippingMethod === "express" ? "Express Priority Air" : "Standard Ground"}
            </p>
            {order.trackingNumber && (
              <p className="mt-2 font-mono text-[11px]">
                {order.trackingCarrier}: {order.trackingNumber}
              </p>
            )}
          </div>
        </div>

        <table className="mt-6 w-full border-collapse text-xs">
          <thead>
            <tr className="border-y border-border text-left uppercase tracking-wider text-muted-foreground">
              <th className="py-2">SKU</th>
              <th className="py-2">Candle</th>
              <th className="py-2 text-right">Qty</th>
              {mode === "invoice" && <th className="py-2 text-right">Price</th>}
              {mode === "invoice" && <th className="py-2 text-right">Total</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {order.items.map((i) => (
              <tr key={i.productId}>
                <td className="py-2.5 font-mono text-[11px]">{i.sku}</td>
                <td className="py-2.5">
                  <strong>{i.name}</strong> ({i.size}) — {i.fragrance}
                </td>
                <td className="py-2.5 text-right font-bold">{i.quantity}</td>
                {mode === "invoice" && (
                  <td className="py-2.5 text-right">{formatMoney(i.price)}</td>
                )}
                {mode === "invoice" && (
                  <td className="py-2.5 text-right font-semibold">
                    {formatMoney(i.price * i.quantity)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {mode === "invoice" && (
          <div className="mt-5 ml-auto max-w-[230px] space-y-1.5 border-t border-border pt-3 text-xs">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatMoney(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-earth">
                <span>Discount ({order.discountCode})</span>
                <span>-{formatMoney(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span>{order.shippingCost === 0 ? "FREE" : formatMoney(order.shippingCost)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-display text-xl text-midnight">
              <span>Total</span>
              <span>{formatMoney(order.total)}</span>
            </div>
          </div>
        )}

        {order.giftNote && (
          <div className="mt-6 border border-border bg-cream/40 p-4 text-xs">
            <p className="font-semibold uppercase tracking-wider text-earth">Gift Card Message:</p>
            <p className="mt-1 font-display text-lg italic text-midnight">“{order.giftNote}”</p>
          </div>
        )}

        <p className="mt-8 border-t border-border pt-4 text-center font-display text-lg italic text-muted-foreground">
          Thank you for welcoming Madeleine Lucia into your space.
        </p>

        <div className="mt-6 flex justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="border border-border px-4 py-2 text-xs uppercase tracking-wider"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-midnight px-5 py-2 text-xs font-semibold uppercase tracking-wider text-primary-foreground"
          >
            <Printer size={13} /> Print
          </button>
        </div>
      </div>
    </div>
  );
}
