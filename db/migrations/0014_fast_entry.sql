-- What the person agreed to before their voice, or a sentence the app can't read by itself, is sent out. Empty means it is off.
alter table app.assistant add column quick_text text not null default '';
grant update (quick_text) on app.assistant to mahfazty_app;
