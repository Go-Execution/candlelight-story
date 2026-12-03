import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Mail, PackageCheck, Truck } from "lucide-react";
import { useEffect } from "react";
import { Eyebrow, StoreFooter, StoreHeader } from "@/components/shop/StorefrontChrome";
import { useEcommerceStore } from "@/lib/ecommerce-store";

export const Route = createFileRoute("/shipping-policy")({
  head: () => ({
    meta: [
      { title: "Shipping Policy — Madeleine Lucia Candle Co." },
      {
        name: "description",
        content:
          "Shipping Policy for Madeleine Lucia Candle Co. — processing times, delivery information, shipping costs, and package care.",
      },
    ],
  }),
  component: ShippingPolicyPage,
});

function ShippingPolicyPage() {
  const state = useEcommerceStore();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className="min-h-screen bg-ivory">
      <StoreHeader />

      <section className="mx-auto max-w-4xl px-5 pb-24 pt-44 md:px-10 lg:pt-48">
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[.18em] text-earth transition hover:text-midnight"
          >
            <ArrowLeft size={14} /> Back to Storefront
          </Link>
        </div>

        <div className="border-b border-border pb-10">
          <Eyebrow>Madeleine Lucia Candle</Eyebrow>
          <h1 className="mt-3 font-display text-5xl text-midnight md:text-6xl">
            Shipping <em>Policy</em>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-charcoal/85">
            At Madeleine Lucia Candle, every order is carefully prepared, packaged, and handled with
            attention to detail. Our goal is to ensure your handcrafted candles arrive safely and in
            excellent condition.
          </p>
        </div>

        <div className="mt-10 space-y-6">
          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              1. Order Processing Time
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                Please allow 2–5 business days for your order to be processed and prepared for
                shipment.
              </p>
              <p>
                Processing times may vary during holidays, promotional periods, or particularly busy
                seasons. Business days do not include weekends or public holidays.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              2. Shipping &amp; Delivery Times
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                Once your order has been shipped, delivery times will depend on the shipping
                carrier, destination, and other factors beyond our control.
              </p>
              <p>
                You will receive tracking information once your order has been dispatched, where
                tracking is available.
              </p>
              <p>
                Please note that delivery dates are estimates and are not guaranteed. Unexpected
                carrier delays, weather conditions, or other circumstances may affect delivery.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">3. Shipping Costs</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                Shipping fees are calculated at checkout and are the responsibility of the customer
                unless otherwise stated.
              </p>
              <p>
                Any applicable shipping charges will be displayed before you complete your purchase.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">4. Damaged Packages</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                We take great care when packaging our candles to minimize the risk of damage during
                transit.
              </p>
              <p>
                If your order arrives damaged, please contact us within 48 hours of delivery and
                provide:
              </p>
              <ul className="list-disc space-y-1.5 pl-6 text-charcoal/90">
                <li>Your order number.</li>
                <li>Clear photographs of the damaged product.</li>
                <li>Photographs of the shipping box and packaging.</li>
              </ul>
              <p>
                We will review your claim and work with you toward an appropriate resolution in
                accordance with our{" "}
                <Link
                  to="/return-refund-policy"
                  className="font-medium text-midnight underline underline-offset-4 transition hover:text-earth"
                >
                  Return &amp; Refund Policy
                </Link>
                .
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              5. Incorrect Shipping Addresses
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                Customers are responsible for providing accurate and complete shipping information
                at checkout.
              </p>
              <p>
                Please double-check your shipping address before placing your order. Madeleine Lucia
                Candle is not responsible for delivery delays, failed deliveries, or lost packages
                resulting from incorrect or incomplete addresses provided by the customer.
              </p>
              <p>
                If you notice an error in your shipping address, please contact us immediately. We
                cannot guarantee address changes once an order has been processed or shipped.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              6. Lost or Missing Packages
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                If your tracking information indicates that your package has been delivered but you
                have not received it, please check around your delivery location and with household
                members or neighbors.
              </p>
              <p>
                If you are still unable to locate your package, contact us so we can help you review
                the situation.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">7. Contact Us</h2>
            <div className="mt-3 space-y-4 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                For questions regarding shipping, delivery, or an existing order, please contact
                Madeleine Lucia Candle through our website or customer support email.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href={`mailto:${state.settings.supportEmail}`}
                  className="inline-flex items-center gap-2 bg-midnight px-5 py-3 text-[10px] font-semibold uppercase tracking-[.18em] text-primary-foreground transition hover:bg-earth"
                >
                  <Mail size={14} /> {state.settings.supportEmail}
                </a>
                <Link
                  to="/track-order"
                  className="inline-flex items-center gap-2 border border-midnight px-5 py-3 text-[10px] font-semibold uppercase tracking-[.18em] text-midnight transition hover:bg-midnight hover:text-primary-foreground"
                >
                  <Truck size={14} /> Track Your Order
                </Link>
                <Link
                  to="/return-refund-policy"
                  className="inline-flex items-center gap-2 border border-border bg-ivory px-5 py-3 text-[10px] font-semibold uppercase tracking-[.18em] text-charcoal transition hover:border-midnight"
                >
                  Return &amp; Refund Policy <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </article>
        </div>

        <div className="mt-12 border border-border bg-cream p-8 text-center">
          <PackageCheck size={24} className="mx-auto text-earth" />
          <p className="mt-3 font-display text-2xl italic text-midnight md:text-3xl">
            Thank you for shopping with Madeleine Lucia Candle. We truly appreciate your trust and
            support of our small business!
          </p>
        </div>
      </section>

      <StoreFooter />
    </main>
  );
}
