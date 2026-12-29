-- Private booking data. Lives in its own schema, which Supabase's public API does not expose.
create schema if not exists app;
create table if not exists app.settings(
  id int primary key check(id=1), data jsonb not null default '{}', password_hash text, setup_hash text, session_ver int not null default 1);
insert into app.settings(id) values(1) on conflict do nothing;
create sequence if not exists app.invoice_no start 1001;
create sequence if not exists app.cert_no start 1001;
create table if not exists app.bookings(
  id serial primary key, dedupe text unique, created_at timestamptz not null default now(),
  source text not null, status text not null default 'new' check(status in('new','contacted','confirmed','completed','cancelled')),
  name text not null, phone text not null, town text not null default '', experience text not null default '', question text not null default '',
  id_enc text, course_id text, preferred text not null default '', training_date date, training_time text not null default '',
  total int check(total>=0), completed_on date, notes text not null default '', consent_at timestamptz,
  invoice_no int unique, invoice_token text unique, invoice_date date,
  cert_no int unique, cert_token text unique, cert_date date);
create table if not exists app.payments(
  id serial primary key, booking_id int not null references app.bookings on delete cascade,
  amount int not null check(amount>0), paid_on date not null, method text not null default '', created_at timestamptz not null default now());
create index if not exists payments_booking on app.payments(booking_id);
create table if not exists app.chats(id text primary key, state text not null, updated_at timestamptz not null default now());
create table if not exists app.throttle(key text primary key, n int not null, resets timestamptz not null);
alter table app.settings enable row level security;
alter table app.bookings enable row level security;
alter table app.payments enable row level security;
alter table app.chats enable row level security;
alter table app.throttle enable row level security;
do $$ begin if not exists(select 1 from pg_roles where rolname='heavygear_app') then create role heavygear_app nologin; end if; end $$;
grant usage on schema app to heavygear_app;
grant select,insert,update,delete on all tables in schema app to heavygear_app;
grant usage,select on all sequences in schema app to heavygear_app;
do $$ declare t text; begin foreach t in array array['settings','bookings','payments','chats','throttle'] loop
  if not exists(select 1 from pg_policies where schemaname='app' and tablename=t) then
    execute format('create policy site on app.%I to heavygear_app using(true) with check(true)',t); end if; end loop; end $$;
