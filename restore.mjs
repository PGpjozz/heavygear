// Puts a dashboard backup into an empty database: DATABASE_URL=... node restore.mjs heavygear-backup-2026-12-29.json
// Connect as the database owner and load the files in db/ first. APP_SECRET must be the same as before, or the ID numbers can't be read.
import {readFileSync} from 'node:fs';import {tx} from './lib/core.mjs';
const b=JSON.parse(readFileSync(process.argv[2],'utf8'));
await tx(async run=>{
 if((await run('select 1 from app.bookings limit 1',[])).length)throw Error('This database already has bookings. Restore into an empty one.');
 for(const t of ['bookings','invoices','payments','expenses','events'])for(const r of b[t])await run(`insert into app.${t} select * from jsonb_populate_record(null::app.${t},$1)`,[r]);
 for(const c of b.counters)await run('insert into app.counters values($1,$2) on conflict(name) do update set n=excluded.n',[c.name,c.n]);
 await run('update app.settings set data=$1 where id=1',[b.settings]);
 for(const t of ['bookings','invoices','payments','expenses','events'])await run(`select setval('app.${t}_id_seq',greatest(1,(select coalesce(max(id),0) from app.${t})),(select count(*)>0 from app.${t}))`,[]);
 await run(`select setval('app.cert_no',greatest(1001,(select coalesce(max(cert_no),0) from app.bookings)),(select count(cert_no)>0 from app.bookings))`,[])});
console.log('Restored',b.bookings.length,'bookings');process.exit(0);
