-- סטטוס ידני לפריט: active = ירוק, attention = צהוב, faulty = אדום.
-- (inactive נשאר אפשרי במסד, ועדיין לא בשימוש באפליקציה)
alter table public.assets drop constraint assets_status_check;
alter table public.assets add constraint assets_status_check
  check (status in ('active', 'attention', 'faulty', 'inactive'));
