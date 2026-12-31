-- =====================================================================
-- יומן אחזקה - סכמה ראשונית
-- היררכיה: מתחם (site) -> בניין (building) -> רכיב (asset)
--          רכיב -> תקלות / טיפולים / בדיקות / הצעות מחיר / קבצים
-- כל טבלה שייכת למשתמש (owner_id) ומוגנת ב-RLS.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- מתחמים ----------
create table public.sites (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  address     text,
  notes       text,
  created_at  timestamptz not null default now()
);

-- ---------- בניינים (כולל "שטח משותף") ----------
create table public.buildings (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  site_id     uuid not null references public.sites(id) on delete cascade,
  name        text not null,                         -- "בניין A" / "מתחם משותף"
  kind        text not null default 'building'
              check (kind in ('building', 'common')),
  address     text,
  floors      int,
  notes       text,
  created_at  timestamptz not null default now()
);

-- ---------- ספקים / קבלנים ----------
create table public.vendors (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  specialty   text,                                  -- "מעליות", "אינסטלציה"...
  phone       text,
  email       text,
  notes       text,
  created_at  timestamptz not null default now()
);

-- ---------- סוגי רכיבים (תבניות) ----------
create table public.asset_types (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,                         -- "מעלית", "משאבה"...
  icon        text,
  created_at  timestamptz not null default now(),
  unique (owner_id, name)
);

-- ---------- סוגי בדיקות (לכל סוג רכיב, עם מחזוריות) ----------
create table public.inspection_types (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_type_id   uuid references public.asset_types(id) on delete cascade,
  name            text not null,                     -- "בדיקת בודק מוסמך"
  interval_months int  not null default 12,
  remind_days     int  not null default 30,          -- כמה ימים לפני פקיעה להתריע
  created_at      timestamptz not null default now()
);

-- ---------- רכיבים ----------
create table public.assets (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  building_id   uuid not null references public.buildings(id) on delete cascade,
  asset_type_id uuid references public.asset_types(id) on delete set null,
  vendor_id     uuid references public.vendors(id) on delete set null,  -- ספק אחזקה קבוע
  name          text not null,                       -- "מעלית 1"
  location      text,                                -- "חדר מכונות גג"
  manufacturer  text,
  model         text,
  serial_number text,
  install_date  date,
  warranty_until date,
  status        text not null default 'active'
                check (status in ('active', 'faulty', 'inactive')),
  notes         text,
  created_at    timestamptz not null default now()
);
create index on public.assets (building_id);

-- ---------- תקלות ----------
create table public.faults (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_id    uuid not null references public.assets(id) on delete cascade,
  vendor_id   uuid references public.vendors(id) on delete set null,
  title       text not null,
  description text,
  priority    text not null default 'normal'
              check (priority in ('low', 'normal', 'high', 'critical')),
  status      text not null default 'open'
              check (status in ('open', 'in_progress', 'closed')),
  opened_at   timestamptz not null default now(),
  closed_at   timestamptz,
  created_at  timestamptz not null default now()
);
create index on public.faults (asset_id);
create index on public.faults (status);

-- ---------- טיפולים / תיקונים שבוצעו ----------
create table public.maintenance_logs (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_id      uuid not null references public.assets(id) on delete cascade,
  fault_id      uuid references public.faults(id) on delete set null,   -- אם התיקון שייך לתקלה
  vendor_id     uuid references public.vendors(id) on delete set null,
  kind          text not null default 'repair'
                check (kind in ('repair', 'preventive', 'other')),
  performed_at  date not null default current_date,
  description   text not null,
  cost          numeric(12,2),
  created_at    timestamptz not null default now()
);
create index on public.maintenance_logs (asset_id);

-- ---------- בדיקות (עם תוקף) ----------
create table public.inspections (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_id           uuid not null references public.assets(id) on delete cascade,
  inspection_type_id uuid references public.inspection_types(id) on delete set null,
  vendor_id          uuid references public.vendors(id) on delete set null,
  name               text not null,                  -- נשמר גם בלי סוג
  performed_at       date not null,
  valid_until        date not null,
  result             text not null default 'pass'
                     check (result in ('pass', 'fail', 'conditional')),
  notes              text,
  created_at         timestamptz not null default now()
);
create index on public.inspections (asset_id);
create index on public.inspections (valid_until);

-- ---------- הצעות מחיר ----------
create table public.quotes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_id    uuid not null references public.assets(id) on delete cascade,
  fault_id    uuid references public.faults(id) on delete set null,
  vendor_id   uuid references public.vendors(id) on delete set null,
  title       text not null,
  amount      numeric(12,2),
  status      text not null default 'pending'
              check (status in ('pending', 'approved', 'rejected')),
  quote_date  date not null default current_date,
  notes       text,
  created_at  timestamptz not null default now()
);
create index on public.quotes (asset_id);

-- ---------- קבצים (תמונות / וידאו / מסמכים) ----------
-- הקובץ עצמו יושב ב-Storage (bucket "attachments"), כאן רק המטא-דאטה.
create table public.attachments (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_id       uuid not null references public.assets(id) on delete cascade,
  fault_id       uuid references public.faults(id) on delete cascade,
  inspection_id  uuid references public.inspections(id) on delete cascade,
  quote_id       uuid references public.quotes(id) on delete cascade,
  maintenance_id uuid references public.maintenance_logs(id) on delete cascade,
  storage_path   text not null,
  file_name      text not null,
  mime_type      text,
  size_bytes     bigint,
  kind           text not null default 'document'
                 check (kind in ('image', 'video', 'document')),
  created_at     timestamptz not null default now()
);
create index on public.attachments (asset_id);

-- =====================================================================
-- תצוגה: הבדיקה האחרונה לכל רכיב+סוג בדיקה, עם ימים שנותרו וסטטוס צבע
-- =====================================================================
create view public.inspection_status
with (security_invoker = true) as
select distinct on (i.asset_id, coalesce(i.inspection_type_id::text, i.name))
  i.*,
  a.name        as asset_name,
  a.building_id,
  b.name        as building_name,
  (i.valid_until - current_date) as days_left,
  case
    when i.valid_until < current_date then 'expired'
    when i.valid_until - current_date <= coalesce(it.remind_days, 30) then 'expiring'
    else 'valid'
  end as validity
from public.inspections i
join public.assets a     on a.id = i.asset_id
join public.buildings b  on b.id = a.building_id
left join public.inspection_types it on it.id = i.inspection_type_id
order by i.asset_id, coalesce(i.inspection_type_id::text, i.name), i.valid_until desc;

-- =====================================================================
-- RLS: כל משתמש רואה ועורך רק את שלו
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'sites','buildings','vendors','asset_types','inspection_types','assets',
    'faults','maintenance_logs','inspections','quotes','attachments'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "owner_all" on public.%I
                     for all to authenticated
                     using (owner_id = (select auth.uid()))
                     with check (owner_id = (select auth.uid()))$p$, t);
  end loop;
end $$;

-- =====================================================================
-- Storage: bucket פרטי לקבצים, נתיב: <owner_id>/<asset_id>/<file>
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', false)
on conflict (id) do nothing;

create policy "attachments_owner_rw" on storage.objects
  for all to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- שכפול בניין: מעתיק את כל הרכיבים מבניין מקור לבניין יעד
-- (שימושי ל-4 בניינים זהים)
-- =====================================================================
create or replace function public.clone_building_assets(src uuid, dst uuid)
returns int
language sql
security invoker
set search_path = ''
as $$
  with ins as (
    insert into public.assets
      (building_id, asset_type_id, vendor_id, name, location,
       manufacturer, model, install_date, warranty_until, notes)
    select dst, asset_type_id, vendor_id, name, location,
           manufacturer, model, install_date, warranty_until, notes
    from public.assets
    where building_id = src
    returning 1
  )
  select count(*)::int from ins;
$$;
