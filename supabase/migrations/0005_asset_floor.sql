-- =====================================================================
-- קישור פריט (asset) לקומה. בלי קומה = "כללי לבניין".
-- המסד מוודא שהקומה שייכת לאותו בניין של הפריט.
-- כשקומה נמחקת, הפריטים שלה נשארים בבניין ועוברים ל"כללי לבניין".
-- =====================================================================

alter table public.floors add constraint floors_id_building_key unique (id, building_id);

alter table public.assets add column floor_id uuid;
alter table public.assets add constraint assets_floor_fkey
  foreign key (floor_id, building_id) references public.floors (id, building_id)
  on delete set null (floor_id);

create index on public.assets (floor_id);
create index on public.assets (asset_type_id);
