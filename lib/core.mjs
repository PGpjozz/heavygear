import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import pg from 'pg';
export * from './plain.mjs';

let pool;
const db=()=>pool??=new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,idleTimeoutMillis:10000,connectionTimeoutMillis:10000,
  ssl:process.env.DATABASE_SSL==='off'?false:{ca:readFileSync(new URL('./supabase-ca.crt',import.meta.url),'utf8')}});
export const q=async(text,args=[])=>(await db().query(text,args)).rows;

const key=use=>{const s=process.env.APP_SECRET;if(!s||s.length<32)throw Error('APP_SECRET is missing');return Buffer.from(crypto.hkdfSync('sha256',s,'heavygear',use,32))};
export const mac=(use,v)=>crypto.createHmac('sha256',key(use)).update(v).digest('base64url');
export const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)};
export const enc=(use,v)=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(use),iv),d=Buffer.concat([c.update(v,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),d]).toString('base64url')};
export const dec=(use,v)=>{const b=Buffer.from(v,'base64url'),d=crypto.createDecipheriv('aes-256-gcm',key(use),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return d.update(b.subarray(28),undefined,'utf8')+d.final('utf8')};
export const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
export const hashPassword=p=>{const s=crypto.randomBytes(16);return s.toString('hex')+':'+crypto.scryptSync(p,s,64).toString('hex')};
export const checkPassword=(p,h)=>{const[s,k]=h.split(':');return same(crypto.scryptSync(p,Buffer.from(s,'hex'),64).toString('hex'),k)};

// Counts one attempt. False once more than max attempts are made inside the window.
export const allow=async(what,who,max,minutes)=>{
 const[r]=await q(`insert into app.throttle(key,n,resets) values($1,1,now()+$2*interval '1 minute')
  on conflict(key) do update set n=case when app.throttle.resets<now() then 1 else app.throttle.n+1 end,
  resets=case when app.throttle.resets<now() then excluded.resets else app.throttle.resets end returning n`,[what+':'+mac('throttle',who),minutes]);
 return r.n<=max};

// With a date, the place is held only if the class still has room. Bookings for one class wait for each other, so two people can't take the last place.
export const saveLead=async b=>{
 const c=await db().connect(),run=async(t,a)=>(await c.query(t,a)).rows;let bad;
 try{await c.query('begin');
 if(b.date){await run('select pg_advisory_xact_lock(hashtext($1))',[b.date+b.course]);
  const[n]=await run(`select count(*) filter(where course_id=$1 and training_date=$2 and status<>'cancelled')::int taken,count(*) filter(where dedupe=$3)::int mine from app.bookings`,[b.course,b.date,b.dedupe]);
  if(n.taken>=b.places&&!n.mine){await c.query('rollback');return{full:true}}}
 const[r]=await run(`insert into app.bookings(dedupe,source,name,phone,town,experience,question,id_enc,course_id,preferred,training_date,training_time,total,consent_at)
  values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now()) on conflict(dedupe) do update set dedupe=excluded.dedupe returning id,book_token,(xmax=0) fresh`,
  [b.dedupe,b.source,b.name.slice(0,120),b.phone,(b.town||'').slice(0,120),(b.experience||'').slice(0,80),(b.question||'').slice(0,1000),b.idNumber?enc('id',b.idNumber):null,b.course||null,(b.preferred||'').slice(0,120),b.date||null,b.date?b.time:'',b.total??null]);
 await c.query('commit');return{ref:'HG'+(1000+r.id),id:r.id,fresh:r.fresh,token:r.book_token}}
 catch(e){bad=e;await c.query('rollback').catch(()=>{});throw e}finally{c.release(bad)}};
