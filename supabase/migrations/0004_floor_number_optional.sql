-- קומה יכולה להיות עם מספר, עם שם, או עם שניהם - אבל לא בלי אף אחד מהם
alter table public.floors alter column number drop not null;
alter table public.floors add constraint floors_name_or_number
  check (number is not null or nullif(trim(name), '') is not null);
