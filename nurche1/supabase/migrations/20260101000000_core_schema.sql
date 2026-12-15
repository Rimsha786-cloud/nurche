-- Nurche core schema: users, training modules, and assignments

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null check (char_length(full_name) between 2 and 120),
  role text not null check (role in ('admin', 'teacher')),
  subject text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.training_modules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 150),
  description text not null default '',
  content text not null default '',
  category text not null default 'General',
  duration_minutes integer not null default 30 check (duration_minutes between 1 and 1440),
  created_at timestamptz not null default now()
);

create table if not exists public.module_assignments (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.training_modules(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  due_date date,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  completed_at timestamptz,
  completion_note text,
  unique (module_id, teacher_id),
  check (
    status = 'pending'
    or (completed_at is not null and char_length(btrim(completion_note)) > 0)
  )
);

create index if not exists module_assignments_teacher_idx on public.module_assignments(teacher_id);
create index if not exists module_assignments_module_idx on public.module_assignments(module_id);
create index if not exists module_assignments_status_idx on public.module_assignments(status);