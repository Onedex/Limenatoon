-- ============================================================
-- Limenatoon (PT Lintas Menara Nalar) — Supabase Schema & RLS
-- Idempotent & aman untuk database yang sudah memiliki data lama.
-- Jalankan script ini satu kali di Supabase Dashboard -> SQL Editor.
-- ============================================================

-- Pastikan ekstensi UUID tersedia
create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. Tabel Rahasia Server-Side (untuk kode akses Admin)
-- RLS aktif tanpa policy publik: tidak bisa dibaca dari browser.
-- ------------------------------------------------------------
create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz default now()
);

alter table public.app_secrets add column if not exists value text not null default '';
alter table public.app_secrets add column if not exists updated_at timestamptz default now();
alter table public.app_secrets enable row level security;

-- Bersihkan seluruh policy jika ada pada app_secrets (tidak boleh diakses klien)
do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'app_secrets'
  loop
    execute format('drop policy if exists %I on public.app_secrets', pol.policyname);
  end loop;
end $$;

-- Ganti nilai di bawah dengan kode rahasia Admin Anda sendiri sebelum menjalankan:
-- insert into public.app_secrets (key, value)
-- values ('admin_upgrade_code', 'GANTI_DENGAN_KODE_RAHASIA_ANDA')
-- on conflict (key) do update set value = excluded.value, updated_at = now();

-- ------------------------------------------------------------
-- 2. Tabel Profil Pengguna (profiles)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  username text unique not null,
  role text not null default 'member' check (role in ('member', 'admin')),
  saweria_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists role text not null default 'member';
alter table public.profiles add column if not exists saweria_url text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();

-- Lengkapi username/profil yang kosong dari auth.users agar tidak ada user login tanpa profil
do $$
declare
  u record;
  base_uname text;
  candidate_uname text;
begin
  for u in
    select au.id, au.email, au.raw_user_meta_data, au.created_at
    from auth.users au
    left join public.profiles p on p.id = au.id
    where p.id is null
  loop
    base_uname := lower(regexp_replace(
      coalesce(nullif(trim(u.raw_user_meta_data->>'username'), ''), split_part(coalesce(u.email, u.id::text), '@', 1)),
      '[^a-z0-9_]', '_', 'g'
    ));
    if length(base_uname) < 3 then
      base_uname := 'user_' || substr(u.id::text, 1, 6);
    end if;
    candidate_uname := base_uname;
    if exists (select 1 from public.profiles where username = candidate_uname) then
      candidate_uname := base_uname || '_' || substr(u.id::text, 1, 4);
    end if;
    insert into public.profiles (id, full_name, username, role, created_at)
    values (
      u.id,
      coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(u.email, 'Member'), '@', 1)),
      candidate_uname,
      'member',
      coalesce(u.created_at, now())
    )
    on conflict do nothing;
  end loop;
end $$;

create unique index if not exists profiles_username_uidx on public.profiles(username);

alter table public.profiles enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy if exists %I on public.profiles', pol.policyname);
  end loop;
end $$;

-- Helper: cek apakah pengguna saat ini adalah Admin Limena
create or replace function public.is_limena_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.is_limena_admin() to anon, authenticated;

drop policy if exists "Profil publik dapat dibaca semua pengguna" on public.profiles;
create policy "Profil publik dapat dibaca semua pengguna"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "Pengguna dapat membuat profil member miliknya sendiri" on public.profiles;
create policy "Pengguna dapat membuat profil member miliknya sendiri"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id and role = 'member');

drop policy if exists "Pengguna dapat memperbarui profil sendiri tanpa ubah role" on public.profiles;
create policy "Pengguna dapat memperbarui profil sendiri tanpa ubah role"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or public.is_limena_admin())
  with check (
    public.is_limena_admin()
    or (
      auth.uid() = id
      and role = coalesce((select p.role from public.profiles p where p.id = auth.uid()), 'member')
    )
  );

drop policy if exists "Admin dapat menghapus profil" on public.profiles;
create policy "Admin dapat menghapus profil"
  on public.profiles for delete
  to authenticated
  using (public.is_limena_admin());

-- Trigger otomatis membuat profil saat user baru sign up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  desired_username text;
  final_username text;
begin
  desired_username := lower(regexp_replace(
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(coalesce(new.email, new.id::text), '@', 1)),
    '[^a-z0-9_]', '_', 'g'
  ));
  if length(desired_username) < 3 then
    desired_username := 'user_' || substr(new.id::text, 1, 6);
  end if;

  final_username := desired_username;
  if exists (select 1 from public.profiles where username = final_username and id <> new.id) then
    final_username := desired_username || '_' || substr(new.id::text, 1, 4);
  end if;

  insert into public.profiles (id, full_name, username, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(new.email, 'Member'), '@', 1)),
    final_username,
    'member'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ------------------------------------------------------------
-- 3. RPC Upgrade ke Admin (verifikasi secret_code sepenuhnya di server)
-- ------------------------------------------------------------
create or replace function public.upgrade_to_admin(secret_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  stored_code text;
begin
  if auth.uid() is null then
    return false;
  end if;

  select value into stored_code
  from public.app_secrets
  where key = 'admin_upgrade_code';

  if stored_code is null or stored_code = '' then
    return false;
  end if;

  if trim(coalesce(secret_code, '')) = stored_code then
    update public.profiles
    set role = 'admin'
    where id = auth.uid();
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.upgrade_to_admin(text) from public;
grant execute on function public.upgrade_to_admin(text) to authenticated;

-- ------------------------------------------------------------
-- 3b. Migrasi aman kolom ID versi lama (jika bertipe uuid -> text)
-- Agar ID slug (contoh: "detektif-bayangan", "db-1") dan UUID sama-sama didukung.
-- ------------------------------------------------------------
do $$
declare
  needs_id_migration boolean := false;
  pol record;
  fk record;
  target record;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and (
        (table_name = 'novels' and column_name = 'id' and data_type = 'uuid')
        or (table_name = 'chapters' and column_name in ('id', 'novel_id') and data_type = 'uuid')
        or (table_name = 'reading_history' and column_name in ('novel_id', 'chapter_id') and data_type = 'uuid')
        or (table_name = 'likes' and column_name = 'target_id' and data_type = 'uuid')
        or (table_name = 'comments' and column_name in ('novel_id', 'chapter_id') and data_type = 'uuid')
      )
  ) into needs_id_migration;

  if needs_id_migration then
    for pol in
      select tablename, policyname
      from pg_policies
      where schemaname = 'public'
        and tablename in ('novels', 'chapters', 'reading_history', 'likes', 'follows', 'comments')
    loop
      execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
    end loop;

    for fk in
      select tc.table_name, tc.constraint_name
      from information_schema.table_constraints tc
      where tc.table_schema = 'public'
        and tc.constraint_type = 'FOREIGN KEY'
        and tc.table_name in ('chapters', 'reading_history', 'likes', 'comments')
    loop
      execute format('alter table public.%I drop constraint if exists %I', fk.table_name, fk.constraint_name);
    end loop;

    for target in
      select table_name, column_name
      from information_schema.columns
      where table_schema = 'public'
        and data_type = 'uuid'
        and (
          (table_name = 'novels' and column_name = 'id')
          or (table_name = 'chapters' and column_name in ('id', 'novel_id'))
          or (table_name = 'reading_history' and column_name in ('novel_id', 'chapter_id'))
          or (table_name = 'likes' and column_name = 'target_id')
          or (table_name = 'comments' and column_name in ('novel_id', 'chapter_id'))
        )
    loop
      execute format(
        'alter table public.%I alter column %I type text using %I::text',
        target.table_name,
        target.column_name,
        target.column_name
      );
    end loop;
  end if;
end $$;

-- ------------------------------------------------------------
-- 4. Tabel Novels
-- ------------------------------------------------------------
create table if not exists public.novels (
  id text primary key,
  title text not null,
  author text not null,
  author_id uuid references auth.users(id) on delete set null default auth.uid(),
  author_username text,
  synopsis text not null default '',
  cover_image text not null default '',
  genre text not null default 'Drama / Slice of Life' check (genre in (
    'Romansa',
    'Fantasi',
    'Sci-Fi',
    'Misteri & Thriller',
    'Horror',
    'Drama / Slice of Life',
    'Komedi'
  )),
  genres text[] not null default '{}',
  label text not null default 'Karya Komunitas' check (label in ('Originals', 'Karya Komunitas')),
  release_day text not null default 'Sen' check (release_day in ('Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min', 'Tamat')),
  status text not null default 'draft' check (status in ('draft', 'ongoing', 'completed', 'rejected')),
  likes_count integer not null default 0,
  views_count integer not null default 0,
  rating numeric(3,2) not null default 5.0,
  featured_in_hero boolean not null default false,
  editor_pick boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.novels add column if not exists title text not null default '';
alter table public.novels add column if not exists author text not null default '';
alter table public.novels add column if not exists author_id uuid references auth.users(id) on delete set null default auth.uid();
alter table public.novels add column if not exists author_username text;
alter table public.novels add column if not exists synopsis text not null default '';
alter table public.novels add column if not exists cover_image text not null default '';
alter table public.novels add column if not exists genre text not null default 'Drama / Slice of Life';
alter table public.novels add column if not exists genres text[] not null default '{}';
alter table public.novels add column if not exists label text not null default 'Karya Komunitas';
alter table public.novels add column if not exists release_day text not null default 'Sen';
alter table public.novels add column if not exists status text not null default 'UP';
alter table public.novels add column if not exists likes_count integer not null default 0;
alter table public.novels add column if not exists views_count integer not null default 0;
alter table public.novels add column if not exists rating numeric(3,2) not null default 5.0;
alter table public.novels add column if not exists featured_in_hero boolean not null default false;
alter table public.novels add column if not exists editor_pick boolean not null default false;
alter table public.novels add column if not exists created_at timestamptz not null default now();

-- Selaraskan check constraint novels (terutama novels_release_day_check) tanpa merusak data lama
alter table public.novels drop constraint if exists novels_release_day_check;
alter table public.novels drop constraint if exists novels_genre_check;
alter table public.novels drop constraint if exists novels_label_check;
alter table public.novels drop constraint if exists novels_status_check;

update public.novels
set release_day = case lower(trim(coalesce(release_day, '')))
  when 'sen' then 'Sen'
  when 'senin' then 'Sen'
  when 'sel' then 'Sel'
  when 'selasa' then 'Sel'
  when 'rab' then 'Rab'
  when 'rabu' then 'Rab'
  when 'kam' then 'Kam'
  when 'kamis' then 'Kam'
  when 'jum' then 'Jum'
  when 'jumat' then 'Jum'
  when 'sab' then 'Sab'
  when 'sabtu' then 'Sab'
  when 'min' then 'Min'
  when 'minggu' then 'Min'
  when 'tamat' then 'Tamat'
  else 'Sen'
end
where release_day is null
   or release_day not in ('Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min', 'Tamat');

update public.novels
set label = 'Karya Komunitas'
where label is null or label not in ('Originals', 'Karya Komunitas');

update public.novels
set status = 'UP'
where status is null or status not in ('UP', 'NEW', 'TAMAT');

update public.novels
set genre = 'Drama / Slice of Life'
where genre is null or genre not in (
  'Romansa',
  'Fantasi',
  'Sci-Fi',
  'Misteri & Thriller',
  'Horror',
  'Drama / Slice of Life',
  'Komedi'
);

alter table public.novels
  add constraint novels_release_day_check
  check (release_day in ('Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min', 'Tamat', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'));

alter table public.novels
  add constraint novels_label_check
  check (label in ('Originals', 'Karya Komunitas'));

alter table public.novels
  add constraint novels_status_check
  check (status in ('UP', 'NEW', 'TAMAT'));

alter table public.novels
  add constraint novels_genre_check
  check (genre in (
    'Romansa',
    'Fantasi',
    'Sci-Fi',
    'Misteri & Thriller',
    'Horror',
    'Drama / Slice of Life',
    'Komedi'
  ));

alter table public.novels enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'novels'
  loop
    execute format('drop policy if exists %I on public.novels', pol.policyname);
  end loop;
end $$;

drop policy if exists "Novel dapat dibaca semua pengguna" on public.novels;
create policy "Novel dapat dibaca semua pengguna"
  on public.novels for select
  to anon, authenticated
  using (true);

drop policy if exists "Member membuat Karya Komunitas, Admin membuat Originals atau Karya Komunitas" on public.novels;
create policy "Member membuat Karya Komunitas, Admin membuat Originals atau Karya Komunitas"
  on public.novels for insert
  to authenticated
  with check (
    public.is_limena_admin()
    or (
      auth.uid()::text = author_id::text
      and label = 'Karya Komunitas'
      and coalesce(featured_in_hero, false) = false
      and coalesce(editor_pick, false) = false
    )
  );

drop policy if exists "Penulis atau Admin dapat memperbarui novel" on public.novels;
create policy "Penulis atau Admin dapat memperbarui novel"
  on public.novels for update
  to authenticated
  using (auth.uid()::text = author_id::text or public.is_limena_admin())
  with check (
    public.is_limena_admin()
    or (
      auth.uid()::text = author_id::text
      and label = 'Karya Komunitas'
      and coalesce(featured_in_hero, false) = false
      and coalesce(editor_pick, false) = false
    )
  );

drop policy if exists "Penulis atau Admin dapat menghapus novel" on public.novels;
create policy "Penulis atau Admin dapat menghapus novel"
  on public.novels for delete
  to authenticated
  using (auth.uid()::text = author_id::text or public.is_limena_admin());

-- ------------------------------------------------------------
-- 5. Tabel Chapters (status: 'draft' | 'published')
-- ------------------------------------------------------------
create table if not exists public.chapters (
  id text primary key,
  novel_id text not null references public.novels(id) on delete cascade,
  chapter_number integer not null default 1,
  title text not null default '',
  content text[] not null default '{}',
  status text not null default 'published' check (status in ('draft', 'published')),
  release_date text not null default '',
  likes_count integer not null default 0,
  author_id uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.chapters add column if not exists novel_id text;
alter table public.chapters add column if not exists chapter_number integer not null default 1;
alter table public.chapters add column if not exists title text not null default '';
alter table public.chapters add column if not exists content text[] not null default '{}';
alter table public.chapters add column if not exists status text not null default 'published';
alter table public.chapters add column if not exists release_date text not null default '';
alter table public.chapters add column if not exists likes_count integer not null default 0;
alter table public.chapters add column if not exists author_id uuid references auth.users(id) on delete set null default auth.uid();
alter table public.chapters add column if not exists created_at timestamptz not null default now();

update public.chapters set status = 'published' where status is null or status not in ('draft', 'published');

alter table public.chapters drop constraint if exists chapters_status_check;
alter table public.chapters
  add constraint chapters_status_check
  check (status in ('draft', 'published'));

create index if not exists chapters_novel_idx on public.chapters(novel_id, chapter_number);

alter table public.chapters enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'chapters'
  loop
    execute format('drop policy if exists %I on public.chapters', pol.policyname);
  end loop;
end $$;

drop policy if exists "Bab terbit untuk semua, draf hanya untuk penulis atau Admin" on public.chapters;
create policy "Bab terbit untuk semua, draf hanya untuk penulis atau Admin"
  on public.chapters for select
  to anon, authenticated
  using (
    coalesce(status, 'published') = 'published'
    or auth.uid()::text = author_id::text
    or public.is_limena_admin()
    or exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id and n.author_id::text = auth.uid()::text
    )
  );

drop policy if exists "Penulis atau Admin dapat menambah bab" on public.chapters;
create policy "Penulis atau Admin dapat menambah bab"
  on public.chapters for insert
  to authenticated
  with check (
    public.is_limena_admin()
    or (
      auth.uid()::text = author_id::text
      and exists (
        select 1 from public.novels n
        where n.id = chapters.novel_id and n.author_id::text = auth.uid()::text
      )
    )
  );

drop policy if exists "Penulis atau Admin dapat memperbarui bab" on public.chapters;
create policy "Penulis atau Admin dapat memperbarui bab"
  on public.chapters for update
  to authenticated
  using (
    public.is_limena_admin()
    or auth.uid()::text = author_id::text
    or exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id and n.author_id::text = auth.uid()::text
    )
  )
  with check (
    public.is_limena_admin()
    or (
      auth.uid()::text = author_id::text
      and exists (
        select 1 from public.novels n
        where n.id = chapters.novel_id and n.author_id::text = auth.uid()::text
      )
    )
  );

drop policy if exists "Penulis atau Admin dapat menghapus bab" on public.chapters;
create policy "Penulis atau Admin dapat menghapus bab"
  on public.chapters for delete
  to authenticated
  using (
    public.is_limena_admin()
    or auth.uid()::text = author_id::text
    or exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id and n.author_id::text = auth.uid()::text
    )
  );

-- ------------------------------------------------------------
-- 6. Tabel Reading History (sinkron per akun di semua perangkat)
-- ------------------------------------------------------------
create table if not exists public.reading_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  novel_id text not null references public.novels(id) on delete cascade,
  chapter_id text not null default '',
  chapter_number integer not null default 1,
  chapter_title text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, novel_id)
);

alter table public.reading_history add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.reading_history add column if not exists novel_id text;
alter table public.reading_history add column if not exists chapter_id text not null default '';
alter table public.reading_history add column if not exists chapter_number integer not null default 1;
alter table public.reading_history add column if not exists chapter_title text not null default '';
alter table public.reading_history add column if not exists updated_at timestamptz not null default now();

-- Pastikan unique index (user_id, novel_id) tersedia untuk upsert onConflict
do $$
begin
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'reading_history'
      and indexdef ~* '^create unique index.*\(user_id,\s*novel_id\)'
  ) then
    delete from public.reading_history a
    using public.reading_history b
    where a.ctid < b.ctid
      and a.user_id is not distinct from b.user_id
      and a.novel_id is not distinct from b.novel_id;

    create unique index if not exists reading_history_user_novel_uidx
      on public.reading_history(user_id, novel_id);
  end if;
end $$;

alter table public.reading_history enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'reading_history'
  loop
    execute format('drop policy if exists %I on public.reading_history', pol.policyname);
  end loop;
end $$;

drop policy if exists "Pengguna membaca histori bacanya sendiri" on public.reading_history;
create policy "Pengguna membaca histori bacanya sendiri"
  on public.reading_history for select
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin());

drop policy if exists "Pengguna menambah histori bacanya sendiri" on public.reading_history;
create policy "Pengguna menambah histori bacanya sendiri"
  on public.reading_history for insert
  to authenticated
  with check (auth.uid()::text = user_id::text or public.is_limena_admin());

drop policy if exists "Pengguna memperbarui histori bacanya sendiri" on public.reading_history;
create policy "Pengguna memperbarui histori bacanya sendiri"
  on public.reading_history for update
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin())
  with check (auth.uid()::text = user_id::text or public.is_limena_admin());

drop policy if exists "Pengguna menghapus histori bacanya sendiri" on public.reading_history;
create policy "Pengguna menghapus histori bacanya sendiri"
  on public.reading_history for delete
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin());

-- ------------------------------------------------------------
-- 7. Tabel Likes (untuk novel & bab)
-- ------------------------------------------------------------
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('novel', 'chapter')),
  target_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

alter table public.likes add column if not exists id uuid default gen_random_uuid();
alter table public.likes add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.likes add column if not exists target_type text not null default 'novel';
alter table public.likes add column if not exists target_id text not null default '';
alter table public.likes add column if not exists created_at timestamptz not null default now();

update public.likes set id = gen_random_uuid() where id is null;

-- Jika tabel likes versi lama memiliki kolom novel_id/chapter_id NOT NULL, longgarkan agar insert target_type/target_id tidak gagal
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'likes' and column_name = 'novel_id' and is_nullable = 'NO'
  ) then
    alter table public.likes alter column novel_id drop not null;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'likes' and column_name = 'chapter_id' and is_nullable = 'NO'
  ) then
    alter table public.likes alter column chapter_id drop not null;
  end if;
end $$;

create index if not exists likes_target_idx on public.likes(target_type, target_id);
do $$
begin
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'likes'
      and indexdef ~* '^create unique index.*\(user_id,\s*target_type,\s*target_id\)'
  ) then
    delete from public.likes a
    using public.likes b
    where a.ctid < b.ctid
      and a.user_id is not distinct from b.user_id
      and a.target_type is not distinct from b.target_type
      and a.target_id is not distinct from b.target_id;

    create unique index if not exists likes_user_target_uidx
      on public.likes(user_id, target_type, target_id);
  end if;
end $$;

alter table public.likes enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'likes'
  loop
    execute format('drop policy if exists %I on public.likes', pol.policyname);
  end loop;
end $$;

drop policy if exists "Likes dapat dibaca untuk menghitung total suka" on public.likes;
create policy "Likes dapat dibaca untuk menghitung total suka"
  on public.likes for select
  to anon, authenticated
  using (true);

drop policy if exists "Pengguna login dapat memberi suka" on public.likes;
create policy "Pengguna login dapat memberi suka"
  on public.likes for insert
  to authenticated
  with check (auth.uid()::text = user_id::text or public.is_limena_admin());

drop policy if exists "Pengguna dapat memperbarui suka miliknya" on public.likes;
create policy "Pengguna dapat memperbarui suka miliknya"
  on public.likes for update
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin())
  with check (auth.uid()::text = user_id::text or public.is_limena_admin());

drop policy if exists "Pengguna dapat mencabut suka miliknya" on public.likes;
create policy "Pengguna dapat mencabut suka miliknya"
  on public.likes for delete
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin());

-- ------------------------------------------------------------
-- 8. Tabel Follows (ikuti penulis)
-- ------------------------------------------------------------
create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references auth.users(id) on delete cascade,
  author_key text not null,
  created_at timestamptz not null default now(),
  unique (follower_id, author_key)
);

alter table public.follows add column if not exists id uuid default gen_random_uuid();
alter table public.follows add column if not exists follower_id uuid references auth.users(id) on delete cascade;
alter table public.follows add column if not exists author_key text not null default '';
alter table public.follows add column if not exists created_at timestamptz not null default now();

update public.follows set id = gen_random_uuid() where id is null;

-- Jika tabel follows versi lama memiliki kolom lama NOT NULL, longgarkan agar insert (follower_id, author_key) tidak gagal
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'follows' and column_name = 'user_id' and is_nullable = 'NO'
  ) then
    alter table public.follows alter column user_id drop not null;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'follows' and column_name = 'following_id' and is_nullable = 'NO'
  ) then
    alter table public.follows alter column following_id drop not null;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'follows' and column_name = 'author_id' and is_nullable = 'NO'
  ) then
    alter table public.follows alter column author_id drop not null;
  end if;
end $$;

create index if not exists follows_author_idx on public.follows(author_key);
do $$
begin
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'follows'
      and indexdef ~* '^create unique index.*\(follower_id,\s*author_key\)'
  ) then
    delete from public.follows a
    using public.follows b
    where a.ctid < b.ctid
      and a.follower_id is not distinct from b.follower_id
      and a.author_key is not distinct from b.author_key;

    create unique index if not exists follows_follower_author_uidx
      on public.follows(follower_id, author_key);
  end if;
end $$;

alter table public.follows enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'follows'
  loop
    execute format('drop policy if exists %I on public.follows', pol.policyname);
  end loop;
end $$;

drop policy if exists "Data follow dapat dibaca untuk menghitung pengikut" on public.follows;
create policy "Data follow dapat dibaca untuk menghitung pengikut"
  on public.follows for select
  to anon, authenticated
  using (true);

drop policy if exists "Pengguna login dapat mengikuti penulis" on public.follows;
create policy "Pengguna login dapat mengikuti penulis"
  on public.follows for insert
  to authenticated
  with check (auth.uid()::text = follower_id::text or public.is_limena_admin());

drop policy if exists "Pengguna dapat memperbarui data follow miliknya" on public.follows;
create policy "Pengguna dapat memperbarui data follow miliknya"
  on public.follows for update
  to authenticated
  using (auth.uid()::text = follower_id::text or public.is_limena_admin())
  with check (auth.uid()::text = follower_id::text or public.is_limena_admin());

drop policy if exists "Pengguna dapat berhenti mengikuti penulis" on public.follows;
create policy "Pengguna dapat berhenti mengikuti penulis"
  on public.follows for delete
  to authenticated
  using (auth.uid()::text = follower_id::text or public.is_limena_admin());

-- ------------------------------------------------------------
-- 9. Tabel Comments (komentar per bab)
-- ------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  novel_id text not null references public.novels(id) on delete cascade,
  chapter_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  author_username text not null default '',
  author_role text not null default 'member' check (author_role in ('member', 'admin')),
  content text not null check (length(trim(content)) >= 2),
  created_at timestamptz not null default now()
);

alter table public.comments add column if not exists id uuid default gen_random_uuid();
alter table public.comments add column if not exists novel_id text;
alter table public.comments add column if not exists chapter_id text not null default '';
alter table public.comments add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.comments add column if not exists author_name text not null default '';
alter table public.comments add column if not exists author_username text not null default '';
alter table public.comments add column if not exists author_role text not null default 'member';
alter table public.comments add column if not exists content text not null default '';
alter table public.comments add column if not exists created_at timestamptz not null default now();

create index if not exists comments_chapter_idx on public.comments(chapter_id, created_at desc);

alter table public.comments enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'comments'
  loop
    execute format('drop policy if exists %I on public.comments', pol.policyname);
  end loop;
end $$;

drop policy if exists "Komentar dapat dibaca semua pengguna" on public.comments;
create policy "Komentar dapat dibaca semua pengguna"
  on public.comments for select
  to anon, authenticated
  using (true);

drop policy if exists "Pengguna login dapat menulis komentar atas namanya sendiri" on public.comments;
create policy "Pengguna login dapat menulis komentar atas namanya sendiri"
  on public.comments for insert
  to authenticated
  with check (
    public.is_limena_admin()
    or (
      auth.uid()::text = user_id::text
      and author_role = coalesce((select p.role from public.profiles p where p.id = auth.uid()), 'member')
    )
  );

drop policy if exists "Penulis komentar atau Admin dapat memperbarui komentar" on public.comments;
create policy "Penulis komentar atau Admin dapat memperbarui komentar"
  on public.comments for update
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin())
  with check (
    public.is_limena_admin()
    or (
      auth.uid()::text = user_id::text
      and author_role = coalesce((select p.role from public.profiles p where p.id = auth.uid()), 'member')
    )
  );

drop policy if exists "Penulis komentar atau Admin dapat menghapus komentar" on public.comments;
create policy "Penulis komentar atau Admin dapat menghapus komentar"
  on public.comments for delete
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin());

-- ------------------------------------------------------------
-- 10. Tabel Pengajuan Naskah (submissions)
-- ------------------------------------------------------------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  author_name text not null default '',
  title text not null default '',
  genre text not null default '',
  purpose text not null default '',
  synopsis text not null default '',
  contact text not null default '',
  created_at timestamptz not null default now()
);

alter table public.submissions add column if not exists id uuid default gen_random_uuid();
alter table public.submissions add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.submissions add column if not exists author_name text not null default '';
alter table public.submissions add column if not exists title text not null default '';
alter table public.submissions add column if not exists genre text not null default '';
alter table public.submissions add column if not exists purpose text not null default '';
alter table public.submissions add column if not exists synopsis text not null default '';
alter table public.submissions add column if not exists contact text not null default '';
alter table public.submissions add column if not exists created_at timestamptz not null default now();

alter table public.submissions enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'submissions'
  loop
    execute format('drop policy if exists %I on public.submissions', pol.policyname);
  end loop;
end $$;

drop policy if exists "Pengguna dapat mengirim pengajuan naskah" on public.submissions;
create policy "Pengguna dapat mengirim pengajuan naskah"
  on public.submissions for insert
  to anon, authenticated
  with check (user_id is null or auth.uid()::text = user_id::text);

drop policy if exists "Pengguna membaca pengajuannya sendiri atau Admin membaca semua" on public.submissions;
create policy "Pengguna membaca pengajuannya sendiri atau Admin membaca semua"
  on public.submissions for select
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin());

drop policy if exists "Admin atau pengirim dapat menghapus pengajuan" on public.submissions;
create policy "Admin atau pengirim dapat menghapus pengajuan"
  on public.submissions for delete
  to authenticated
  using (auth.uid()::text = user_id::text or public.is_limena_admin());

-- ------------------------------------------------------------
-- 11. Hak Akses Schema & Tabel (GRANT untuk anon & authenticated)
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;

revoke all on public.app_secrets from anon, authenticated, public;

grant select on public.profiles, public.novels, public.chapters, public.likes, public.follows, public.comments
  to anon, authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.novels,
  public.chapters,
  public.reading_history,
  public.likes,
  public.follows,
  public.comments
  to authenticated;

grant insert on public.submissions to anon, authenticated;
grant select, update, delete on public.submissions to authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;

-- Pastikan PostgREST memuat ulang cache schema dan policy terbaru
NOTIFY pgrst, 'reload schema';
