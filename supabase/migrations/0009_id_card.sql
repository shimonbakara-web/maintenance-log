-- =====================================================================
-- תעודת זהות לפריט: שדות, ערכים, תאריכים (עם תוקף), וחברות עם אנשי קשר
-- =====================================================================

-- האם רשימת השדות המוכנה כבר נוצרה לסוג (כדי ששדות שנמחקו לא יחזרו לבד)
alter table public.asset_types add column fields_ready boolean not null default false;

-- ---------- שדות: של סוג שלם, או של פריט אחד בלבד ----------
create table public.type_fields (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type_id     uuid references public.asset_types(id) on delete cascade,
  asset_id    uuid references public.assets(id) on delete cascade,
  label       text not null,
  kind        text not null default 'text'
              check (kind in ('text', 'date', 'event', 'check')),  -- event = תאריך ופירוט, check = גם תוקף
  position    int  not null default 0,
  created_at  timestamptz not null default now(),
  check (num_nonnulls(type_id, asset_id) = 1)
);
create index on public.type_fields (type_id);
create index on public.type_fields (asset_id);

-- ---------- ערכים קבועים (text / date): ערך אחד לכל שדה בפריט ----------
create table public.asset_values (
  asset_id    uuid not null references public.assets(id) on delete cascade,
  field_id    uuid not null references public.type_fields(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  value       text,
  primary key (asset_id, field_id)
);
create index on public.asset_values (field_id);

-- ---------- רישומים עם תאריך (event / check): האחרון מוצג, הקודמים נשמרים ----------
create table public.asset_events (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_id    uuid not null references public.assets(id) on delete cascade,
  field_id    uuid not null references public.type_fields(id) on delete cascade,
  event_date  date not null,
  valid_until date,
  note        text,
  created_at  timestamptz not null default now()
);
create index on public.asset_events (asset_id);
create index on public.asset_events (field_id);

-- ---------- אנשי קשר של חברה (הטבלה vendors כבר קיימת) ----------
create table public.contacts (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vendor_id   uuid not null references public.vendors(id) on delete cascade,
  name        text not null,
  role        text,
  phone       text,
  email       text,
  created_at  timestamptz not null default now(),
  unique (id, vendor_id)
);
create index on public.contacts (vendor_id);

-- ---------- קישור חברות לפריט, עם תפקיד לכל אחת ----------
create table public.asset_vendors (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_id    uuid not null references public.assets(id) on delete cascade,
  vendor_id   uuid not null references public.vendors(id) on delete cascade,
  contact_id  uuid,
  role        text,
  created_at  timestamptz not null default now(),
  -- איש הקשר חייב להיות מאותה חברה
  foreign key (contact_id, vendor_id) references public.contacts (id, vendor_id) on delete set null (contact_id)
);
create index on public.asset_vendors (asset_id);
create index on public.asset_vendors (vendor_id);
create index on public.asset_vendors (contact_id);

-- ---------- הרשאות: כל משתמש רואה ועורך רק את שלו ----------
do $$
declare t text;
begin
  foreach t in array array['type_fields', 'asset_values', 'asset_events', 'contacts', 'asset_vendors'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "owner_all" on public.%I
                     for all to authenticated
                     using (owner_id = (select auth.uid()))
                     with check (owner_id = (select auth.uid()))$p$, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
