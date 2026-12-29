// Phone alerts. The signing key comes from APP_SECRET, so there is nothing extra to set up.
import {createECDH,hkdfSync} from 'node:crypto';
import * as webpush from 'web-push';
import {q} from './core.mjs';

let keys;
const vapid=()=>{if(!keys){const e=createECDH('prime256v1');e.setPrivateKey(Buffer.from(hkdfSync('sha256',process.env.APP_SECRET,'heavygear','vapid',32)));keys={publicKey:e.getPublicKey('base64url'),privateKey:e.getPrivateKey().toString('base64url').padStart(43,'A')}}return keys};
export const publicKey=()=>vapid().publicKey;
export const pushHost=u=>{try{const x=new URL(u);return x.protocol==='https:'&&/^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/.test(x.hostname)}catch{return false}};
// Never throws: a failed alert must not lose a booking. Alerts name no customer, because they show on a locked phone.
export const alert=async(title,body,url='/admin')=>{
 let sent=0;
 try{const all=await q('select endpoint,sub from app.devices');
  await Promise.all(all.map(async d=>{try{await webpush.sendNotification(d.sub,JSON.stringify({title,body,url}),{vapidDetails:{subject:'https://heavygear.vercel.app',...vapid()},timeout:5000,TTL:86400,urgency:'high'});sent++}
   catch(e){if(e.statusCode===404||e.statusCode===410)await q('delete from app.devices where endpoint=$1',[d.endpoint]);else console.error('Alert failed',e.statusCode||e.message)}}))}
 catch(e){console.error('Alerts failed',e.message)}
 return sent};
