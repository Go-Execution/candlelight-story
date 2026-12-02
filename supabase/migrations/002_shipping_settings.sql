-- Migration 002: Extend store_settings with custom shipping options & set $10 Standard / $15 Priority
alter table public.store_settings
  add column if not exists shipping_config jsonb not null default '{}'::jsonb;

update public.store_settings
set
  standard_shipping_rate = 10.00,
  express_shipping_rate = 15.00,
  shipping_config = jsonb_build_object(
    'standardShippingEnabled', true,
    'standardShippingLabel', 'Standard Shipping',
    'standardShippingEta', 'Carefully cushioned packaging • 3–5 business days',
    'expressShippingEnabled', true,
    'expressShippingLabel', 'Priority Shipping',
    'expressShippingEta', 'Priority studio dispatch • 1–2 business days',
    'freeShippingEnabled', true
  ),
  updated_at = now()
where id = 1;
