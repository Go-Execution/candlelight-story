import {
  CheckCircle2,
  Edit3,
  PauseCircle,
  Percent,
  Plus,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { FormEvent, useState } from "react";
import {
  deletePromoCode,
  formatMoney,
  PromoCode,
  showStoreToast,
  togglePromoCode,
  upsertPromoCode,
  useEcommerceStore,
} from "@/lib/ecommerce-store";

export function AdminCouponsTab() {
  const state = useEcommerceStore();
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [type, setType] = useState<PromoCode["type"]>("percentage");
  const [value, setValue] = useState("10");
  const [minSubtotal, setMinSubtotal] = useState("0");
  const [description, setDescription] = useState("");
  const [active, setActive] = useState(true);

  const resetForm = () => {
    setEditingCode(null);
    setCode("");
    setType("percentage");
    setValue("10");
    setMinSubtotal("0");
    setDescription("");
    setActive(true);
  };

  const startEdit = (promo: PromoCode) => {
    setEditingCode(promo.code);
    setCode(promo.code);
    setType(promo.type);
    setValue(String(promo.value));
    setMinSubtotal(String(promo.minSubtotal));
    setDescription(promo.description);
    setActive(promo.active);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;

    const existing = state.promoCodes.find((p) => p.code === normalized);

    upsertPromoCode({
      code: normalized,
      type,
      value: type === "free_shipping" ? 0 : Number.parseFloat(value) || 0,
      minSubtotal: Number.parseFloat(minSubtotal) || 0,
      active,
      usageCount: existing?.usageCount ?? 0,
      description: description.trim() || "Store promotional discount",
    });

    showStoreToast(
      editingCode ? `Coupon ${normalized} updated` : `Coupon ${normalized} created`,
    );
    resetForm();
  };

  const activeCount = state.promoCodes.filter((p) => p.active).length;
  const totalUses = state.promoCodes.reduce((s, p) => s + p.usageCount, 0);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-earth">
          Promotions & Storefront Discounts
        </p>
        <h2 className="mt-1 font-display text-4xl text-midnight">Coupons & Promo Codes</h2>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="border border-border bg-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
            Total Coupons
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">{state.promoCodes.length}</p>
        </div>
        <div className="border border-border bg-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
            Active Now
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">{activeCount}</p>
        </div>
        <div className="border border-border bg-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
            Total Redemptions
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">{totalUses}</p>
        </div>
      </div>

      {/* Create / Edit Coupon Form */}
      <form onSubmit={handleSubmit} className="border border-border bg-card p-6">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-2xl text-midnight">
            <Tag size={17} className="text-earth" />
            {editingCode ? `Edit Coupon: ${editingCode}` : "Create New Coupon"}
          </h3>
          {editingCode && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-midnight"
            >
              <X size={13} /> Cancel Edit
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Coupon Code *
            </span>
            <input
              required
              type="text"
              disabled={Boolean(editingCode)}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. HOLIDAY20"
              className="w-full border border-border bg-ivory px-3.5 py-2.5 font-mono uppercase outline-none focus:border-midnight disabled:opacity-60"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Discount Type
            </span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as PromoCode["type"])}
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            >
              <option value="percentage">Percentage Off (%)</option>
              <option value="fixed">Fixed Dollar Amount ($)</option>
              <option value="free_shipping">Free Standard Shipping</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              {type === "percentage"
                ? "Percentage (%)"
                : type === "fixed"
                  ? "Amount ($)"
                  : "Shipping Value"}
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={type === "free_shipping"}
              value={type === "free_shipping" ? "0" : value}
              onChange={(e) => setValue(e.target.value)}
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight disabled:opacity-45"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Min Order Subtotal ($)
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={minSubtotal}
              onChange={(e) => setMinSubtotal(e.target.value)}
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>

          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Description (Shown in Admin)
            </span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Winter celebration 20% off on orders over $30"
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>

          <div className="flex items-end gap-3">
            <label className="flex cursor-pointer items-center gap-2 pb-2.5 font-medium text-midnight">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-midnight"
              />
              <span>Active</span>
            </label>
            <button
              type="submit"
              className="flex flex-1 items-center justify-center gap-1.5 bg-midnight px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.15em] text-primary-foreground transition hover:bg-earth"
            >
              <Plus size={13} /> {editingCode ? "Save Coupon" : "Create Coupon"}
            </button>
          </div>
        </div>
      </form>

      {/* Coupons List Table */}
      <div className="overflow-x-auto border border-border bg-card">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-cream/70 text-[10px] font-semibold uppercase tracking-[.15em] text-charcoal">
              <th className="px-4 py-3.5">Code</th>
              <th className="px-4 py-3.5">Discount</th>
              <th className="px-4 py-3.5">Min Spend</th>
              <th className="px-4 py-3.5">Redemptions</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {state.promoCodes.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  No promo codes yet. Create your first coupon above!
                </td>
              </tr>
            ) : (
              state.promoCodes.map((promo) => (
                <tr key={promo.code} className="hover:bg-ivory/60">
                  <td className="px-4 py-4">
                    <span className="border border-midnight/25 bg-ivory px-2.5 py-1 font-mono text-xs font-bold text-midnight">
                      {promo.code}
                    </span>
                    {promo.description && (
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        {promo.description}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-4 font-semibold text-midnight">
                    <span className="inline-flex items-center gap-1.5">
                      {promo.type === "free_shipping" ? (
                        <>
                          <Truck size={13} className="text-earth" /> Free Shipping
                        </>
                      ) : promo.type === "percentage" ? (
                        <>
                          <Percent size={13} className="text-earth" /> {promo.value}% Off
                        </>
                      ) : (
                        <>
                          <Tag size={13} className="text-earth" /> {formatMoney(promo.value)} Off
                        </>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-charcoal">
                    {promo.minSubtotal > 0 ? formatMoney(promo.minSubtotal) : "No minimum"}
                  </td>
                  <td className="px-4 py-4 font-medium">{promo.usageCount}×</td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        togglePromoCode(promo.code);
                        showStoreToast(
                          `Coupon ${promo.code} ${promo.active ? "paused" : "activated"}`,
                        );
                      }}
                      className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                        promo.active
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                          : "border-stone-300 bg-stone-100 text-stone-600"
                      }`}
                    >
                      {promo.active ? <CheckCircle2 size={11} /> : <PauseCircle size={11} />}
                      {promo.active ? "Active" : "Paused"}
                    </button>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(promo)}
                        className="inline-flex items-center gap-1 border border-midnight bg-ivory px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-midnight hover:bg-midnight hover:text-primary-foreground"
                      >
                        <Edit3 size={11} /> Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${promo.code}`}
                        onClick={() => {
                          if (window.confirm(`Delete coupon "${promo.code}"?`)) {
                            deletePromoCode(promo.code);
                            showStoreToast(`Coupon ${promo.code} deleted`);
                          }
                        }}
                        className="grid size-8 place-items-center border border-border text-muted-foreground hover:border-red-400 hover:text-red-700"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
