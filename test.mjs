// Needs an empty Postgres with db/schema.sql and db/002-dashboard.sql loaded: DATABASE_URL=... DATABASE_SSL=off npm test
import test from 'node:test';import assert from 'node:assert/strict';import {createHmac} from 'node:crypto';
process.env.APP_SECRET??='test-secret-test-secret-test-secret-1234';
const app=(await import('./api/index.mjs')).default;const {q,sha,idOf,phoneOf}=await import('./lib/core.mjs');
let cookie='';
const call=async(path,b,h={})=>{const r=await app.fetch(new Request('http://x.test/api/index?r='+path,{method:'POST',headers:{'content-type':'application/json',cookie,...h},body:JSON.stringify(b)}));return{status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],...await r.json()}};
const talk=async lines=>{let d=await call('chat',{});for(const text of lines)d=await call('chat',{state:d.state,text});return d};
const ID='8001015009087';
test('numbers',()=>{assert.equal(idOf(ID),ID);assert.equal(idOf('8001015009088'),null);assert.equal(idOf('A1234567'),'A1234567');assert.equal(phoneOf('082 123 4567'),'27821234567');assert.equal(phoneOf('12345'),null)});
test('GearBot keeps a waiting list for lifting machines',async()=>{
 const d=await talk(['forklift','yes','Wait Test','0821234567','Giyani']);assert.ok(!/ID:|provider/.test(d.replies[0]));
 assert.match((await call('chat',{state:d.state,text:'yes'})).replies[0],/waiting list/);assert.ok(!(await call('chat',{})).options.includes('Forklift training'))});
test('GearBot books a course',async()=>{
 const d=await talk(['I want TLB training','yes','Thandi Test','082 123 4567','Polokwane','123','8001015009087','Weekdays']);
 assert.match(d.replies[0],/ending in 9087/);assert.ok(!d.replies[0].includes(ID));
 const s=await call('chat',{state:d.state,text:'Send my booking request'});assert.match(s.ref,/^HG/);
 const twice=await call('chat',{state:d.state,text:'yes'});assert.equal(twice.ref,s.ref);
 const[r]=await q(`select * from app.bookings where name='Thandi Test'`);assert.equal(r.course_id,'tlb');assert.ok(!r.id_enc.includes(ID));
 assert.match((await talk(['See all machines','20'])).replies[0],/^Tractor training/);
 assert.match((await call('chat',{state:'junk',text:'hi'})).replies[0],/Welcome/)});
test('website form',async()=>{const f={name:'Sipho Test',phone:'0731234567',course:'excavator',town:'Tzaneen'};
 assert.equal((await call('enquiry',f)).status,400);assert.match((await call('enquiry',{...f,agree:true})).ref,/^HG/)});
test('sign-in is needed',async()=>{for(const p of ['data','save','idnumber','remove','constructor'])assert.equal((await call('admin/'+p,{id:1})).status,401);
 assert.equal((await call('login',{password:'x'},{origin:'http://evil.test'})).status,403);
 cookie='hg=9999999999999.1.bad';assert.equal((await call('admin/data',{})).status,401);cookie='';
 await q('update app.settings set setup_hash=$1',[sha('a'.repeat(32))]);
 assert.equal((await call('setup',{token:'b'.repeat(32),password:'long-password'})).status,403);
 const s=await call('setup',{token:'a'.repeat(32),password:'long-password'});assert.equal(s.status,200);
 assert.equal((await call('setup',{token:'a'.repeat(32),password:'other-password'})).status,403);
 assert.equal((await call('login',{password:'wrong'})).status,401);cookie=(await call('login',{password:'long-password'})).cookie;
 assert.equal((await call('admin/data',{})).status,200)});
test('money, invoice and certificate',async()=>{
 const D=await call('admin/data',{}),b=D.bookings.find(x=>x.name==='Thandi Test'),e=D.bookings.find(x=>x.name==='Sipho Test');
 assert.equal((await call('admin/idnumber',{id:b.id})).id_number,ID);
 const v={...b,course_id:'forklift',total:'4 000',training_date:D.today,status:'confirmed'};
 assert.match((await call('admin/save',v)).error,/accreditation/);
 const S={business:'HeavyGear Training',deposit:50,whatsapp:'0821112222','lo-tlb':'4500',instructor:'I. Test',accreditation:'123'};
 await call('admin/settings',{...S,issuer:'TETA',covers:['crane','reach-truck']});assert.match((await call('admin/save',v)).error,/accreditation/);
 await call('admin/settings',{...S,issuer:'TETA',covers:['forklift']});assert.equal((await call('admin/save',v)).status,200);
 assert.equal((await call('admin/pay',{id:b.id,amount:'5000'})).status,400);assert.equal((await call('admin/pay',{id:b.id,amount:'R 2,000.00'})).status,200);
 await call('admin/invoice',{id:b.id});let x=(await call('admin/data',{})).bookings.find(y=>y.id===b.id);
 const inv=await call('document',{t:x.invoice_token});assert.deepEqual([inv.no,inv.total,inv.paid,inv.deposit],[1001,400000,200000,200000]);assert.ok(!JSON.stringify(inv).includes(ID));
 assert.equal((await call('admin/certificate',{id:b.id})).status,400);
 await call('admin/save',{...v,status:'completed',completed_on:D.today});
 await call('admin/settings',S);assert.match((await call('admin/certificate',{id:b.id})).error,/accreditation/);
 await call('admin/settings',{...S,issuer:'TETA',covers:['forklift']});assert.equal((await call('admin/certificate',{id:b.id})).status,200);
 await call('admin/save',{...e,total:'5000',status:'completed',completed_on:D.today});assert.equal((await call('admin/certificate',{id:e.id})).status,200);
 const all=(await call('admin/data',{})).bookings;const cert=async id=>call('document',{t:all.find(y=>y.id===id).cert_token});
 assert.match((await cert(b.id)).accreditation,/TETA.*123/);assert.equal((await cert(e.id)).accreditation,'');
 assert.equal((await call('admin/save',{...all.find(y=>y.id===e.id),total:'5000',status:'new'})).status,400);
 assert.equal((await call('document',{t:'z'.repeat(32)})).status,404)});
test('dashboard prices reach the site and GearBot',async()=>{
 const s=await(await app.fetch(new Request('http://x.test/api/index?r=site'))).json();assert.deepEqual(s,{whatsapp:'27821112222',prices:{tlb:[4500,4500]},trains:['forklift'],allLifting:false});
 assert.match((await talk(['forklift'])).replies[0],/estimated price/);assert.match((await talk(['reach truck'])).replies[0],/opens soon/);
 assert.match((await talk(['tlb'])).replies[0],/The price is R4,500/);assert.match((await talk(['person'])).replies[0],/082 111 2222/);
 assert.equal((await call('admin/settings',{deposit:50,whatsapp:'0821112222','lo-tlb':'9','hi-tlb':'5'})).status,400)});
test('WhatsApp stays off, then answers signed messages only',async()=>{
 assert.equal((await call('whatsapp',{})).status,404);
 Object.assign(process.env,{WA_TOKEN:'t',WA_PHONE_ID:'1',WA_VERIFY:'v',WA_APP_SECRET:'s'});assert.equal((await call('whatsapp',{})).status,403);
 const sent=[],real=globalThis.fetch;globalThis.fetch=async(u,o)=>{sent.push(JSON.parse(o.body));return{ok:true}};
 const msg=(id,body)=>{const p={entry:[{changes:[{value:{messages:[{from:'27821112222',id,text:{body}}]}}]}]};return call('whatsapp',p,{'x-hub-signature-256':'sha256='+createHmac('sha256','s').update(JSON.stringify(p)).digest('hex')})};
 for(const[i,t]of ['hi','excavator','yes','Wa Test','Giyani','later','1','1'].entries())await msg('m'+i,t);await msg('m7','1');
 globalThis.fetch=real;assert.equal(sent.length,8);assert.match(sent[7].text.body,/reference is HG/);
 const r=await q(`select * from app.bookings where source='whatsapp'`);assert.equal(r.length,1);assert.equal(r[0].course_id,'excavator')});
test('to-do actions, history, alerts and the morning run',async()=>{
 const D=await call('admin/data',{}),{id}=await call('admin/save',{name:'Todo Test',phone:'0829998888',course_id:'grader',status:'new',total:'5000'});
 const get=async()=>(await call('admin/data',{})).bookings.find(b=>b.id===id);
 await call('admin/touch',{id,action:'contacted'});let b=await get();assert.equal(b.status,'contacted');assert.ok(b.follow_up>D.today);
 assert.equal((await call('admin/touch',{id,action:'completed'})).status,400);assert.equal((await call('admin/touch',{id,action:'junk'})).status,400);
 await call('admin/save',{...b,total:'5000',status:'confirmed',training_date:D.today});await call('admin/touch',{id,action:'completed'});b=await get();assert.equal(b.completed_on,D.today);
 const w=(await call('admin/history',{id})).events.map(e=>e.what);assert.equal(w[0],'Training completed');assert.ok(w.includes('Contacted changed to Confirmed'));assert.equal(w.at(-1),'Added by you');
 const wait=(await call('admin/data',{})).bookings.find(b=>b.name==='Wait Test');assert.equal(wait.preferred,'Waiting list');
 const keys={p256dh:'a',auth:'b'};for(const endpoint of ['https://evil.test/x','http://fcm.googleapis.com/x','https://fcm.googleapis.com.evil.test/x'])assert.equal((await call('admin/device',{sub:{endpoint,keys}})).status,400);
 assert.equal((await call('admin/device',{sub:{endpoint:'https://fcm.googleapis.com/fcm/send/x',keys}})).status,200);assert.equal((await call('admin/device',{off:'https://fcm.googleapis.com/fcm/send/x'})).status,200);assert.equal((await q('select * from app.devices')).length,0);
 assert.equal(Buffer.from(D.pushKey,'base64url').length,65);
 const tidy=h=>app.fetch(new Request('http://x.test/api/index?r=tidy',{headers:h}));assert.equal((await tidy({})).status,401);process.env.CRON_SECRET='c';assert.equal((await tidy({authorization:'Bearer c'})).status,200)});
test('sign-in tries are limited',async()=>{let s;for(let i=0;i<12;i++)s=await call('login',{password:'no'});assert.equal(s.status,429)});
