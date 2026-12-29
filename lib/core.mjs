import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import pg from 'pg';
export * from './plain.mjs';

let pool;
export const q=async(text,args=[])=>{
 pool??=new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,idleTimeoutMillis:10000,connectionTimeoutMillis:10000,
  ssl:process.env.DATABASE_SSL==='off'?false:{ca:readFileSync(new URL('./supabase-ca.crt',import.meta.url),'utf8')}});
 return(await pool.query(text,args)).rows};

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

export const saveLead=async b=>{
 const[r]=await q(`insert into app.bookings(dedupe,source,name,phone,town,experience,question,id_enc,course_id,preferred,consent_at)
  values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now()) on conflict(dedupe) do update set dedupe=excluded.dedupe returning id,(xmax=0) fresh`,
  [b.dedupe,b.source,b.name.slice(0,120),b.phone,(b.town||'').slice(0,120),(b.experience||'').slice(0,80),(b.question||'').slice(0,1000),b.idNumber?enc('id',b.idNumber):null,b.course||null,(b.preferred||'').slice(0,120)]);
 return{ref:'HG'+(1000+r.id),id:r.id,fresh:r.fresh}};
