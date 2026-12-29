// Helpers with no server parts, so GearBot can also run in a browser preview.
import {courses,prices} from '../machines.mjs';

export const token=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g,'-').replace(/\//g,'_');
export const phoneOf=v=>{let d=String(v).replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(d.length===10&&d[0]==='0')d='27'+d.slice(1);return/^27[1-8]\d{8}$/.test(d)||(!d.startsWith('27')&&d.length>=11&&d.length<=15&&d[0]!=='0')?d:null};
export const idOf=v=>{const s=String(v).replace(/[\s-]/g,'').toUpperCase();
 if(/^\d{13}$/.test(s)){const m=+s.slice(2,4),d=+s.slice(4,6);let t=0;[...s].reverse().forEach((c,i)=>{let n=+c;if(i%2){n*=2;if(n>9)n-=9}t+=n});return m>=1&&m<=12&&d>=1&&d<=31&&t%10===0?s:null}
 return/^(?=.*\d)[A-Z0-9]{6,12}$/.test(s)&&/[A-Z]/.test(s)?s:null};
export const addDays=(s,n)=>{const d=new Date(s+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
// The same day some months later, or the last day of that month when it is shorter.
export const addMonths=(s,n)=>{const[y,m,d]=s.split('-').map(Number),e=new Date(Date.UTC(y,m-1+n+1,0));return new Date(Date.UTC(e.getUTCFullYear(),e.getUTCMonth(),Math.min(d,e.getUTCDate()))).toISOString().slice(0,10)};
export const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Johannesburg'});
export const course=id=>courses.find(c=>c.id===id);
// Lifting machines and cranes have a national operator code. By law their training needs an accredited provider.
export const regulated=id=>!!course(id)?.code;
export const rand=n=>'R'+String(n).replace(/(\d)(?=(\d{3})+$)/g,'$1,');
// What the owner has set in the dashboard wins over the estimates in machines.mjs. site is {prices,whatsapp}.
export const localPhone=n=>n.startsWith('27')?'0'+n.slice(2).replace(/(..)(...)(....)/,'$1 $2 $3'):'+'+n;
export const PHONE='27786101360';
export const priceText=(id,site)=>{const p=site?.prices?.[id]||prices[id];return!p?'on request':p[0]===p[1]?(site?.prices?.[id]?'':'about ')+rand(p[0]):`${rand(p[0])} to ${rand(p[1])}`};


// ---- Training days ----
const weekday=s=>new Date(s+'T12:00Z').getUTCDay();
export const dateText=(s,year)=>new Date(s+'T12:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short',...year&&{year:'numeric'}}).replace(',','').replace('Sept','Sep');
const easter=y=>{const a=y%19,b=y/100|0,c=y%100,d=b>>2,e=b%4,g=(8*b+13)/25|0,h=(19*a+b-d-g+15)%30,i=c>>2,k=c%4,l=(32+2*e+2*i-h-k)%7,m=(a+11*h+22*l)/451|0,n=h+l-7*m+114;return`${y}-${String(n/31|0).padStart(2,'0')}-${String(n%31+1).padStart(2,'0')}`};
// South African public holidays. When one falls on a Sunday, the Monday after it is a holiday too.
export const holiday=s=>{const y=+s.slice(0,4),fixed=['01-01','03-21','04-27','05-01','06-16','08-09','09-24','12-16','12-25','12-26'],on=d=>fixed.includes(d.slice(5)),e=easter(y);
 return on(s)||(weekday(s)===1&&on(addDays(s,-1)))||s===addDays(e,-2)||s===addDays(e,1)};
// The dates the owner's settings allow, before counting who is already booked.
export const trainingDays=(s,from=today())=>Array.from({length:60},(_,i)=>addDays(from,s.notice+i)).filter(d=>s.days.includes(weekday(d))&&(s.holidays||!holiday(d))&&!s.off.some(([a,b])=>d>=a&&d<=b));
