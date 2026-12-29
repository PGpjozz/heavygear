-- Every booking gets a private link where the customer can follow it.
alter table app.bookings add column if not exists book_token text unique default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
create index if not exists bookings_day on app.bookings(training_date,course_id);
