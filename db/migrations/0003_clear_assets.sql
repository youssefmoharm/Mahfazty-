-- Lets a person start over. The app still cannot delete single assets, transactions or snapshots:
-- this function is the only way, it takes no id, and it only ever touches the signed-in person's own rows.

create function app.clear_assets(with_liabilities boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := app.person();
begin
  if me is null then raise exception 'nobody is signed in'; end if;
  if with_liabilities then
    delete from app.liabilities where user_id = me;
  else
    -- Debts stay as they are owed. Money they moved through a cleared account now counts as coming from outside.
    update app.transactions set account_id = null where user_id = me and liability_id is not null and account_id is not null;
  end if;
  delete from app.assets where user_id = me;
  -- The daily totals describe assets that are gone, and would show the clearing as a loss.
  delete from app.snapshots where user_id = me;
end $$;
revoke all on function app.clear_assets(boolean) from public;
grant execute on function app.clear_assets(boolean) to mahfazty_app;
