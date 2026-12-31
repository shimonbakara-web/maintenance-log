-- =====================================================================
-- שלב 1: קומות בתוך בניין
-- כל קומה שייכת לבניין. level קובע את הסדר (גבוה = למעלה), ואפשר לשנות אותו.
-- שם הקומה חופשי לגמרי: "קומה 3", "גג", "חניון מינוס 2", "מרתף טכני".
-- =====================================================================

create table public.floors (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  building_id uuid not null references public.buildings(id) on delete cascade,
  name        text not null,
  level       int  not null default 0,
  notes       text,
  created_at  timestamptz not null default now()
);
create index on public.floors (building_id, level);

alter table public.floors enable row level security;
create policy "owner_all" on public.floors
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
