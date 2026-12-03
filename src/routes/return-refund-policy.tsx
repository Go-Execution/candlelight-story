import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, HeartHandshake, Mail } from "lucide-react";
import { useEffect } from "react";
import { Eyebrow, StoreFooter, StoreHeader } from "@/components/shop/StorefrontChrome";
import { useEcommerceStore } from "@/lib/ecommerce-store";

export const Route = createFileRoute("/return-refund-policy")({
  head: () => ({
    meta: [
      { title: "Return & Refund Policy — Madeleine Lucia Candle Co." },
      {
        name: "description",
        content:
          "Return & Refund Policy for Madeleine Lucia Candle Co. — handcrafted candle sales policy, damaged or incorrect items, refunds, and cancellations.",
      },
    ],
  }),
  component: ReturnRefundPolicyPage,
});

function ReturnRefundPolicyPage() {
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
            Return &amp; Refund <em>Policy</em>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-charcoal/85">
            At Madeleine Lucia Candle, we take pride in creating handcrafted candles with care,
            quality, and attention to detail. Customer satisfaction is important to us, and we want
            you to have a positive shopping experience.
          </p>
        </div>

        <div className="mt-10 space-y-6">
          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              1. All Sales Are Final
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                Due to the handcrafted nature of our products, all candle sales are final. We do not
                accept returns or exchanges for products once purchased, unless the item arrives
                damaged, defective, or incorrect.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              2. Damaged, Defective, or Incorrect Items
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                We carefully package every order to help ensure it arrives safely. However, if your
                order arrives damaged, defective, or incorrect, please contact us within 48 hours of
                delivery.
              </p>
              <p>To help us resolve the issue, please provide:</p>
              <ul className="list-disc space-y-1.5 pl-6 text-charcoal/90">
                <li>Your order number.</li>
                <li>Clear photographs of the damaged or incorrect product.</li>
                <li>Photographs of the packaging, if applicable.</li>
                <li>A brief description of the issue.</li>
              </ul>
              <p>Our team will review your request and determine the appropriate resolution.</p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              3. Refunds &amp; Replacements
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                If your claim is approved, you may be eligible for a replacement or refund,
                depending on the nature of the issue and product availability.
              </p>
              <p>
                Approved refunds will be issued to the original payment method whenever possible.
                Please allow the processing time required by your payment provider for the refund to
                appear in your account.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">
              4. Order Cancellations
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>Orders may only be canceled before they have been processed or shipped.</p>
              <p>
                Once an order has been processed or shipped, cancellation requests cannot be
                accepted. Please contact us as soon as possible if you need to request a
                cancellation.
              </p>
            </div>
          </article>

          <article className="border border-border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl text-midnight md:text-3xl">5. Contact Us</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85 md:text-base">
              <p>
                If you have any questions or concerns regarding our Return &amp; Refund Policy,
                please contact us through our website or customer support email.
              </p>
              <p>We appreciate your understanding and support of our small business.</p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href={`mailto:${state.settings.supportEmail}`}
                  className="inline-flex items-center gap-2 bg-midnight px-5 py-3 text-[10px] font-semibold uppercase tracking-[.18em] text-primary-foreground transition hover:bg-earth"
                >
                  <Mail size={14} /> {state.settings.supportEmail}
                </a>
                <Link
                  to="/"
                  hash="contact"
                  className="inline-flex items-center gap-2 border border-midnight px-5 py-3 text-[10px] font-semibold uppercase tracking-[.18em] text-midnight transition hover:bg-midnight hover:text-primary-foreground"
                >
                  Contact Form
                </Link>
                <Link
                  to="/shipping-policy"
                  className="inline-flex items-center gap-2 border border-border bg-ivory px-5 py-3 text-[10px] font-semibold uppercase tracking-[.18em] text-charcoal transition hover:border-midnight"
                >
                  Shipping Policy <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </article>
        </div>

        <div className="mt-12 border border-border bg-cream p-8 text-center">
          <HeartHandshake size={24} className="mx-auto text-earth" />
          <p className="mt-3 font-display text-2xl italic text-midnight md:text-3xl">
            Thank you for choosing Madeleine Lucia Candle and supporting handmade products!
          </p>
        </div>
      </section>

      <StoreFooter />
    </main>
  );
}
