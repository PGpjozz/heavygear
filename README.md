# HeavyGear website

The HeavyGear Training website, with the GearBot booking chat, invoices, certificates and an admin dashboard. Every push to `main` goes live on Vercel.

- `build.mjs`: page layout and text. The `site` line at the top holds the WhatsApp number. Set `live` to `true` when search engines may list the site.
- `machines.mjs`: the courses, what each one covers, and price estimates. Prices and the WhatsApp number set in the dashboard replace the built-in ones when a page opens (`app.js`).
- `style.css`, `app.js`: the look and the enquiry form.
- `photos/`: one photo per machine. Credits and licences are in `photos.mjs` and on the Photo credits page. Update the credit when you replace a photo.

- `gearbot.js`: the chat window. `lib/bot.mjs` holds its script, which also serves WhatsApp once the four `WA_` settings exist.
- `book.js`: the booking page and the customer's own booking page. Open dates come from the training days, class size and closed dates in Settings (`trainingDays` in `lib/plain.mjs`), minus bookings already made.
- `lib/money.mjs`, `db/004-accounts.sql`: invoices, receipts, refunds and expenses. Entries can't be changed or deleted, not even by the server: a mistake gets a correction entry. Numbers have no gaps.
- `lib/answers.mjs`: how GearBot understands questions. It uses fixed rules, no AI.
- `restore.mjs`: puts a backup file from the dashboard into an empty database that has the `db/` files loaded.
- `admin/`: the dashboard, and the invoice and certificate page.
- `api/index.mjs`, `lib/core.mjs`: the server. `db/`: the database, in the order the files run. `lib/alerts.mjs` and `admin/sw.js`: phone alerts. Vercel runs `/api/tidy` every morning, which needs `CRON_SECRET`.

Build it with `npm install && npm run build` (Node 22 or newer), then `npm run dev`. The server needs `DATABASE_URL` and `APP_SECRET` (32 or more random characters, used to encrypt ID numbers, so never lose or change it).

The database is on Supabase (Frankfurt), reached through its transaction pooler.

To set up a new copy: run the files in `db/`, give `heavygear_app` a login password, add both settings on Vercel, and store the hash of a one-time setup token in `app.settings.setup_hash`. The owner opens `/admin#setup=TOKEN` to choose a password.

Machines with an operator code show "Opening soon" with a waiting list. Bookings, payments, invoices and certificates for them open when Settings holds the accreditation number, its issuer and the machines it covers.
