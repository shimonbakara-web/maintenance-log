-- סטטוס סגול: note = "הערה מיוחדת"
alter table public.assets drop constraint assets_status_check;
alter table public.assets add constraint assets_status_check
  check (status in ('active', 'note', 'attention', 'faulty', 'inactive'));
