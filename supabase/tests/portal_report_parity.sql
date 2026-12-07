-- Test for migration 20261207000000_portal_report_parity. Rolled back.
--   npm run test:db -- portal_report_parity
-- Prints "Portal report parity passed".

begin;

create function pg_temp.assert_true(p_value boolean, p_label text) returns void language plpgsql as $$
begin
  if p_value is distinct from true then
    raise exception 'Assertion failed: %', p_label;
  end if;
end;
$$;

create function pg_temp.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end;
$$;

create temp table ids (k text primary key, v uuid);
insert into ids values
  ('org', gen_random_uuid()),
  ('user', gen_random_uuid()),
  ('patient', gen_random_uuid()),
  ('tplMicro', gen_random_uuid()),
  ('order', gen_random_uuid()),
  ('item', gen_random_uuid());
grant select on ids to authenticated, anon;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select v from ids where k = p_key $$;

insert into public.organizations (
  id, name, slug, address, phone, email, primary_color, secondary_color,
  report_template, watermark_url, report_footer_text
) values (
  pg_temp.id('org'),
  'Laboratorio Parity Test',
  'laboratorio-parity-test',
  'Av. Principal 100',
  '0412-0000000',
  'parity@lab.test',
  '#b91c1c',
  '#1e293b',
  'rivalta',
  'https://example.invalid/watermark.png',
  'Pie de pagina de prueba'
);

insert into auth.users (id, email) values (pg_temp.id('user'), 'parity@lab.test');
insert into public.profiles (id, org_id, role, full_name, email, firma_url, sello_url, signature_footer_text)
values (
  pg_temp.id('user'),
  pg_temp.id('org'),
  'bioanalyst',
  'Lic. Parity',
  'parity@lab.test',
  'https://example.invalid/firma.png',
  'https://example.invalid/sello.png',
  E'Lic. Parity\nMPPS 9999'
)
on conflict (id) do update set
  org_id = excluded.org_id,
  role = excluded.role,
  firma_url = excluded.firma_url,
  sello_url = excluded.sello_url,
  signature_footer_text = excluded.signature_footer_text;

insert into public.patients (id, org_id, id_number, first_name, last_name, date_of_birth, gender, created_by)
values (pg_temp.id('patient'), pg_temp.id('org'), 'PARITY-1', 'Paulette', 'Casas', '2014-01-01', 'femenino', pg_temp.id('user'));

insert into public.test_templates (id, org_id, name, category, base_price, result_type, schema)
values (
  pg_temp.id('tplMicro'),
  pg_temp.id('org'),
  'Urocultivo',
  'MICROBIOLOGIA',
  15,
  'MICROBIOLOGY',
  '{
    "microbiology_fields": [
      {"id": "f1", "key": "sample_type", "label": "TIPO DE CULTIVO ", "fixed": true},
      {"id": "f2", "key": "gram_stain", "label": "TIPO DE MUESTRA ", "fixed": true},
      {"id": "f3", "key": "extra_gram", "label": "COLORACION DE GRAM ", "fixed": false},
      {"id": "f4", "key": "culture_result", "label": "Resultado del Cultivo", "fixed": true}
    ]
  }'::jsonb
);

insert into public.orders (
  id, org_id, patient_id, created_by, status, firma_url, firma_name, sello_url, signature_footer_text
) values (
  pg_temp.id('order'),
  pg_temp.id('org'),
  pg_temp.id('patient'),
  pg_temp.id('user'),
  'completada',
  'https://example.invalid/firma.png',
  'Lic. Parity',
  'https://example.invalid/sello.png',
  E'Lic. Parity\nMPPS 9999'
);

update public.orders set access_pin = 'PARITYPIN1' where id = pg_temp.id('order');

insert into public.order_items (id, order_id, template_id, test_name, price_at_order, results_data)
values (
  pg_temp.id('item'),
  pg_temp.id('order'),
  pg_temp.id('tplMicro'),
  'Urocultivo',
  15,
  '{
    "result_type": "MICROBIOLOGY",
    "sample_type": "UROCULTIVO",
    "gram_stain": "ORINA",
    "extra_fields": {"extra_gram": "Bacilos gramnegativos"},
    "culture_mode": "germs",
    "isolated_germs": ["Escherichia coli"],
    "antibiogram": []
  }'::jsonb
);

select pg_temp.act_as_anon();

select pg_temp.assert_true((
  select watermark_url = 'https://example.invalid/watermark.png'
     and report_footer_text = 'Pie de pagina de prueba'
  from public.get_public_org_brand(pg_temp.id('org'))
), 'get_public_org_brand returns watermark_url and report_footer_text');

select pg_temp.assert_true((
  select watermark_url = 'https://example.invalid/watermark.png'
     and report_footer_text = 'Pie de pagina de prueba'
  from public.get_public_org_brand_by_slug('laboratorio-parity-test')
), 'get_public_org_brand_by_slug returns watermark_url and report_footer_text');

select pg_temp.assert_true((
  select
    signature_footer_text = E'Lic. Parity\nMPPS 9999'
    and firma_name = 'Lic. Parity'
    and org_address = 'Av. Principal 100'
    and org_phone = '0412-0000000'
    and org_email = 'parity@lab.test'
    and org_primary_color = '#b91c1c'
    and org_secondary_color = '#1e293b'
    and org_watermark_url = 'https://example.invalid/watermark.png'
    and org_report_footer_text = 'Pie de pagina de prueba'
    and (items->0->'template_schema'->'microbiology_fields'->2->>'label') = 'COLORACION DE GRAM '
    and (items->0->'test_templates'->>'result_type') = 'MICROBIOLOGY'
    and (items->0->'test_templates'->'schema'->'microbiology_fields'->0->>'label') = 'TIPO DE CULTIVO '
  from public.portal_get_patient_orders(pg_temp.id('patient'), 'PARITYPIN1')
), 'portal_get_patient_orders returns template_schema, test_templates, signature_footer_text, and lab report fields');

reset role;

do $$ begin raise notice 'Portal report parity passed'; end $$;
rollback;
