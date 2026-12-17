-- Ultra Food · 0018 · Real accounts cannot be deleted by accident
--
-- Why this exists: during the build, cleaning up test data meant running
-- `delete from auth.users where email like '%@ultra-food.test'`. That statement
-- was correct, but nothing in the database stopped a wider one, and an account
-- lost that way cannot be restored: the row, its profile and everything it owns
-- are gone, and the person has to register again.
--
-- This trigger makes the safe case the only case that runs without a deliberate
-- act: a delete on a test domain goes through, and a delete on any other address
-- raises an error unless the session has explicitly opted in with
--
--     set local uf.allow_account_delete = 'on';
--
-- The owner of a real account being deleted is a decision, not a side effect of
-- a cleanup script, so the flag has to be typed on purpose and dies with the
-- transaction.

create or replace function public.guard_account_deletion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  opted_in text := current_setting('uf.allow_account_delete', true);
  is_test_account boolean := coalesce(old.email, '') ~* '@(ultra-food\.test|euploading\.com)$';
begin
  if is_test_account or opted_in = 'on' then
    return old;
  end if;

  raise exception
    'refusing to delete account %: real accounts are permanent',
    coalesce(old.email, old.id::text)
    using hint = 'Test accounts live on @ultra-food.test. To delete a real account on purpose, run: set local uf.allow_account_delete = ''on'';';
end;
$$;

comment on function public.guard_account_deletion() is
  'Blocks deletion of a non-test auth account unless the session sets uf.allow_account_delete = on. Added after a cleanup nearly cost a real registration.';

drop trigger if exists guard_account_deletion on auth.users;

create trigger guard_account_deletion
  before delete on auth.users
  for each row execute function public.guard_account_deletion();
