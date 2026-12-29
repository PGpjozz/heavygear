// Helpers with no server parts, so GearBot can also run in a browser preview.
import {courses,prices} from '../machines.mjs';

export const token=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g,'-').replace(/\//g,'_');
export const phoneOf=v=>{let d=String(v).replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(d.length===10&&d[0]==='0')d='27'+d.slice(1);return/^27[1-8]\d{8}$/.test(d)||(!d.startsWith('27')&&d.length>=11&&d.length<=15&&d[0]!=='0')?d:null};
export const idOf=v=>{const s=String(v).replace(/[\s-]/g,'').toUpperCase();
 if(/^\d{13}$/.test(s)){const m=+s.slice(2,4),d=+s.slice(4,6);let t=0;[...s].reverse().forEach((c,i)=>{let n=+c;if(i%2){n*=2;if(n>9)n-=9}t+=n});return m>=1&&m<=12&&d>=1&&d<=31&&t%10===0?s:null}
 return/^(?=.*\d)[A-Z0-9]{6,12}$/.test(s)&&/[A-Z]/.test(s)?s:null};
export const addDays=(s,n)=>{const d=new Date(s+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
export const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Johannesburg'});
export const course=id=>courses.find(c=>c.id===id);
// Lifting machines and cranes have a national operator code. By law their training needs an accredited provider.
export const regulated=id=>!!course(id)?.code;
export const rand=n=>'R'+String(n).replace(/(\d)(?=(\d{3})+$)/g,'$1,');
// What the owner has set in the dashboard wins over the estimates in machines.mjs. site is {prices,whatsapp}.
export const localPhone=n=>n.startsWith('27')?'0'+n.slice(2).replace(/(..)(...)(....)/,'$1 $2 $3'):'+'+n;
export const PHONE='27786101360';
export const priceText=(id,site)=>{const p=site?.prices?.[id]||prices[id];return!p?'on request':p[0]===p[1]?(site?.prices?.[id]?'':'about ')+rand(p[0]):`${rand(p[0])} to ${rand(p[1])}`};

