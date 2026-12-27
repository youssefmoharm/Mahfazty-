-- Lets a person remove one asset with its transactions, for good. Only ever touches the signed-in person's own rows.
-- What else they recorded keeps its value: money that moved between this asset and another one now counts as coming from, or going, outside.
create function app.clear_asset(target uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := app.person();
begin
  if me is null then raise exception 'nobody is signed in'; end if;
  perform 1 from app.assets where id = target and user_id = me;
  if not found then return false; end if;
  update app.transactions set type = 'deposit', asset_id = to_asset_id, to_asset_id = null where user_id = me and type = 'transfer' and asset_id = target;
  update app.transactions set type = 'withdraw', to_asset_id = null where user_id = me and type = 'transfer' and to_asset_id = target;
  update app.transactions set account_id = null where user_id = me and account_id = target and asset_id is distinct from target;
  delete from app.assets where id = target and user_id = me;
  return true;
end $$;
revoke all on function app.clear_asset(uuid) from public;
grant execute on function app.clear_asset(uuid) to mahfazty_app;
