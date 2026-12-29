-- Follow-ups, a history of each booking, and the phones that get alerts.
alter table app.bookings add column if not exists follow_up date, add column if not exists reminded_on date;
create table if not exists app.events(
  id serial primary key, booking_id int not null references app.bookings on delete cascade, at timestamptz not null default now(), what text not null);
create index if not exists events_booking on app.events(booking_id);
create table if not exists app.devices(endpoint text primary key, sub jsonb not null, created_at timestamptz not null default now());
alter table app.events enable row level security;
alter table app.devices enable row level security;
grant select,insert,update,delete on app.events,app.devices to heavygear_app;
grant usage,select on sequence app.events_id_seq to heavygear_app;
do $$ declare t text; begin foreach t in array array['events','devices'] loop
  if not exists(select 1 from pg_policies where schemaname='app' and tablename=t) then
    execute format('create policy site on app.%I to heavygear_app using(true) with check(true)',t); end if; end loop; end $$;
