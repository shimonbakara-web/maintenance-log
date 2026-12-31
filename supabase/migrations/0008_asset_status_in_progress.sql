-- סטטוס כחול: in_progress = "בטיפול". האפור "מושבת" משתמש ב-inactive שכבר היה קיים.
alter table public.assets drop constraint assets_status_check;
alter table public.assets add constraint assets_status_check
  check (status in ('active', 'inactive', 'note', 'in_progress', 'attention', 'faulty'));
