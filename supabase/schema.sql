-- ============================================================
-- Limenatoon (PT Lintas Menara Nalar) — Supabase Schema & RLS
-- Jalankan script ini di Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Tabel Rahasia Server-Side (untuk kode akses Admin)
-- RLS aktif tanpa policy publik: tidak bisa dibaca dari browser.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz default now()
);
alter table public.app_secrets enable row level security;

-- Ganti nilai di bawah dengan kode rahasia Admin Anda sendiri sebelum menjalankan:
-- insert into public.app_secrets (key, value)
-- values ('admin_upgrade_code', 'GANTI_DENGAN_KODE_RAHASIA_ANDA')
-- on conflict (key) do update set value = excluded.value, updated_at = now();

-- 2. Tabel Profil Pengguna
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  username text unique not null,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profil publik dapat dibaca semua pengguna"
  on public.profiles for select
  using (true);

create policy "Pengguna dapat membuat profil member miliknya sendiri"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'member');

create policy "Pengguna dapat memperbarui profil sendiri tanpa ubah role"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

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

-- Trigger otomatis membuat profil saat user baru sign up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  desired_username text;
begin
  desired_username := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)), '[^a-z0-9_]', '_', 'g'));
  if length(desired_username) < 3 then
    desired_username := desired_username || '_' || substr(new.id::text, 1, 4);
  end if;

  insert into public.profiles (id, full_name, username, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    desired_username,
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

-- 3. RPC Upgrade ke Admin (verifikasi secret_code sepenuhnya di server)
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

-- 4. Tabel Novels
create table if not exists public.novels (
  id text primary key,
  title text not null,
  author text not null,
  author_id uuid references auth.users(id) on delete set null,
  author_username text,
  synopsis text not null,
  cover_image text not null default '',
  genre text not null check (genre in (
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
  release_day text not null check (release_day in ('Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min', 'Tamat')),
  status text not null default 'UP' check (status in ('UP', 'NEW', 'TAMAT')),
  likes_count integer not null default 0,
  views_count integer not null default 0,
  rating numeric(3,2) not null default 5.0,
  featured_in_hero boolean not null default false,
  editor_pick boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.novels enable row level security;

create policy "Novel dapat dibaca semua pengguna"
  on public.novels for select
  using (true);

create policy "Member membuat Karya Komunitas, Admin membuat Originals atau Karya Komunitas"
  on public.novels for insert
  with check (
    auth.uid() = author_id
    and (
      public.is_limena_admin()
      or (label = 'Karya Komunitas' and featured_in_hero = false and editor_pick = false)
    )
  );

create policy "Penulis atau Admin dapat memperbarui novel"
  on public.novels for update
  using (auth.uid() = author_id or public.is_limena_admin())
  with check (
    public.is_limena_admin()
    or (
      auth.uid() = author_id
      and label = 'Karya Komunitas'
      and featured_in_hero = false
      and editor_pick = false
    )
  );

create policy "Penulis atau Admin dapat menghapus novel"
  on public.novels for delete
  using (auth.uid() = author_id or public.is_limena_admin());

-- 5. Tabel Chapters (status: 'draft' | 'published')
create table if not exists public.chapters (
  id text primary key,
  novel_id text not null references public.novels(id) on delete cascade,
  chapter_number integer not null,
  title text not null,
  content text[] not null default '{}',
  status text not null default 'published' check (status in ('draft', 'published')),
  release_date text not null,
  likes_count integer not null default 0,
  author_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists chapters_novel_idx on public.chapters(novel_id, chapter_number);

alter table public.chapters enable row level security;

-- Bab draft HANYA terlihat oleh penulisnya dan Admin
create policy "Bab terbit untuk semua, draf hanya untuk penulis atau Admin"
  on public.chapters for select
  using (
    status = 'published'
    or auth.uid() = author_id
    or public.is_limena_admin()
    or exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id and n.author_id = auth.uid()
    )
  );

create policy "Penulis atau Admin dapat menambah bab"
  on public.chapters for insert
  with check (
    public.is_limena_admin()
    or (
      auth.uid() = author_id
      and exists (
        select 1 from public.novels n
        where n.id = chapters.novel_id and n.author_id = auth.uid()
      )
    )
  );

create policy "Penulis atau Admin dapat memperbarui bab"
  on public.chapters for update
  using (
    public.is_limena_admin()
    or auth.uid() = author_id
    or exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id and n.author_id = auth.uid()
    )
  )
  with check (
    public.is_limena_admin()
    or (
      auth.uid() = author_id
      and exists (
        select 1 from public.novels n
        where n.id = chapters.novel_id and n.author_id = auth.uid()
      )
    )
  );

create policy "Penulis atau Admin dapat menghapus bab"
  on public.chapters for delete
  using (
    public.is_limena_admin()
    or auth.uid() = author_id
    or exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id and n.author_id = auth.uid()
    )
  );

-- 6. Tabel Reading History (sinkron per akun di semua perangkat)
create table if not exists public.reading_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  novel_id text not null references public.novels(id) on delete cascade,
  chapter_id text not null,
  chapter_number integer not null,
  chapter_title text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, novel_id)
);

alter table public.reading_history enable row level security;

create policy "Pengguna mengelola histori bacanya sendiri"
  on public.reading_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Tabel Likes (untuk novel & bab)
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('novel', 'chapter')),
  target_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create index if not exists likes_target_idx on public.likes(target_type, target_id);

alter table public.likes enable row level security;

create policy "Likes dapat dibaca untuk menghitung total suka"
  on public.likes for select
  using (true);

create policy "Pengguna login dapat memberi suka"
  on public.likes for insert
  with check (auth.uid() = user_id);

create policy "Pengguna dapat mencabut suka miliknya"
  on public.likes for delete
  using (auth.uid() = user_id);

-- 8. Tabel Follows (ikuti penulis)
create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references auth.users(id) on delete cascade,
  author_key text not null,
  created_at timestamptz not null default now(),
  unique (follower_id, author_key)
);

create index if not exists follows_author_idx on public.follows(author_key);

alter table public.follows enable row level security;

create policy "Data follow dapat dibaca untuk menghitung pengikut"
  on public.follows for select
  using (true);

create policy "Pengguna login dapat mengikuti penulis"
  on public.follows for insert
  with check (auth.uid() = follower_id);

create policy "Pengguna dapat berhenti mengikuti penulis"
  on public.follows for delete
  using (auth.uid() = follower_id);

-- 9. Tabel Comments (komentar per bab)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  novel_id text not null references public.novels(id) on delete cascade,
  chapter_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_username text not null,
  author_role text not null default 'member' check (author_role in ('member', 'admin')),
  content text not null check (length(trim(content)) >= 2),
  created_at timestamptz not null default now()
);

create index if not exists comments_chapter_idx on public.comments(chapter_id, created_at desc);

alter table public.comments enable row level security;

create policy "Komentar dapat dibaca semua pengguna"
  on public.comments for select
  using (true);

create policy "Pengguna login dapat menulis komentar atas namanya sendiri"
  on public.comments for insert
  with check (
    auth.uid() = user_id
    and author_role = (select p.role from public.profiles p where p.id = auth.uid())
  );

create policy "Penulis komentar atau Admin dapat menghapus komentar"
  on public.comments for delete
  using (auth.uid() = user_id or public.is_limena_admin());

-- 10. Tabel Pengajuan Naskah (opsional untuk arsip pengajuan)
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  title text not null,
  genre text not null,
  purpose text not null,
  synopsis text not null,
  contact text not null,
  created_at timestamptz not null default now()
);

alter table public.submissions enable row level security;

create policy "Pengguna dapat mengirim pengajuan naskah"
  on public.submissions for insert
  with check (true);

create policy "Pengguna membaca pengajuannya sendiri atau Admin membaca semua"
  on public.submissions for select
  using (auth.uid() = user_id or public.is_limena_admin());

-- Hak akses eksplisit untuk role anon & authenticated (RLS tetap membatasi baris)
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.novels, public.chapters, public.likes, public.follows, public.comments to anon, authenticated;
grant insert, update, delete on public.profiles, public.novels, public.chapters, public.reading_history, public.likes, public.follows, public.comments to authenticated;
grant select on public.reading_history to authenticated;
grant insert on public.submissions to anon, authenticated;
grant select on public.submissions to authenticated;
