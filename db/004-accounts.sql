-- Accounts that can't be changed after the fact, certificate renewals, and protection against saving over someone else's change.
alter table app.bookings add column if not exists version int not null default 1,
  add column if not exists kind text not null default 'training' check(kind in('training','renewal')),
  add column if not exists renews int references app.bookings on delete set null,
  add column if not exists cert_expires date, add column if not exists cert_reminded date;
create index if not exists bookings_renews on app.bookings(renews);
create or replace function app.next_version() returns trigger language plpgsql set search_path='' as $$ begin new.version:=old.version+1; return new; end $$;
create or replace trigger bookings_version before update on app.bookings for each row execute function app.next_version();

-- Numbers come from one locked row each, so there are no gaps and no repeats.
create table if not exists app.counters(name text primary key, n int not null);
insert into app.counters select 'invoice',greatest(1000,coalesce(max(invoice_no),0)) from app.bookings on conflict do nothing;
insert into app.counters values('credit',1000),('receipt',1000),('refund',1000),('expense',1000) on conflict do nothing;

create table if not exists app.invoices(
  id serial primary key, kind text not null check(kind in('invoice','credit')), no int not null, booking_id int not null references app.bookings,
  date date not null, amount int not null check(amount>0), vat int not null default 0 check(vat>=0), detail jsonb not null default '{}',
  credits int unique references app.invoices, reason text not null default '',
  token text not null unique default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''), created_at timestamptz not null default now(),
  unique(kind,no), check((kind='credit')=(credits is not null)));
create index if not exists invoices_booking on app.invoices(booking_id);
insert into app.invoices(kind,no,booking_id,date,amount,token,detail)
  select 'invoice',invoice_no,id,invoice_date,total,invoice_token,jsonb_build_object('name',name) from app.bookings where invoice_no is not null and total>0 on conflict do nothing;

-- delta is what a row does to the money received: plus for a payment, minus for a refund, the opposite for a correction.
alter table app.payments add column if not exists kind text not null default 'payment' check(kind in('payment','refund','correction')),
  add column if not exists no int, add column if not exists delta int, add column if not exists reverses int unique references app.payments,
  add column if not exists reason text not null default '', add column if not exists key text unique, add column if not exists detail jsonb not null default '{}',
  add column if not exists token text not null unique default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
do $$ begin if exists(select 1 from app.payments where delta is null) then
  update app.payments p set delta=amount,no=1000+x.r from (select id,row_number() over(order by id) r from app.payments) x where x.id=p.id;
  update app.counters set n=(select max(no) from app.payments) where name='receipt'; end if; end $$;
alter table app.payments alter column delta set not null;
alter table app.payments drop constraint if exists payments_booking_id_fkey;
alter table app.payments add constraint payments_booking_id_fkey foreign key(booking_id) references app.bookings;

create table if not exists app.expenses(
  id serial primary key, kind text not null default 'expense' check(kind in('expense','correction')), no int, date date not null, category text not null, supplier text not null default '',
  description text not null default '', method text not null default '', amount int not null check(amount>0), delta int not null, reverses int unique references app.expenses,
  reason text not null default '', key text unique, created_at timestamptz not null default now());

-- The database itself refuses to change or delete an entry. Mistakes are fixed by adding a correction.
create or replace function app.keep() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'Accounting entries can not be changed or deleted'; end $$;
do $$ declare t text; begin foreach t in array array['invoices','payments','expenses'] loop
  execute format('create or replace trigger keep before update or delete or truncate on app.%I for each statement execute function app.keep()',t); end loop;
 foreach t in array array['invoices','expenses','counters'] loop
  execute format('alter table app.%I enable row level security',t);
  if not exists(select 1 from pg_policies where schemaname='app' and tablename=t) then execute format('create policy site on app.%I to heavygear_app using(true) with check(true)',t); end if; end loop; end $$;
grant select,insert on app.invoices,app.expenses to heavygear_app;
grant select,update on app.counters to heavygear_app;
revoke update,delete,truncate on app.payments,app.invoices,app.expenses from heavygear_app;
grant usage,select on sequence app.invoices_id_seq,app.expenses_id_seq to heavygear_app;
