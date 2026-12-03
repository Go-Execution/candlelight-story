import {
  Check,
  Globe,
  Megaphone,
  Percent,
  Save,
  Sparkles,
  Truck,
  Zap,
} from "lucide-react";
import { FormEvent, useState } from "react";
import {
  formatMoney,
  showStoreToast,
  updateStoreSettings,
  useEcommerceStore,
} from "@/lib/ecommerce-store";

const AVAILABLE_REGIONS = [
  "United States",
  "Canada",
  "United Kingdom",
  "European Union",
  "Caribbean",
];

export function AdminShippingTab() {
  const state = useEcommerceStore();
  const s = state.settings;

  const [standardEnabled, setStandardEnabled] = useState(s.standardShippingEnabled);
  const [standardLabel, setStandardLabel] = useState(s.standardShippingLabel);
  const [standardEta, setStandardEta] = useState(s.standardShippingEta);
  const [standardRate, setStandardRate] = useState(String(s.standardShippingRate));

  const [freeEnabled, setFreeEnabled] = useState(s.freeShippingEnabled);
  const [freeThreshold, setFreeThreshold] = useState(String(s.freeShippingThreshold));

  const [expressEnabled, setExpressEnabled] = useState(s.expressShippingEnabled);
  const [expressLabel, setExpressLabel] = useState(s.expressShippingLabel);
  const [expressEta, setExpressEta] = useState(s.expressShippingEta);
  const [expressRate, setExpressRate] = useState(String(s.expressShippingRate));

  const [handlingTime, setHandlingTime] = useState(s.shippingHandlingTime);
  const [defaultCarrier, setDefaultCarrier] = useState(s.defaultCarrier);
  const [countries, setCountries] = useState<string[]>(s.shippingCountries);
  const [customCountry, setCustomCountry] = useState("");

  const [taxRate, setTaxRate] = useState(String(s.taxRatePercent));
  const [announcementEnabled, setAnnouncementEnabled] = useState(s.announcementEnabled);
  const [announcementText, setAnnouncementText] = useState(s.announcementText);

  const toggleCountry = (country: string) => {
    setCountries((prev) => {
      if (prev.includes(country)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== country);
      }
      return [...prev, country];
    });
  };

  const addCustomCountry = () => {
    const clean = customCountry.trim();
    if (!clean) return;
    if (!countries.includes(clean)) {
      setCountries((prev) => [...prev, clean]);
    }
    setCustomCountry("");
  };

  const syncBannerWithThreshold = () => {
    const min = Number.parseFloat(freeThreshold) || 0;
    const text =
      freeEnabled && min > 0
        ? `Complimentary U.S. Shipping on Orders Over ${formatMoney(min).replace(".00", "")} • Hand-Poured in Small Batches`
        : "Complimentary U.S. Shipping on Every Order • Hand-Poured in Small Batches";
    setAnnouncementText(text);
    setAnnouncementEnabled(true);
  };

  const handleSaveAll = (e: FormEvent) => {
    e.preventDefault();
    if (!standardEnabled && !expressEnabled) {
      showStoreToast("At least one shipping method must stay enabled");
      return;
    }

    updateStoreSettings({
      standardShippingEnabled: standardEnabled,
      standardShippingLabel: standardLabel.trim() || "Standard Studio Ground",
      standardShippingEta: standardEta.trim() || "3–5 business days",
      standardShippingRate: Math.max(0, Number.parseFloat(standardRate) || 0),
      freeShippingEnabled: freeEnabled,
      freeShippingThreshold: Math.max(0, Number.parseFloat(freeThreshold) || 0),
      expressShippingEnabled: expressEnabled,
      expressShippingLabel: expressLabel.trim() || "Express Priority Air",
      expressShippingEta: expressEta.trim() || "1–2 business days",
      expressShippingRate: Math.max(0, Number.parseFloat(expressRate) || 0),
      shippingHandlingTime: handlingTime.trim() || "Ships within 1–2 business days",
      defaultCarrier,
      shippingCountries: countries.length > 0 ? countries : ["United States"],
      taxRatePercent: Math.max(0, Math.min(30, Number.parseFloat(taxRate) || 0)),
      announcementEnabled,
      announcementText: announcementText.trim(),
    });

    showStoreToast("Shipping rates, delivery options & tax saved to storefront!");
  };

  const parsedStd = Math.max(0, Number.parseFloat(standardRate) || 0);
  const parsedFree = Math.max(0, Number.parseFloat(freeThreshold) || 0);
  const parsedExp = Math.max(0, Number.parseFloat(expressRate) || 0);

  return (
    <form onSubmit={handleSaveAll} className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-earth">
            Delivery Rates, Thresholds & Checkout Rules
          </p>
          <h2 className="mt-1 font-display text-4xl text-midnight">Shipping & Tax Settings</h2>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 bg-midnight px-6 py-3 text-[10px] font-semibold uppercase tracking-[.16em] text-primary-foreground transition hover:bg-earth"
        >
          <Save size={14} /> Save Shipping Changes
        </button>
      </div>

      {/* Live Preview Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="border border-border bg-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
            Standard Shipping
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">
            {!standardEnabled ? "Disabled" : parsedStd === 0 ? "FREE" : formatMoney(parsedStd)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{standardLabel}</p>
        </div>

        <div className="border border-border bg-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
            Free Shipping Unlock
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">
            {!freeEnabled ? "Off" : parsedFree === 0 ? "All Orders" : `${formatMoney(parsedFree)}+`}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {freeEnabled ? "Cart bar & checkout synced" : "Standard flat rate applies"}
          </p>
        </div>

        <div className="border border-border bg-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
            Express Shipping
          </p>
          <p className="mt-1 font-display text-3xl text-midnight">
            {!expressEnabled ? "Disabled" : formatMoney(parsedExp)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{expressLabel}</p>
        </div>
      </div>

      {/* 1. Standard Shipping Card */}
      <div className="border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <Truck size={18} className="text-earth" />
            <div>
              <h3 className="font-display text-2xl text-midnight">Standard Shipping</h3>
              <p className="text-xs text-muted-foreground">
                Shown on checkout and calculated inside Stripe Checkout Sessions.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 border border-border bg-ivory px-3.5 py-2 text-xs font-semibold text-midnight">
            <input
              type="checkbox"
              checked={standardEnabled}
              onChange={(e) => setStandardEnabled(e.target.checked)}
              className="accent-midnight"
            />
            <span>Enabled at Checkout</span>
          </label>
        </div>

        <div className="mt-5 grid gap-4 text-xs sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Display Name *
            </span>
            <input
              required
              type="text"
              value={standardLabel}
              onChange={(e) => setStandardLabel(e.target.value)}
              placeholder="Standard Studio Ground"
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Delivery Estimate / Subtitle *
            </span>
            <input
              required
              type="text"
              value={standardEta}
              onChange={(e) => setStandardEta(e.target.value)}
              placeholder="Carefully cushioned packaging • 3–5 business days"
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Flat Rate (USD $)
            </span>
            <input
              required
              type="number"
              min="0"
              step="0.25"
              value={standardRate}
              onChange={(e) => setStandardRate(e.target.value)}
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>
        </div>

        {/* Free Shipping Rule */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border border-earth/30 bg-powder/30 p-4 text-xs">
          <div className="space-y-1">
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-midnight">
              <input
                type="checkbox"
                checked={freeEnabled}
                onChange={(e) => setFreeEnabled(e.target.checked)}
                className="accent-midnight"
              />
              <Sparkles size={14} className="text-earth" />
              <span>Offer Free Standard Shipping Over Minimum Order</span>
            </label>
            <p className="text-[11px] text-muted-foreground">
              Updates the live free-shipping progress bar inside the customer shopping bag.
            </p>
          </div>

          <label className="flex items-center gap-2">
            <span className="font-semibold uppercase tracking-wider text-charcoal">
              Min Order ($):
            </span>
            <input
              type="number"
              min="0"
              step="1"
              disabled={!freeEnabled}
              value={freeThreshold}
              onChange={(e) => setFreeThreshold(e.target.value)}
              className="w-28 border border-border bg-ivory px-3 py-2 font-semibold outline-none focus:border-midnight disabled:opacity-45"
            />
          </label>
        </div>
      </div>

      {/* 2. Express Shipping Card */}
      <div className="border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <Zap size={18} className="text-earth" />
            <div>
              <h3 className="font-display text-2xl text-midnight">Express Shipping</h3>
              <p className="text-xs text-muted-foreground">
                Priority expedited shipping option for urgent gift orders.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 border border-border bg-ivory px-3.5 py-2 text-xs font-semibold text-midnight">
            <input
              type="checkbox"
              checked={expressEnabled}
              onChange={(e) => setExpressEnabled(e.target.checked)}
              className="accent-midnight"
            />
            <span>Enabled at Checkout</span>
          </label>
        </div>

        <div className="mt-5 grid gap-4 text-xs sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Display Name *
            </span>
            <input
              required
              type="text"
              value={expressLabel}
              onChange={(e) => setExpressLabel(e.target.value)}
              placeholder="Express Priority Air"
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Delivery Estimate / Subtitle *
            </span>
            <input
              required
              type="text"
              value={expressEta}
              onChange={(e) => setExpressEta(e.target.value)}
              placeholder="Priority studio dispatch • 1–2 business days"
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
              Flat Rate (USD $)
            </span>
            <input
              required
              type="number"
              min="0"
              step="0.25"
              value={expressRate}
              onChange={(e) => setExpressRate(e.target.value)}
              className="w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </label>
        </div>
      </div>

      {/* 3. Regions, Default Carrier, Tax & Announcement */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="border border-border bg-card p-6 text-xs">
          <div className="flex items-center gap-2">
            <Globe size={17} className="text-earth" />
            <h3 className="font-display text-2xl text-midnight">
              Shipping Zones & Studio Dispatch
            </h3>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
                Default Carrier
              </span>
              <select
                value={defaultCarrier}
                onChange={(e) => setDefaultCarrier(e.target.value)}
                className="w-full border border-border bg-ivory px-3 py-2.5 outline-none focus:border-midnight"
              >
                <option value="USPS">USPS</option>
                <option value="UPS">UPS</option>
                <option value="FedEx">FedEx</option>
                <option value="DHL">DHL</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
                Handling Time Note
              </span>
              <input
                type="text"
                value={handlingTime}
                onChange={(e) => setHandlingTime(e.target.value)}
                placeholder="Ships within 1–2 business days"
                className="w-full border border-border bg-ivory px-3 py-2.5 outline-none focus:border-midnight"
              />
            </label>
          </div>

          <div className="mt-5">
            <p className="font-semibold uppercase tracking-wider text-charcoal">
              Countries / Regions Allowed at Checkout
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {Array.from(new Set([...AVAILABLE_REGIONS, ...countries])).map((region) => {
                const active = countries.includes(region);
                return (
                  <button
                    key={region}
                    type="button"
                    onClick={() => toggleCountry(region)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider transition ${
                      active
                        ? "border-midnight bg-midnight text-primary-foreground"
                        : "border-border bg-ivory text-charcoal hover:border-midnight"
                    }`}
                  >
                    {active && <Check size={11} />}
                    <span>{region}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={customCountry}
                onChange={(e) => setCustomCountry(e.target.value)}
                placeholder="Add another country (e.g. Australia)"
                className="flex-1 border border-border bg-ivory px-3 py-2 outline-none focus:border-midnight"
              />
              <button
                type="button"
                onClick={addCustomCountry}
                className="border border-midnight bg-ivory px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:bg-cream"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Tax */}
          <div className="border border-border bg-card p-6 text-xs">
            <div className="flex items-center gap-2">
              <Percent size={17} className="text-earth" />
              <h3 className="font-display text-2xl text-midnight">Sales Tax Rate</h3>
            </div>
            <p className="mt-1 text-muted-foreground">
              Automatically calculated on checkout subtotal and included in Stripe payment totals.
            </p>
            <label className="mt-4 block">
              <span className="mb-1 block font-semibold uppercase tracking-wider text-charcoal">
                Tax Percentage (%)
              </span>
              <input
                type="number"
                min="0"
                max="30"
                step="0.001"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-40 border border-border bg-ivory px-3.5 py-2.5 font-semibold outline-none focus:border-midnight"
              />
            </label>
          </div>

          {/* Top Announcement Bar */}
          <div className="border border-border bg-card p-6 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone size={17} className="text-earth" />
                <h3 className="font-display text-2xl text-midnight">Shipping Announcement Bar</h3>
              </div>
              <button
                type="button"
                onClick={syncBannerWithThreshold}
                className="border border-border bg-ivory px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-midnight hover:border-midnight"
              >
                Auto-Fill From Threshold
              </button>
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2 font-semibold text-midnight">
              <input
                type="checkbox"
                checked={announcementEnabled}
                onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                className="accent-midnight"
              />
              <span>Display top shipping banner across website</span>
            </label>

            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="mt-3 w-full border border-border bg-ivory px-3.5 py-2.5 outline-none focus:border-midnight"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-border pt-6">
        <button
          type="submit"
          className="inline-flex items-center gap-2 bg-midnight px-7 py-3.5 text-[10px] font-semibold uppercase tracking-[.18em] text-primary-foreground transition hover:bg-earth"
        >
          <Save size={14} /> Save All Shipping & Tax Settings
        </button>
      </div>
    </form>
  );
}
