-- Portal report parity with lab-view reports:
-- 1. Include template_schema (and test_templates metadata) in portal_get_patient_orders
--    items so microbiology custom labels, extra fields, post-antibiogram fields, and
--    hide_table_header render identically to the lab view.
-- 2. Include signature_footer_text, firma_name, and lab report branding (address, phone,
--    email, colors, watermark_url, report_footer_text) in portal_get_patient_orders and
--    get_public_org_brand / get_public_org_brand_by_slug.

drop function if exists public.portal_get_patient_orders(uuid, text);

create or replace function public.portal_get_patient_orders(p_patient_id uuid, p_pin text)
returns table(
  order_id uuid,
  created_at timestamp with time zone,
  status text,
  total_amount numeric,
  access_pin text,
  order_seq integer,
  org_name text,
  org_logo_url text,
  firma_url text,
  sello_url text,
  report_template text,
  department_order jsonb,
  items jsonb,
  firma_name text,
  signature_footer_text text,
  org_address text,
  org_phone text,
  org_email text,
  org_primary_color text,
  org_secondary_color text,
  org_watermark_url text,
  org_report_footer_text text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reference_date timestamptz;
  v_org_id uuid;
begin
  select o.created_at, o.org_id into v_reference_date, v_org_id
  from public.orders o
  join public.patients pt on pt.id = o.patient_id and pt.org_id = o.org_id
  where o.patient_id = p_patient_id
    and upper(trim(o.access_pin)) = upper(trim(p_pin))
  limit 1;

  if v_reference_date is null then return; end if;

  return query
  select o.id, o.created_at, o.status::text, o.total_amount, o.access_pin,
    o.order_seq, org.name::text, org.logo_url::text, o.firma_url::text,
    o.sello_url::text, coalesce(org.report_template::text, 'default'),
    coalesce((
      select jsonb_agg(category_settings.department_name order by category_settings.custom_sort_order, category_settings.department_name)
      from public.organization_test_category_settings category_settings
      where category_settings.org_id = o.org_id
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', oi.id, 'order_id', oi.order_id, 'template_id', oi.template_id,
        'test_name', oi.test_name, 'price_at_order', oi.price_at_order,
        'results_data', oi.results_data, 'test_method_id', oi.test_method_id,
        'method_name', oi.method_name, 'created_at', oi.created_at,
        'parent_profile_id', oi.parent_profile_id, 'is_profile_header', oi.is_profile_header,
        'category', coalesce(tt.category, 'General'),
        'resolved_sort_order', coalesce(exam_settings.custom_sort_order, tt.sort_order, 9999),
        'template_schema', tt.schema,
        'test_templates', case
          when tt.id is not null then jsonb_build_object(
            'schema', tt.schema,
            'category', tt.category,
            'result_type', tt.result_type
          )
          else null
        end
      ) order by coalesce(category_settings.custom_sort_order, 2147483647),
        coalesce(tt.category, 'General'), coalesce(exam_settings.custom_sort_order, tt.sort_order, 9999),
        oi.created_at, oi.test_name)
      from public.order_items oi
      left join public.test_templates tt on tt.id = oi.template_id
      left join public.organization_exam_settings exam_settings on exam_settings.org_id = o.org_id and exam_settings.template_id = oi.template_id
      left join public.organization_test_category_settings category_settings on category_settings.org_id = o.org_id and category_settings.department_name = coalesce(tt.category, 'General')
      where oi.order_id = o.id
    ), '[]'::jsonb),
    o.firma_name::text,
    o.signature_footer_text::text,
    org.address::text,
    org.phone::text,
    org.email::text,
    org.primary_color::text,
    org.secondary_color::text,
    org.watermark_url::text,
    org.report_footer_text::text
  from public.orders o
  inner join public.organizations org on org.id = o.org_id
  where o.patient_id = p_patient_id and o.org_id = v_org_id and o.created_at <= v_reference_date
    and lower(o.status::text) = 'completada'
  order by o.created_at desc;
end;
$$;

revoke execute on function public.portal_get_patient_orders(uuid, text) from public;
grant execute on function public.portal_get_patient_orders(uuid, text) to anon, authenticated, service_role;

drop function if exists public.get_public_org_brand(uuid);

create or replace function public.get_public_org_brand(p_org_id uuid)
returns table(
  name text,
  logo_url text,
  primary_color text,
  secondary_color text,
  email text,
  phone text,
  address text,
  report_template text,
  watermark_url text,
  report_footer_text text
)
language sql stable security definer set search_path = public as $$
  select o.name, o.logo_url, o.primary_color, o.secondary_color, o.email, o.phone, o.address, o.report_template, o.watermark_url, o.report_footer_text
  from public.organizations o
  where o.id = p_org_id
$$;

revoke execute on function public.get_public_org_brand(uuid) from public;
grant execute on function public.get_public_org_brand(uuid) to anon, authenticated, service_role;

drop function if exists public.get_public_org_brand_by_slug(text);

create or replace function public.get_public_org_brand_by_slug(p_slug text)
returns table(
  name text,
  logo_url text,
  primary_color text,
  secondary_color text,
  email text,
  phone text,
  address text,
  report_template text,
  watermark_url text,
  report_footer_text text
)
language sql stable security definer set search_path = public as $$
  select o.name, o.logo_url, o.primary_color, o.secondary_color, o.email, o.phone, o.address, o.report_template, o.watermark_url, o.report_footer_text
  from public.organizations o
  where o.slug = lower(btrim(p_slug))
$$;

revoke execute on function public.get_public_org_brand_by_slug(text) from public;
grant execute on function public.get_public_org_brand_by_slug(text) to anon, authenticated, service_role;
