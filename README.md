# HeavyGear website

The website for HeavyGear machine operator training. Enquiries for lifting machines (forklifts, cranes and similar) go to a separate training provider. Every push to `main` can be deployed by Vercel.

- `build.mjs`: page layout and text. The `site` line at the top holds the WhatsApp number. Set `live` to `true` when search engines may list the site.
- `machines.mjs`: the courses, what each one covers, and the estimated prices (the `prices` list at the bottom).
- `style.css`, `app.js`: the look and the enquiry form.
- `photos/`: one photo per machine. Credits and licences are in `photos.mjs` and on the Photo credits page. Update the credit when you replace a photo.

Build it with `npm run build` (Node 20 or newer, no packages to install), then open `dist/index.html`.
