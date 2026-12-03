-- Migration 002: Extend store_settings, set $10 Standard / $15 Priority, 8.875% Sales Tax, & secure order lookup
alter table public.store_settings
  add column if not exists shipping_config jsonb not null default '{}'::jsonb;

alter table public.store_settings
  alter column tax_rate_percent type numeric(6,3);

update public.store_settings
set
  standard_shipping_rate = 10.00,
  express_shipping_rate = 15.00,
  tax_rate_percent = 8.875,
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

-- Production security: Require email verification for public order lookup
create or replace function public.lookup_order(p_order_id text, p_email text default null)
returns setof public.orders
language sql
security definer
set search_path = public
as $$
  select *
  from public.orders
  where upper(id) = upper(trim(p_order_id))
    and p_email is not null
    and trim(p_email) <> ''
    and lower(customer_email) = lower(trim(p_email))
  limit 1;
$$;
