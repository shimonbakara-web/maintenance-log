-- =====================================================================
-- מסמכים: קובץ אחד עם סיווג, שמקושר לפריט אחד או לכמה פריטים
-- הקובץ עצמו יושב ב-Storage (bucket פרטי "attachments"), בנתיב <owner_id>/<uuid>.<סיומת>
-- =====================================================================

create table public.documents (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title         text not null,
  category      text not null,
  doc_date      date,
  vendor_id     uuid references public.vendors(id) on delete set null,
  notes         text,
  storage_path  text not null unique,
  file_name     text not null,
  mime_type     text,
  size_bytes    bigint,
  created_at    timestamptz not null default now()
);
create index on public.documents (vendor_id);

create table public.document_assets (
  document_id   uuid not null references public.documents(id) on delete cascade,
  asset_id      uuid not null references public.assets(id) on delete cascade,
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (document_id, asset_id)
);
create index on public.document_assets (asset_id);

do $$
declare t text;
begin
  foreach t in array array['documents', 'document_assets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "owner_all" on public.%I
                     for all to authenticated
                     using (owner_id = (select auth.uid()))
                     with check (owner_id = (select auth.uid()))$p$, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- מגבלות על הקבצים: עד 50MB, תמונות, PDF, Word ו-Excel
update storage.buckets set
  file_size_limit = 52428800,
  allowed_mime_types = array[
    'image/*', 'application/pdf',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
where id = 'attachments';
