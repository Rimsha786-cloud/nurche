-- Security: admin check, update guard, column permissions, and row-level policies

-- 1. Helper: is the current user an active admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.active
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 2. Guard: teachers may only change status, completed_at, and completion_note
create or replace function public.guard_assignment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if new.module_id <> old.module_id
     or new.teacher_id <> old.teacher_id
     or new.due_date is distinct from old.due_date
     or new.assigned_at <> old.assigned_at then
    raise exception 'Teachers can only update their completion status and note.';
  end if;

  if old.status = 'completed' then
    raise exception 'This module is already completed.';
  end if;

  if new.status = 'completed' then
    new.completed_at := now();
  else
    new.completed_at := null;
    new.completion_note := null;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_assignment_update on public.module_assignments;
create trigger guard_assignment_update
before update on public.module_assignments
for each row execute function public.guard_assignment_update();

-- 3. Column-level permissions
revoke all on public.profiles, public.training_modules, public.module_assignments from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

grant select, insert, update, delete on public.training_modules to authenticated;

grant select, insert, delete on public.module_assignments to authenticated;
grant update (status, completed_at, completion_note, due_date) on public.module_assignments to authenticated;

-- 4. Turn on row-level security
alter table public.profiles enable row level security;
alter table public.training_modules enable row level security;
alter table public.module_assignments enable row level security;

-- 5. Policies: profiles
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid() and active)
  with check (id = auth.uid() and active);

-- 6. Policies: training modules
drop policy if exists modules_select_authenticated on public.training_modules;
create policy modules_select_authenticated on public.training_modules
  for select to authenticated
  using (true);

drop policy if exists modules_insert_admin on public.training_modules;
create policy modules_insert_admin on public.training_modules
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists modules_update_admin on public.training_modules;
create policy modules_update_admin on public.training_modules
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists modules_delete_admin on public.training_modules;
create policy modules_delete_admin on public.training_modules
  for delete to authenticated
  using (public.is_admin());

-- 7. Policies: assignments
drop policy if exists assignments_select_own_or_admin on public.module_assignments;
create policy assignments_select_own_or_admin on public.module_assignments
  for select to authenticated
  using (teacher_id = auth.uid() or public.is_admin());

drop policy if exists assignments_insert_admin on public.module_assignments;
create policy assignments_insert_admin on public.module_assignments
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists assignments_update_own_or_admin on public.module_assignments;
create policy assignments_update_own_or_admin on public.module_assignments
  for update to authenticated
  using (
    (teacher_id = auth.uid() and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.active
    ))
    or public.is_admin()
  )
  with check (
    (teacher_id = auth.uid() and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.active
    ))
    or public.is_admin()
  );

drop policy if exists assignments_delete_admin on public.module_assignments;
create policy assignments_delete_admin on public.module_assignments
  for delete to authenticated
  using (public.is_admin());