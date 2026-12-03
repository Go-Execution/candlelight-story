// Server-side Stripe & Supabase REST integration (Cloudflare Workers + Node/Vite compatible)

type EnvBag = Record<string, unknown>;

function readEnv(key: string, workerEnv: unknown): string {
  if (workerEnv && typeof workerEnv === "object") {
    const val = (workerEnv as EnvBag)[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  if (typeof process !== "undefined" && process.env) {
    const val = process.env[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return "";
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function getSupabaseAdminConfig(workerEnv: unknown): { url: string; key: string } | null {
  const url =
    readEnv("SUPABASE_URL", workerEnv) || readEnv("VITE_SUPABASE_URL", workerEnv);
  const key = readEnv("SUPABASE_SERVICE_ROLE_KEY", workerEnv);
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

function getSupabaseReadConfig(workerEnv: unknown): { url: string; key: string } | null {
  const url =
    readEnv("SUPABASE_URL", workerEnv) || readEnv("VITE_SUPABASE_URL", workerEnv);
  const key =
    readEnv("SUPABASE_SERVICE_ROLE_KEY", workerEnv) ||
    readEnv("VITE_SUPABASE_ANON_KEY", workerEnv);
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

async function fetchDbProductsByIds(
  ids: number[],
  workerEnv: unknown,
): Promise<Map<number, { name: string; price: number; fragrance: string; size: string; stripe_price_id: string }>> {
  const result = new Map<
    number,
    { name: string; price: number; fragrance: string; size: string; stripe_price_id: string }
  >();
  const cfg = getSupabaseReadConfig(workerEnv);
  if (!cfg || ids.length === 0) return result;

  try {
    const cleanIds = ids.filter((id) => Number.isFinite(id) && id > 0);
    if (cleanIds.length === 0) return result;
    const res = await fetch(
      `${cfg.url}/rest/v1/products?id=in.(${cleanIds.join(",")})&select=id,name,price,fragrance,size,stripe_price_id`,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      },
    );
    if (!res.ok) return result;
    const rows = (await res.json()) as Array<{
      id: number;
      name: string;
      price: number | string;
      fragrance: string;
      size: string;
      stripe_price_id: string;
    }>;
    for (const r of rows) {
      result.set(Number(r.id), {
        name: r.name,
        price: Number(r.price),
        fragrance: r.fragrance ?? "",
        size: r.size ?? "8 oz",
        stripe_price_id: r.stripe_price_id ?? "",
      });
    }
  } catch {
    // Non-fatal fallback
  }
  return result;
}

async function appendSupabaseOrderEvent(
  orderId: string,
  patch: Record<string, unknown>,
  timelineEvent: { status: string; label: string; note: string } | null,
  workerEnv: unknown,
) {
  const cfg = getSupabaseAdminConfig(workerEnv);
  if (!cfg || !orderId) return;

  try {
    let nextTimeline: unknown[] | undefined;
    if (timelineEvent) {
      const existingRes = await fetch(
        `${cfg.url}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=timeline`,
        {
          headers: {
            apikey: cfg.key,
            Authorization: `Bearer ${cfg.key}`,
          },
        },
      );
      if (existingRes.ok) {
        const rows = (await existingRes.json()) as Array<{ timeline?: unknown[] }>;
        const prev = Array.isArray(rows[0]?.timeline) ? rows[0].timeline : [];
        const alreadyLogged = prev.some(
          (ev) =>
            ev &&
            typeof ev === "object" &&
            (ev as { label?: string }).label === timelineEvent.label,
        );
        if (!alreadyLogged) {
          nextTimeline = [
            ...prev,
            {
              id: `evt-stripe-${Date.now()}`,
              status: timelineEvent.status,
              label: timelineEvent.label,
              note: timelineEvent.note,
              timestamp: new Date().toISOString(),
            },
          ];
        }
      }
    }

    const body: Record<string, unknown> = {
      ...patch,
      updated_at: new Date().toISOString(),
    };
    if (nextTimeline) {
      body["timeline"] = nextTimeline;
    }

    await fetch(`${cfg.url}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(body),
    });
  } catch {
    // Non-fatal if order wasn't persisted yet
  }
}

async function verifyStripeHmacSignature(
  rawBody: string,
  sigHeader: string,
  webhookSecret: string,
): Promise<boolean> {
  const parts = sigHeader.split(",");
  let timestamp = "";
  const signatures: string[] = [];

  for (const part of parts) {
    const [k, v] = part.split("=");
    if (k === "t" && v) timestamp = v;
    if (k === "v1" && v) signatures.push(v);
  }
  if (!timestamp || signatures.length === 0) return false;

  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(`${timestamp}.${rawBody}`),
  );
  const expectedHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return signatures.some((s) => s === expectedHex);
}

export interface CreateCheckoutPayload {
  orderId: string;
  customerEmail: string;
  items: Array<{
    productId?: number;
    name: string;
    fragrance?: string;
    size?: string;
    price: number;
    quantity: number;
    stripePriceId?: string;
  }>;
  shippingCost?: number;
  shippingMethod?: string;
  shippingDisplayName?: string;
  discountCode?: string;
  discountAmount?: number;
  taxAmount?: number;
  origin?: string;
}

export async function handleApiRequest(
  request: Request,
  workerEnv: unknown,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) {
    return null;
  }

  // 1. Safe Integration Readiness Status (No secrets ever exposed)
  if (url.pathname === "/api/health/integrations" && request.method === "GET") {
    const secretKey = readEnv("STRIPE_SECRET_KEY", workerEnv);
    const publishableKey = readEnv("VITE_STRIPE_PUBLISHABLE_KEY", workerEnv);
    const webhookSecret = readEnv("STRIPE_WEBHOOK_SECRET", workerEnv);
    const supabaseUrl =
      readEnv("SUPABASE_URL", workerEnv) || readEnv("VITE_SUPABASE_URL", workerEnv);
    const supabaseAnon = readEnv("VITE_SUPABASE_ANON_KEY", workerEnv);
    const supabaseService = readEnv("SUPABASE_SERVICE_ROLE_KEY", workerEnv);

    const stripeMode = secretKey.startsWith("sk_live_")
      ? "live"
      : secretKey.startsWith("sk_test_")
        ? "test"
        : "unconfigured";

    return jsonResponse({
      stripe: {
        secretKeyConfigured: Boolean(secretKey),
        publishableKeyConfigured: Boolean(publishableKey),
        webhookSecretConfigured: Boolean(webhookSecret),
        mode: stripeMode,
      },
      supabase: {
        urlConfigured: Boolean(supabaseUrl),
        anonKeyConfigured: Boolean(supabaseAnon),
        serviceRoleConfigured: Boolean(supabaseService),
      },
    });
  }

  // 2. Create Live Stripe Hosted Checkout Session
  if (url.pathname === "/api/stripe/create-checkout-session" && request.method === "POST") {
    const stripeSecretKey = readEnv("STRIPE_SECRET_KEY", workerEnv);
    if (!stripeSecretKey) {
      return jsonResponse({
        configured: false,
        error: "Stripe payment configuration is missing on the server.",
      });
    }

    try {
      const body = (await request.json()) as CreateCheckoutPayload;
      if (!body.orderId || !body.customerEmail || !Array.isArray(body.items) || body.items.length === 0) {
        return jsonResponse({ configured: true, error: "Invalid checkout request payload." }, 400);
      }

      const origin =
        body.origin ||
        request.headers.get("origin") ||
        readEnv("PUBLIC_SITE_URL", workerEnv) ||
        url.origin;

      // Cross-check authoritative product pricing from Supabase DB when configured
      const productIds = body.items
        .map((i) => i.productId)
        .filter((id): id is number => typeof id === "number" && id > 0);
      const dbProducts = await fetchDbProductsByIds(productIds, workerEnv);

      const params = new URLSearchParams();
      params.set("mode", "payment");
      params.set("client_reference_id", body.orderId);
      params.set("customer_email", body.customerEmail);
      params.set(
        "success_url",
        `${origin.replace(/\/$/, "")}/order-confirmation/${encodeURIComponent(body.orderId)}?stripe_status=success&session_id={CHECKOUT_SESSION_ID}`,
      );
      params.set(
        "cancel_url",
        `${origin.replace(/\/$/, "")}/checkout?stripe_status=cancelled&order_id=${encodeURIComponent(body.orderId)}`,
      );
      params.set("metadata[order_id]", body.orderId);

      body.items.forEach((item, idx) => {
        const dbMatch =
          typeof item.productId === "number" ? dbProducts.get(item.productId) : undefined;
        const unitPrice = dbMatch ? dbMatch.price : item.price;
        const prodName = dbMatch ? dbMatch.name : item.name;
        const prodFragrance = dbMatch ? dbMatch.fragrance : item.fragrance;
        const prodSize = dbMatch ? dbMatch.size : item.size;
        const resolvedStripePriceId = dbMatch?.stripe_price_id || item.stripePriceId;

        const isRealStripePriceId =
          Boolean(resolvedStripePriceId) &&
          /^price_[A-Za-z0-9]{10,}$/.test(resolvedStripePriceId ?? "") &&
          !(resolvedStripePriceId ?? "").startsWith("price_mlc_");

        if (isRealStripePriceId && resolvedStripePriceId) {
          params.set(`line_items[${idx}][price]`, resolvedStripePriceId);
          params.set(`line_items[${idx}][quantity]`, String(Math.max(1, item.quantity)));
        } else {
          params.set(`line_items[${idx}][price_data][currency]`, "usd");
          params.set(`line_items[${idx}][price_data][product_data][name]`, prodName);
          params.set(
            `line_items[${idx}][price_data][product_data][description]`,
            [prodFragrance, prodSize].filter(Boolean).join(" • ") || "Handcrafted Candle",
          );
          params.set(
            `line_items[${idx}][price_data][unit_amount]`,
            String(Math.round(Math.max(0.5, unitPrice) * 100)),
          );
          params.set(`line_items[${idx}][quantity]`, String(Math.max(1, item.quantity)));
        }
      });

      let extraIdx = body.items.length;
      const taxAmount = Math.max(0, body.taxAmount ?? 0);
      if (taxAmount > 0) {
        params.set(`line_items[${extraIdx}][price_data][currency]`, "usd");
        params.set(`line_items[${extraIdx}][price_data][product_data][name]`, "Sales Tax");
        params.set(
          `line_items[${extraIdx}][price_data][unit_amount]`,
          String(Math.round(taxAmount * 100)),
        );
        params.set(`line_items[${extraIdx}][quantity]`, "1");
        extraIdx += 1;
      }

      const shippingCost = Math.max(0, body.shippingCost ?? 0);
      params.set("shipping_options[0][shipping_rate_data][type]", "fixed_amount");
      params.set(
        "shipping_options[0][shipping_rate_data][fixed_amount][amount]",
        String(Math.round(shippingCost * 100)),
      );
      params.set("shipping_options[0][shipping_rate_data][fixed_amount][currency]", "usd");
      params.set(
        "shipping_options[0][shipping_rate_data][display_name]",
        body.shippingDisplayName ||
          (body.shippingMethod === "express"
            ? "Priority Shipping (1–2 business days)"
            : "Standard Shipping (3–5 business days)"),
      );

      const discountAmount = Math.max(0, body.discountAmount ?? 0);
      if (discountAmount > 0) {
        const couponForm = new URLSearchParams();
        couponForm.set("amount_off", String(Math.round(discountAmount * 100)));
        couponForm.set("currency", "usd");
        couponForm.set("duration", "once");
        couponForm.set("name", body.discountCode || "Store Promo");

        const couponRes = await fetch("https://api.stripe.com/v1/coupons", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${stripeSecretKey}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: couponForm.toString(),
        });
        if (couponRes.ok) {
          const couponData = (await couponRes.json()) as { id?: string };
          if (couponData.id) {
            params.set("discounts[0][coupon]", couponData.id);
          }
        }
      } else {
        params.set("allow_promotion_codes", "true");
      }

      const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });

      const stripeJson = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !stripeJson.url || !stripeJson.id) {
        return jsonResponse(
          {
            configured: true,
            error: stripeJson.error?.message ?? "Failed to create Stripe Checkout Session.",
          },
          400,
        );
      }

      await appendSupabaseOrderEvent(
        body.orderId,
        { stripe_session_id: stripeJson.id },
        null,
        workerEnv,
      );

      return jsonResponse({
        configured: true,
        sessionId: stripeJson.id,
        url: stripeJson.url,
      });
    } catch (err) {
      return jsonResponse(
        {
          configured: true,
          error: err instanceof Error ? err.message : "Unexpected Stripe server error.",
        },
        500,
      );
    }
  }

  // 3. Verify Returning Checkout Session
  if (url.pathname === "/api/stripe/verify-session" && request.method === "GET") {
    const stripeSecretKey = readEnv("STRIPE_SECRET_KEY", workerEnv);
    const sessionId = url.searchParams.get("session_id") ?? "";
    const orderId = url.searchParams.get("order_id") ?? "";

    if (!stripeSecretKey || !sessionId) {
      return jsonResponse({ verified: false, paid: false });
    }

    try {
      const res = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        {
          headers: { Authorization: `Bearer ${stripeSecretKey}` },
        },
      );
      if (!res.ok) {
        return jsonResponse({ verified: false, paid: false });
      }
      const session = (await res.json()) as {
        id?: string;
        payment_status?: string;
        client_reference_id?: string;
        metadata?: { order_id?: string };
      };
      const isPaid = session.payment_status === "paid";
      const resolvedOrderId =
        orderId || session.metadata?.order_id || session.client_reference_id || "";

      if (isPaid && resolvedOrderId) {
        await appendSupabaseOrderEvent(
          resolvedOrderId,
          { payment_status: "paid", stripe_session_id: session.id ?? sessionId },
          {
            status: "pending",
            label: "Stripe Payment Verified",
            note: `Checkout Session ${session.id ?? sessionId} verified as paid.`,
          },
          workerEnv,
        );
      }

      return jsonResponse({
        verified: true,
        paid: isPaid,
        orderId: resolvedOrderId,
        sessionId: session.id ?? sessionId,
      });
    } catch {
      return jsonResponse({ verified: false, paid: false });
    }
  }

  // 4. Stripe Webhook Endpoint (/api/stripe/webhook)
  if (url.pathname === "/api/stripe/webhook" && request.method === "POST") {
    const webhookSecret = readEnv("STRIPE_WEBHOOK_SECRET", workerEnv);
    const sigHeader = request.headers.get("stripe-signature") ?? "";
    const rawBody = await request.text();

    if (webhookSecret) {
      const valid = await verifyStripeHmacSignature(rawBody, sigHeader, webhookSecret);
      if (!valid) {
        return jsonResponse({ error: "Invalid Stripe webhook signature" }, 400);
      }
    }

    try {
      const event = JSON.parse(rawBody) as {
        type?: string;
        data?: {
          object?: {
            id?: string;
            payment_status?: string;
            client_reference_id?: string;
            metadata?: { order_id?: string };
          };
        };
      };

      const sessionObj = event.data?.object;
      const targetOrderId =
        sessionObj?.metadata?.order_id || sessionObj?.client_reference_id || "";

      if (event.type === "checkout.session.completed" && targetOrderId) {
        const isPaid = !sessionObj?.payment_status || sessionObj.payment_status === "paid";
        if (isPaid) {
          await appendSupabaseOrderEvent(
            targetOrderId,
            {
              payment_status: "paid",
              stripe_session_id: sessionObj?.id ?? "",
            },
            {
              status: "pending",
              label: "Stripe Payment Confirmed (Webhook)",
              note: `Payment confirmed by Stripe webhook (${sessionObj?.id ?? "live"}).`,
            },
            workerEnv,
          );
        }
      } else if (event.type === "checkout.session.expired" && targetOrderId) {
        await appendSupabaseOrderEvent(
          targetOrderId,
          { payment_status: "failed" },
          {
            status: "pending",
            label: "Stripe Checkout Expired",
            note: "Customer closed or timed out before completing payment.",
          },
          workerEnv,
        );
      }

      return jsonResponse({ received: true });
    } catch {
      return jsonResponse({ error: "Malformed webhook payload" }, 400);
    }
  }

  return jsonResponse({ error: "API route not found" }, 404);
}
