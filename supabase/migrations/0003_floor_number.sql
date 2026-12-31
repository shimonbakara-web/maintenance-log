-- =====================================================================
-- קומה: מספר (חובה) + שם (רשות)
-- level נשאר רק בשביל סדר התצוגה.
-- =====================================================================

alter table public.floors add column number int;
alter table public.floors alter column name drop not null;

-- המרת קומות קיימות: "קומה 5" -> מספר 5 בלי שם
update public.floors
   set number = substring(name from '^קומה\s*(-?\d+)$')::int,
       name   = null
 where name ~ '^קומה\s*-?\d+$';

update public.floors set number = 0 where number is null and name = 'קומת קרקע';

-- כל השאר (למשל "גג"): המספר הבא מעל הגבוה ביותר בבניין, השם נשמר
update public.floors f
   set number = coalesce((select max(number) from public.floors x
                           where x.building_id = f.building_id), -1) + 1
 where number is null;

alter table public.floors alter column number set not null;
