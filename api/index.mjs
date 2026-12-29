import {q,mac,same,enc,dec,token,sha,hashPassword,checkPassword,allow,phoneOf,idOf,today,course,regulated,saveLead,localPhone,PHONE,addDays,dateText,trainingDays,priceText} from '../lib/core.mjs';
import {alert,publicKey,pushHost} from '../lib/alerts.mjs';
import {begin,step,saved} from '../lib/bot.mjs';
import {courses,prices} from '../machines.mjs';

class Oops extends Error{constructor(status,msg){super(msg);this.status=status}}
const fail=(s,m)=>{throw new Oops(s,m)};
const json=(v,status=200,h={})=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json','cache-control':'no-store',...h}});
const ip=r=>(r.headers.get('x-real-ip')||r.headers.get('x-forwarded-for')||'local').split(',')[0];
const str=(v,max=200)=>String(v??'').trim().slice(0,max);
const day=v=>{const s=str(v,10);if(!s)return null;if(!/^\d{4}-\d\d-\d\d$/.test(s)||isNaN(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)fail(400,'That date isn’t valid.');return s};
const cents=v=>{const n=Math.round(Number(String(v).replace(/[R\s,]/gi,''))*100);if(!Number.isFinite(n)||n<0||n>1e8)fail(400,'That amount isn’t valid.');return n};
const settings=async()=>(await q('select * from app.settings where id=1'))[0];
const DAYS=7;
const cookie=(v,age)=>({'set-cookie':`hg=${v}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`});
const session=ver=>{const v=`${Date.now()+DAYS*864e5}.${ver}`;return cookie(`${v}.${mac('session',v)}`,DAYS*86400)};
const signedIn=async r=>{const m=/(?:^|;\s*)hg=(\d+)\.(\d+)\.([\w-]+)/.exec(r.headers.get('cookie')||'');if(!m||!same(mac('session',`${m[1]}.${m[2]}`),m[3])||+m[1]<Date.now())return false;return(await settings()).session_ver===+m[2]};

const fromNames={gearbot:'GearBot',form:'the website form',online:'the booking page',whatsapp:'WhatsApp'};
// Saves a new lead, notes it, and alerts the owner's phone.
const lead=async b=>{const s=publicSettings((await settings()).data),wait=regulated(b.course)&&!covered(s,b.course),p=s.prices[b.course];if(wait)b={...b,date:null,preferred:'Waiting list'};
 const r=await saveLead({...b,time:s.start,places:s.class_size,total:!wait&&p&&p[0]===p[1]?p[0]*100:null});if(r.full)return r;
 if(r.fresh){await note(r.id,`Came in from ${fromNames[b.source]}${b.date?`, for ${dateText(b.date,true)}`:''}`);await alert(wait?'New on the waiting list':b.date?`New booking for ${dateText(b.date)}`:'New booking request',`${course(b.course)?.n||'No machine chosen'}${b.town?', '+str(b.town,60):''}`,`/admin#b${r.id}`)}return r};
const note=(id,what)=>q('insert into app.events(booking_id,what) values($1,$2)',[id,what.slice(0,300)]);
const R=c=>'R'+(c/100).toLocaleString('en-US');
const statusNames={new:'New lead',contacted:'Contacted',confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled'};

const list=`select b.id,b.created_at,b.source,b.status,b.name,b.phone,b.town,b.experience,b.question,b.id_enc is not null has_id,b.course_id,b.preferred,
 b.training_date::text,b.training_time,b.total,b.completed_on::text,b.notes,b.consent_at,b.invoice_no,b.invoice_token,b.cert_no,b.cert_token,b.follow_up::text,b.reminded_on::text,b.book_token,
 coalesce((select sum(amount) from app.payments p where p.booking_id=b.id),0)::int paid from app.bookings b`;
const one=async id=>(await q(list+' where b.id=$1',[+id||0]))[0]||fail(404,'That booking no longer exists.');
const publicSettings=d=>({business:d.business||'HeavyGear Training',address:d.address||'',email:d.email||'',reg:d.reg||'',bank:d.bank||'',deposit:d.deposit??50,instructor:d.instructor||'',accreditation:d.accreditation||'',issuer:d.issuer||'',covers:d.covers||[],class_size:d.class_size??10,days:d.days||[1,2,3,4,5],days_set:!!d.days,start:d.start||'08:00',notice:d.notice??2,off:d.off||[],holidays:!!d.holidays,whatsapp:d.whatsapp||PHONE,prices:d.prices||{}});
const site=async()=>{const s=publicSettings((await settings()).data);const trains=courses.filter(c=>c.code&&covered(s,c.id)).map(c=>c.id);return{whatsapp:s.whatsapp,prices:s.prices,trains,allLifting:trains.length===courses.filter(c=>c.code).length}};

// Dates with places left, for each course: open(id) gives [{date,left}]. Every booking that isn't cancelled holds a place.
const diary=async()=>{const s=publicSettings((await settings()).data),days=trainingDays(s),taken={};
 if(days.length)for(const r of await q(`select course_id||training_date::text k,count(*)::int n from app.bookings where status<>'cancelled' and course_id is not null and training_date between $1 and $2 group by 1`,[days[0],days.at(-1)]))taken[r.k]=r.n;
 return id=>regulated(id)&&!covered(s,id)?[]:days.map(date=>({date,left:s.class_size-(taken[id+date]||0)})).filter(x=>x.left>0)};
const botSite=async()=>{const[a,open]=await Promise.all([site(),diary()]);return{...a,open:id=>open(id).map(x=>x.date)}};
const home='https://heavygear.vercel.app';
// Saves what the customer told GearBot. If the date filled up meanwhile, it stays a request without a date.
const botLead=async(s,source)=>{let r=await lead({...s,source});if(r.full){s={...s,date:null};r=await lead({...s,source,preferred:'Asked for a full date'})}return{s,ref:r.ref,link:`/booking.html#${r.token}`}};

// True when the accreditation in Settings is complete and names this machine.
const covered=(s,id)=>!!(s.accreditation&&s.issuer&&s.covers.includes(id));

const closed=async id=>{if(regulated(id)&&!covered(publicSettings((await settings()).data),id))fail(400,`${course(id).n} training opens once your accreditation covers it. Fill in the accreditation part of Settings first. Until then, keep this person on the waiting list.`)};

const admin={
 async data(){const[bookings,payments,s]=await Promise.all([q(list+' order by b.id desc'),q('select id,booking_id,amount,paid_on::text,method from app.payments order by paid_on desc,id desc'),settings()]);
  return{bookings,payments,settings:publicSettings(s.data),today:today(),pushKey:publicKey(),courses:courses.map(c=>({id:c.id,n:c.n,regulated:regulated(c.id),guess:prices[c.id]?.slice(0,2)}))}},
 async save(b){
  const name=str(b.name,120)||fail(400,'Add the customer’s name.'),phone=phoneOf(b.phone)||fail(400,'Check the phone number.');
  if(b.course_id&&!course(b.course_id))fail(400,'Choose a machine from the list.');
  const status=['new','contacted','confirmed','completed','cancelled'].includes(b.status)?b.status:fail(400,'Choose a status.');
  const total=str(b.total)?cents(b.total):null,done=day(b.completed_on),date=day(b.training_date);
  if(status==='confirmed'&&!date)fail(400,'Add the training date before you confirm the booking.');
  if(status==='completed'&&!done)fail(400,'Add the date the training was completed.');
  if(['confirmed','completed'].includes(status)&&b.course_id)await closed(b.course_id);
  if(done&&done>today())fail(400,'The completion date can’t be in the future.');
  const v=[name,phone,str(b.town,120),b.course_id||null,date,str(b.training_time,20),total,status,done,str(b.notes,2000),day(b.follow_up)];
  let id=+b.id;
  if(id){const old=await one(id);if(old.cert_no&&(status!=='completed'||old.course_id!==v[3]))fail(400,'This booking has a certificate, so its course and status can’t change.');
   await q('update app.bookings set name=$1,phone=$2,town=$3,course_id=$4,training_date=$5,training_time=$6,total=$7,status=$8,completed_on=$9,notes=$10,follow_up=$11 where id=$12',[...v,id]);
   if(old.status!==status)await note(id,`${statusNames[old.status]} changed to ${statusNames[status]}`);
   if(old.training_date!==date)await note(id,date?`Training date set to ${date}`:'Training date removed');
   if(old.total!==total)await note(id,total==null?'Price removed':`Price set to ${R(total)}`)}
  else id=(await q(`insert into app.bookings(name,phone,town,course_id,training_date,training_time,total,status,completed_on,notes,follow_up,source) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'manual') returning id`,v))[0].id,await note(id,'Added by you');
  if(str(b.id_number)){const n=idOf(b.id_number)||fail(400,'The other details are saved, but that ID or passport number doesn’t look right.');await q('update app.bookings set id_enc=$1 where id=$2',[enc('id',n),id])}
  return{id}},
 async pay(b){const x=await one(b.id),a=cents(b.amount);await closed(x.course_id);if(!a)fail(400,'Enter the amount paid.');if(x.total==null)fail(400,'Save the course price first.');if(a>x.total-x.paid)fail(400,'That is more than the balance due.');
  await q('insert into app.payments(booking_id,amount,paid_on,method) values($1,$2,$3,$4)',[x.id,a,day(b.paid_on)||today(),str(b.method,40)]);await note(x.id,`Payment of ${R(a)} recorded`);return{}},
 async unpay(b){const[p]=await q('delete from app.payments where id=$1 returning booking_id,amount',[+b.payment||0]);if(p)await note(p.booking_id,`Payment of ${R(p.amount)} removed`);return{}},
 async invoice(b){const x=await one(b.id);if(!x.course_id||!x.total)fail(400,'Save the course and price first.');await closed(x.course_id);
  if(!x.invoice_no){await note(x.id,'Invoice created');await q(`update app.bookings set invoice_no=nextval('app.invoice_no'),invoice_token=$1,invoice_date=$2 where id=$3 and invoice_no is null`,[token(),today(),x.id])}return{}},
 async certificate(b){const x=await one(b.id),s=publicSettings((await settings()).data);
  if(x.status!=='completed'||!x.course_id)fail(400,'Mark the training as completed first.');
  if(!s.instructor)fail(400,'Add the instructor’s name in Settings first.');
  await closed(x.course_id);
  if(!x.cert_no){await note(x.id,'Certificate created');await q(`update app.bookings set cert_no=nextval('app.cert_no'),cert_token=$1,cert_date=$2 where id=$3 and cert_no is null`,[token(),today(),x.id])}return{}},
 // One-tap actions from the to-do list and the calendar.
 async touch(b){const x=await one(b.id),t=today();
  if(b.action==='contacted'){await q(`update app.bookings set status=case when status='new' then 'contacted' else status end,follow_up=$1 where id=$2`,[addDays(t,2),x.id]);await note(x.id,'You contacted them')}
  else if(b.action==='later'){await q('update app.bookings set follow_up=$1 where id=$2',[addDays(t,3),x.id]);await note(x.id,'Follow-up moved by 3 days')}
  else if(b.action==='reminded'){await q('update app.bookings set reminded_on=$1 where id=$2',[t,x.id]);await note(x.id,'You sent a reminder')}
  else if(b.action==='cancelled'){if(x.cert_no)fail(400,'This booking has a certificate, so it can’t be cancelled.');await q(`update app.bookings set status='cancelled',follow_up=null where id=$1`,[x.id]);await note(x.id,'Cancelled')}
  else if(b.action==='confirmed'){if(!['new','contacted'].includes(x.status)||!x.training_date||!x.course_id)fail(400,'Save the machine and training date first.');if(x.training_date<t)fail(400,'That training date has passed. Choose a new date first.');await closed(x.course_id);
   await q(`update app.bookings set status='confirmed',follow_up=null,reminded_on=$2 where id=$1`,[x.id,t]);await note(x.id,`Confirmed for ${dateText(x.training_date,true)}`);if(x.total)await admin.invoice(b)}
  else if(b.action==='completed'){if(x.status!=='confirmed'||!x.training_date||x.training_date>t)fail(400,'Only a confirmed booking whose training date has come can be completed.');await closed(x.course_id);
   await q(`update app.bookings set status='completed',completed_on=training_date where id=$1`,[x.id]);await note(x.id,'Training completed')}
  else fail(400,'Not valid');return{}},
 async history(b){return{events:await q('select at,what from app.events where booking_id=$1 order by id desc limit 100',[+b.id||0])}},
 async device(b){const s=b.sub;if(b.off){await q('delete from app.devices where endpoint=$1',[str(b.off,1000)]);return{}}
  if(!pushHost(s?.endpoint)||s.endpoint.length>1000||!s.keys?.p256dh||!s.keys?.auth)fail(400,'This browser can’t get alerts.');
  await q('insert into app.devices(endpoint,sub) values($1,$2) on conflict(endpoint) do update set sub=excluded.sub',[s.endpoint,{endpoint:s.endpoint,keys:{p256dh:str(s.keys.p256dh),auth:str(s.keys.auth)}}]);return{}},
 async test(){const sent=await alert('Alerts are on','You will hear about new bookings here.');return sent?{sent}:fail(400,'The alert could not be sent. Turn alerts off and on again.')},
 async idnumber(b){const[x]=await q('select id_enc from app.bookings where id=$1',[+b.id||0]);return{id_number:x?.id_enc?dec('id',x.id_enc):''}},
 async remove(b){await q('delete from app.bookings where id=$1',[+b.id||0]);return{}},
 async settings(b){const d=Number(b.deposit);if(!(d>=0&&d<=100))fail(400,'The deposit must be between 0 and 100 percent.');
  const whatsapp=phoneOf(b.whatsapp)||fail(400,'Check your WhatsApp number.'),own={};
  for(const c of courses){const lo=str(b['lo-'+c.id]),hi=str(b['hi-'+c.id]);if(!lo&&!hi)continue;const p=[cents(lo||hi)/100,cents(hi||lo)/100].map(Math.round);if(!p[0]||p[1]<p[0])fail(400,`Check the ${c.n} price. The highest can’t be less than the lowest.`);own[c.id]=p}
  await q('update app.settings set data=$1 where id=1',[{business:str(b.business,120),address:str(b.address,300),email:str(b.email,120),reg:str(b.reg,60),bank:str(b.bank,500),deposit:d,class_size:Math.min(500,Math.max(1,Math.round(+b.class_size)||10)),
   ...Array.isArray(b.days)&&{days:[0,1,2,3,4,5,6].filter(n=>b.days.map(Number).includes(n))},start:/^([01]\d|2[0-3]):[0-5]\d$/.test(b.start)?b.start:'08:00',notice:Math.min(30,Math.max(1,Math.round(+b.notice)||2)),holidays:!!b.holidays,
   off:(Array.isArray(b.off)?b.off:[]).slice(0,100).map(x=>{const[a,z]=[day(x?.[0]),day(x?.[1])];if(!a||!z||z<a)fail(400,'Check the dates you are closed.');return[a,z]}).filter(x=>x[1]>=today()).sort(),instructor:str(b.instructor,120),accreditation:str(b.accreditation,80),issuer:['TETA','QCTO'].includes(b.issuer)?b.issuer:'',covers:(Array.isArray(b.covers)?b.covers:[]).filter(course),whatsapp,prices:own}]);return{}}};

const show=async t=>{
 t=str(t,60);if(t.length<30)return null;
 const[b]=await q(`select b.*,b.training_date::text td,b.completed_on::text cd,b.invoice_date::text idate,coalesce((select sum(amount) from app.payments p where p.booking_id=b.id),0)::int paid from app.bookings b where invoice_token=$1 or cert_token=$1`,[t]);
 if(!b)return null;
 const s=publicSettings((await settings()).data),c=course(b.course_id).n;
 if(b.cert_token===t)return{kind:'certificate',no:b.cert_no,name:b.name,course:c,date:b.cd,instructor:s.instructor,accreditation:covered(s,b.course_id)?`${s.issuer} accreditation number ${s.accreditation}`:''};
 return{kind:'invoice',no:b.invoice_no,date:b.idate,name:b.name,course:c,training:b.td,total:b.total,paid:b.paid,deposit:Math.round(b.total*s.deposit/100),percent:s.deposit,business:s.business,address:s.address,email:s.email,reg:s.reg,bank:s.bank,phone:localPhone(s.whatsapp)}};

// The customer's own page. It leaves out the phone number, ID and surname, because links get shared.
const follow=async t=>{
 t=str(t,80);if(t.length<40)return null;
 const[b]=await q(list+' where b.book_token=$1',[t]);if(!b)return null;
 const s=publicSettings((await settings()).data),ok=['confirmed','completed'].includes(b.status),wait=!ok&&b.status!=='cancelled'&&regulated(b.course_id)&&!covered(s,b.course_id);
 return{ref:'HG'+(1000+b.id),name:b.name.split(' ')[0],course:course(b.course_id)?.n||'',status:wait?'waiting':b.status,date:b.training_date,time:b.training_time,preferred:b.preferred,address:s.address,whatsapp:s.whatsapp,
  price:b.course_id?priceText(b.course_id,s):'',total:b.total,...ok&&b.total!=null&&{paid:b.paid,deposit:Math.round(b.total*s.deposit/100),bank:s.bank},...b.invoice_token&&{invoice:b.invoice_token},...b.cert_token&&{certificate:b.cert_token}}};

// WhatsApp stays off until the four WA_ settings are filled in on Vercel.
const whatsapp=async(r,url)=>{
 const{WA_TOKEN,WA_PHONE_ID,WA_VERIFY,WA_APP_SECRET}=process.env;if(!WA_TOKEN||!WA_PHONE_ID||!WA_VERIFY||!WA_APP_SECRET)fail(404,'Not found');
 if(r.method==='GET')return same(url.searchParams.get('hub.verify_token'),WA_VERIFY)?new Response(url.searchParams.get('hub.challenge'),{headers:{'content-type':'text/plain'}}):fail(403,'No');
 const raw=await r.text(),{createHmac}=await import('node:crypto');
 if(!same(r.headers.get('x-hub-signature-256'),'sha256='+createHmac('sha256',WA_APP_SECRET).update(raw).digest('hex')))fail(403,'No');
 for(const e of JSON.parse(raw).entry||[])for(const c of e.changes||[])for(const m of c.value?.messages||[]){
  const phone=String(m.from),id=mac('chat',phone);
  const[row]=await q(`select state from app.chats where id=$1 and updated_at>now()-interval '1 day'`,[id]);
  let s=row&&JSON.parse(dec('chat',row.state));if(s?.last===m.id)continue;
  let out=s?step(s,m.text?.body||'',await botSite()):begin('whatsapp',phone,await site());
  if(out.save){const x=await botLead(out.state,'whatsapp');out=saved(x.s,x.ref,home+x.link)}
  await q('insert into app.chats(id,state) values($1,$2) on conflict(id) do update set state=excluded.state,updated_at=now()',[id,enc('chat',JSON.stringify({...out.state,last:m.id}))]);
  const body=[...out.replies,out.options.map((o,i)=>`${i+1}. ${o}`).join('\n')].filter(Boolean).join('\n\n');
  const sent=await fetch(`https://graph.facebook.com/v24.0/${WA_PHONE_ID}/messages`,{method:'POST',headers:{authorization:'Bearer '+WA_TOKEN,'content-type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:phone,text:{body}})});
  if(!sent.ok)console.error('WhatsApp send failed',sent.status)}
 return json({})};

// The morning summary. Sends nothing when there is nothing to do.
const digest=async()=>{
 const t=today(),trains=(await site()).trains,shut=courses.filter(c=>c.code&&!trains.includes(c.id)).map(c=>c.id);
 const[n]=await q(`select count(*) filter(where status='confirmed' and training_date=$1)::int today,
  count(*) filter(where status='new' and not coalesce(course_id=any($2),false))::int leads,
  count(*) filter(where status in('new','contacted') and follow_up<=$1 and not coalesce(course_id=any($2),false))::int follow,
  count(*) filter(where status in('confirmed','completed') and training_date<$1 and total>(select coalesce(sum(amount),0) from app.payments p where p.booking_id=b.id))::int owing from app.bookings b`,[t,shut]);
 const say=[[n.today,'training today'],[n.leads,'to contact'],[n.follow,'to follow up'],[n.owing,'owing money']].filter(x=>x[0]).map(x=>x.join(' '));
 return say.length?alert('Your day at HeavyGear',say.join(', ')):0};

const route=async r=>{
 const url=new URL(r.url),path=url.searchParams.get('r')??url.pathname.replace(/^\/api\/?/,'');
 if(path==='whatsapp')return whatsapp(r,url);
 if(path==='tidy'){ // Runs every morning: sends the summary, clears old chat state and keeps the free database awake.
  if(!process.env.CRON_SECRET||!same(r.headers.get('authorization'),'Bearer '+process.env.CRON_SECRET))fail(401,'Not allowed');
  await digest();
  await q(`delete from app.chats where updated_at<now()-interval '2 days'`);await q('delete from app.throttle where resets<now()');return json({ok:true})}
 if(path==='site')return json(await site(),200,{'cache-control':'public, max-age=60, s-maxage=60'});
 if(r.method!=='POST')fail(405,'Not allowed');
 if(!(r.headers.get('content-type')||'').startsWith('application/json'))fail(415,'Not allowed');
 const origin=r.headers.get('origin');if(origin&&new URL(origin).host!==(r.headers.get('x-forwarded-host')||r.headers.get('host')))fail(403,'Not allowed');
 const raw=await r.text();if(raw.length>20000)fail(413,'Too much text');
 let b;try{b=JSON.parse(raw)}catch{fail(400,'Not valid')}if(!b||typeof b!=='object')fail(400,'Not valid');
 if(path==='chat'){
  let s;try{s=b.state&&JSON.parse(dec('chat',b.state))}catch{}
  let out=s?step(s,str(b.text,500),await botSite()):begin('web',undefined,await site());
  if(out.save){if(!await allow('lead',ip(r),10,60))fail(429,'Too many bookings from this connection. Please WhatsApp us instead.');
   const{s,ref,link}=await botLead(out.state,'gearbot');out={...saved(s,ref),ref,link,course:course(s.course).n}}
  return json({state:enc('chat',JSON.stringify(out.state)),replies:out.replies,options:out.options,ref:out.ref,course:out.course,link:out.link,person:out.person})}
 if(path==='enquiry'){
  const name=str(b.name,120),phone=phoneOf(b.phone);if(name.length<2||b.agree!==true)fail(400,'Please fill in your name and tick the box.');if(!phone)fail(400,'Please check your WhatsApp number.');
  if(!await allow('lead',ip(r),10,60))fail(429,'Too many enquiries from this connection.');
  const{ref}=await lead({dedupe:token(),source:'form',name,phone,town:str(b.town),experience:str(b.experience),question:str(b.question,1000),course:course(b.course)?b.course:null});return json({ref})}
 if(path==='slots'){if(!course(b.course))fail(400,'Choose a machine from the list.');const s=publicSettings((await settings()).data);
  return json({waiting:regulated(b.course)&&!covered(s,b.course),dates:(await diary())(b.course),start:s.start,address:s.address,price:priceText(b.course,s),fixed:!!s.prices[b.course]})}
 if(path==='book'){
  const name=str(b.name,120),phone=phoneOf(b.phone);if(!course(b.course))fail(400,'Choose a machine from the list.');if(name.length<3||b.agree!==true)fail(400,'Please fill in your full name and tick the box.');if(!phone)fail(400,'Please check your WhatsApp number.');
  const idNumber=str(b.id_number)?idOf(b.id_number)||fail(400,'That ID or passport number doesn’t look right. Check it, or leave it empty and give it to us later.'):null;
  const s=publicSettings((await settings()).data),wait=regulated(b.course)&&!covered(s,b.course),date=wait?null:day(b.date)||fail(400,'Choose a training date.');
  if(date&&!trainingDays(s).includes(date))fail(409,'That date isn’t open for booking. Please choose another one.');
  if(!await allow('lead',ip(r),10,60))fail(429,'Too many bookings from this connection. Please WhatsApp us instead.');
  const x=await lead({dedupe:/^[\w-]{32,40}$/.test(b.key)?'page:'+b.key:token(),source:'online',name,phone,idNumber,date,town:str(b.town),experience:str(b.experience),question:str(b.question,1000),course:b.course});
  if(x.full)fail(409,'The last place on that date has just been taken. Please choose another one.');return json({ref:x.ref,token:x.token})}
 if(path==='booking')return json(await follow(b.t)||fail(404,'We can’t find this booking. Check the link, or WhatsApp us.'));
 if(path==='document')return json(await show(b.t)||fail(404,'We can’t find this document. Check the link, or ask HeavyGear for a new one.'));
 if(path==='setup'){
  if(!await allow('login',ip(r),10,15))fail(429,'Too many tries. Wait 15 minutes.');
  const s=await settings();if(!s.setup_hash||!same(sha(str(b.token,100)),s.setup_hash))fail(403,'This setup link has already been used or isn’t valid.');
  if(String(b.password||'').length<10||String(b.password).length>200)fail(400,'Use at least 10 characters.');
  const[n]=await q('update app.settings set password_hash=$1,setup_hash=null,session_ver=session_ver+1 where id=1 and setup_hash=$2 returning session_ver',[hashPassword(b.password),s.setup_hash]);
  return n?json({},200,session(n.session_ver)):fail(403,'This setup link has already been used.')}
 if(path==='login'){
  if(!await allow('login',ip(r),10,15))fail(429,'Too many tries. Wait 15 minutes.');
  const s=await settings();if(!s.password_hash||!checkPassword(str(b.password,200),s.password_hash))fail(401,'That password isn’t right.');
  return json({},200,session(s.session_ver))}
 if(path==='logout')return json({},200,cookie('',0));
 if(path.startsWith('admin/')){
  if(!await signedIn(r))fail(401,'Please sign in.');
  const f=Object.hasOwn(admin,path.slice(6))&&admin[path.slice(6)];return f?json(await f(b)):fail(404,'Not found')}
 fail(404,'Not found')};

export default{async fetch(r){try{return await route(r)}catch(e){if(e instanceof Oops)return json({error:e.message},e.status);console.error(e.code||'',e.message);return json({error:'Something went wrong on our side. Please try again, or WhatsApp us on 078 610 1360.'},500)}}};
