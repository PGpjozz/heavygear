import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import pg from 'pg';
export * from './plain.mjs';

let pool;
const db=()=>{if(!pool){pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,idleTimeoutMillis:10000,connectionTimeoutMillis:10000,
  ssl:process.env.DATABASE_SSL==='off'?false:{ca:readFileSync(new URL('./supabase-ca.crt',import.meta.url),'utf8')}});pool.on('error',e=>console.error('Database connection lost',e.code||e.message))}return pool};
// Opening a connection is tried twice. Nothing has been sent yet at that point, so trying again is safe.
const conn=async()=>{try{return await db().connect()}catch(e){console.error('Database connection retried',e.code||e.message);return db().connect()}};
export const q=async(text,args=[])=>{const c=await conn();let bad;try{return(await c.query(text,args)).rows}catch(e){bad=!e.severity;throw e}finally{c.release(bad)}};
// Everything inside happens completely or not at all.
export const tx=async f=>{const c=await conn(),run=async(t,a)=>(await c.query(t,a)).rows;let bad;
 try{await c.query('begin');const r=await f(run);await c.query('commit');return r}catch(e){try{await c.query('rollback')}catch{bad=true}throw e}finally{c.release(bad)}};
// People booking the same class wait for each other here, so two can't take the last place.
export const room=(run,course,date)=>run('select pg_advisory_xact_lock(hashtext($1))',[date+course]);

export class Oops extends Error{constructor(status,msg){super(msg);this.status=status}}
export const fail=(s,m)=>{throw new Oops(s,m)};
export const str=(v,max=200)=>String(v??'').trim().slice(0,max);
export const day=v=>{const s=str(v,10);if(!s)return null;if(!/^\d{4}-\d\d-\d\d$/.test(s)||isNaN(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)fail(400,'That date isn’t valid.');return s};
export const cents=v=>{const n=Math.round(Number(String(v).replace(/[R\s,]/gi,''))*100);if(!Number.isFinite(n)||n<0||n>1e8)fail(400,'That amount isn’t valid.');return n};
// A key made once by the form. Sending the same form twice then counts once.
export const once=v=>/^[\w-]{20,60}$/.test(v)?v:null;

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

// With a date, the place is held only if the class still has room.
export const saveLead=b=>tx(async run=>{
 if(b.date){await room(run,b.course,b.date);
  const[n]=await run(`select count(*) filter(where course_id=$1 and training_date=$2 and status<>'cancelled')::int taken,count(*) filter(where dedupe=$3)::int mine from app.bookings`,[b.course,b.date,b.dedupe]);
  if(n.taken>=b.places&&!n.mine)return{full:true}}
 const[r]=await run(`insert into app.bookings(dedupe,source,name,phone,town,experience,question,id_enc,course_id,preferred,training_date,training_time,total,kind,renews,consent_at)
  values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,now()) on conflict(dedupe) do update set dedupe=excluded.dedupe returning id,book_token,(xmax=0) fresh`,
  [b.dedupe,b.source,b.name.slice(0,120),b.phone,(b.town||'').slice(0,120),(b.experience||'').slice(0,80),(b.question||'').slice(0,1000),b.idNumber?enc('id',b.idNumber):null,b.course||null,(b.preferred||'').slice(0,120),b.date||null,b.date?b.time:'',b.total??null,b.kind||'training',b.renews||null]);
 return{ref:'HG'+(1000+r.id),id:r.id,fresh:r.fresh,token:r.book_token}});
