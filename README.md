# HeavyGear website

A static website for machinery operator training. Every push to `main` can be deployed by Vercel.

- `build.mjs`: page layout. Fill in the `site` line at the top (WhatsApp number, address, prices, dates) to replace the highlighted placeholders. Set `live` to `true` when search engines may list the site.
- `machines.mjs`: the courses and what each one covers.
- `style.css`, `app.js`: the look and the enquiry form.
- `photos/`: one photo per machine. Credits and licences are in `photos.mjs` and on the Photo credits page. Update the credit when you replace a photo.

Build it with `npm run build` (Node 20 or newer, no packages to install), then open `dist/index.html`.
