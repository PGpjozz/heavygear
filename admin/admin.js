const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.flat(Infinity).filter(x=>x!=null&&x!==false&&x!==''));return e};
const $=s=>document.querySelector(s),app=$('#app');
let D,filter='open',find='',month,picked,view='',seen=0;
const R=c=>c<0?'-'+R(-c):'R '+(c/100).toLocaleString('en-US',{minimumFractionDigits:c%100?2:0});
const day=s=>s?new Date(s.length===10?s+'T00:00':s).toLocaleDateString('en-ZA',{day:'numeric',month:'short',year:'numeric'}):'';
const names={new:'New lead',contacted:'Contacted',confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled'};
const from={gearbot:'GearBot',form:'Website form',online:'Booking page',whatsapp:'WhatsApp bot',manual:'Added by you'};
const course=id=>D.courses.find(c=>c.id===id),cn=b=>(course(b.course_id)?.n||'No machine yet')+(b.kind==='renewal'?' renewal':'');
const say=(t,bad)=>{const x=$('#toast');x.textContent=t;x.className=bad?'bad':'';x.hidden=false;clearTimeout(say.t);say.t=setTimeout(()=>x.hidden=true,bad?8000:3500)};
const api=async(path,b={})=>{let r,d;try{r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(25e3)});d=await r.json()}catch{throw Error('We can’t connect right now. Check your internet and try again.')}
 if(r.status===401&&path!=='login'){door();throw Error(d.error)}if(!r.ok){if(r.status===409&&D){await load();render(true)}throw Error(d.error)}return d};
const act=async(btn,f)=>{btn.disabled=true;try{await f()}catch(e){say(e.message,true)}finally{btn.disabled=false}};
const load=async()=>{D=await api('admin/data');seen=Date.now()};
const go=h=>{if(location.hash===h)render();else location.hash=h};
const btn=(t,f,c='')=>{const b=el('button',{type:'button',className:'btn '+c,textContent:t});b.onclick=()=>act(b,f);return b};
const field=(label,name,value='',p={})=>{const i=p.options?el('select',{name},p.options.map(([v,t])=>el('option',{value:v,textContent:t,selected:v===value}))):el(p.area?'textarea':'input',{name,value:value??'',...p.area?{rows:p.area}:{type:p.type||'text'},...p.set});return el('label',{className:p.wide?'wide':''},label,i,p.hint&&el('small',{textContent:p.hint}))};
const values=f=>Object.fromEntries(new FormData(f));
const once=()=>crypto.randomUUID();
// Asks for a reason, which stays on the records. Returns nothing when the owner cancels.
const reason=t=>{const v=prompt(t+'\n\nReason, for your records:');return v===null?null:v.trim()||'No reason given'};
const sum=(L,f)=>L.reduce((a,x)=>a+f(x),0);
const badge=(t,c)=>el('span',{className:'badge '+c,textContent:t});

function door(setup){D=null;$('#nav').hidden=true;
 const f=el('form',{className:'panel door'},el('h1',{textContent:setup?'Choose your password':'Sign in'}),setup&&el('p',{textContent:'You will use this password to open the dashboard. Use at least 10 characters, and don’t share it.'}),
  field('Password','password','',{type:'password',set:{required:true,minLength:setup?10:1,autocomplete:setup?'new-password':'current-password'}}),setup&&field('Type it again','again','',{type:'password',set:{required:true,autocomplete:'new-password'}}),el('button',{className:'btn',textContent:setup?'Save and open dashboard':'Sign in'}));
 f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.btn'),async()=>{const v=values(f);if(setup&&v.password!==v.again)throw Error('The two passwords don’t match.');
  await api(setup?'setup':'login',{password:v.password,token:setup});history.replaceState(null,'',location.pathname+'#today');await load();go('#today');render()})};
 app.replaceChildren(f)}

// ---- What each booking needs ----
const date=(s,n)=>{const d=new Date(s+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const short=s=>s===D.today?'today':s===date(D.today,1)?'tomorrow':new Date(s+'T00:00').toLocaleDateString('en-ZA',{weekday:'short',day:'numeric',month:'short'});
const due=b=>b.status==='cancelled'?0:Math.max(0,(b.total||0)-b.paid),first=b=>b.name.split(' ')[0],ref=b=>'HG'+(1000+b.id);
const shut=id=>!!course(id)?.regulated&&!(D.settings.accreditation&&D.settings.issuer&&D.settings.covers.includes(id));
const waiting=b=>['new','contacted'].includes(b.status)&&shut(b.course_id);
const link=t=>`${location.origin}/document.html#${t}`;
const page=b=>`${location.origin}/booking.html#${b.book_token}`;
const asked=b=>['new','contacted'].includes(b.status)&&!!b.training_date&&!!b.course_id&&!shut(b.course_id);
const holds=b=>['confirmed','completed'].includes(b.status)||asked(b)&&b.training_date>=D.today;
const plural=(n,one,many=one+'s')=>`${n} ${n===1?one:many}`;
const deposit=b=>Math.max(0,Math.round((b.total||0)*D.settings.deposit/100)-b.paid);
const lower=b=>['tlb','lhd-scoop'].includes(b.course_id)?cn(b):cn(b).toLowerCase(),training=b=>b.course_id?lower(b)+(b.kind==='renewal'?' certificate renewal':' training'):'training';
const inv=b=>b.invoice_token?` Your invoice: ${link(b.invoice_token)}`:'';
const texts={
 confirm:['Booking confirmed',b=>`Hi ${first(b)}, your place is confirmed: ${training(b)} on ${day(b.training_date)}${b.training_time?` at ${b.training_time}`:''}.${D.settings.address?` Address: ${D.settings.address}.`:''}${b.total!=null?` The price is ${R(b.total)}.${deposit(b)>0?` Please pay the deposit of ${R(deposit(b))} to keep your place.`:''}`:''} See your booking: ${page(b)}`],
 redate:['Suggest another date',b=>`Hi ${first(b)}, thank you for booking ${training(b)}. We can’t train on ${day(b.training_date)}. Which other day would suit you?`],
 answer:['Answer their question',b=>`Hi ${first(b)}, this is HeavyGear. You asked: “${b.question}” `],
 renew:['Renewal reminder',b=>`Hi ${first(b)}, your HeavyGear ${lower(b)} certificate no. ${b.cert_no} ${b.cert_expires<D.today?'ended':'ends'} on ${day(b.cert_expires)}. You can book your renewal here: ${location.origin}/renew.html#${b.cert_token}`],
 hello:['First message',b=>`Hi ${first(b)}, this is HeavyGear. Thank you for asking about ${training(b)}. When would you like to start?`],
 follow:['Follow up',b=>`Hi ${first(b)}, this is HeavyGear. Are you still interested in ${training(b)}? I can answer any questions and help you choose a date.`],
 open:['Bookings are open',b=>`Hi ${first(b)}, good news from HeavyGear! Bookings for ${training(b)} are now open. When would you like to start?`],
 deposit:['Ask for the deposit',b=>`Hi ${first(b)}, to keep your place for ${training(b)}${b.training_date?` on ${day(b.training_date)}`:''}, please pay the deposit of ${R(deposit(b))}.${inv(b)}`],
 remind:['Training reminder',b=>`Hi ${first(b)}, a reminder that your ${training(b)} is ${short(b.training_date)}${b.training_time?` at ${b.training_time}`:''}.${D.settings.address?` Address: ${D.settings.address}.`:''} Please bring your ID.`],
 balance:['Ask for the balance',b=>`Hi ${first(b)}, your balance for ${training(b)} is ${R(due(b))}. Please pay when you can.${inv(b)}`],
 done:['Send the certificate',b=>`Congratulations ${first(b)}! Here is your HeavyGear certificate: ${link(b.cert_token)}`]};
const fits=b=>Object.keys(texts).filter(k=>({answer:!!b.question&&['new','contacted'].includes(b.status),renew:ending(b),confirm:b.status==='confirmed'&&b.training_date>=D.today,redate:asked(b),hello:b.status==='new'&&!waiting(b)&&!asked(b),follow:b.status==='contacted'&&!waiting(b),open:b.preferred==='Waiting list'&&['new','contacted'].includes(b.status)&&!shut(b.course_id),deposit:['contacted','confirmed'].includes(b.status)&&deposit(b)>0,remind:b.status==='confirmed'&&b.training_date>=D.today,balance:['confirmed','completed'].includes(b.status)&&due(b)>0&&b.paid>0,done:!!b.cert_token})[k]);
const wa=(b,k,label='WhatsApp',c='')=>el('a',{className:'btn '+c,href:`https://wa.me/${b.phone}${k?'?text='+encodeURIComponent(texts[k][1](b)):''}`,target:'_blank',rel:'noopener',textContent:label});
const touch=(b,action,label,c='alt')=>btn(label,async()=>{await api('admin/touch',{id:b.id,action});await load();render();say('Done')},c);

// Confirms the booking and opens WhatsApp with the message in one tap. A link, because browsers block windows opened after a wait.
const yes=(b,c='')=>{if(b.total==null)return btn('Set the price',()=>{go('#b'+b.id);setTimeout(()=>$('[name=total]')?.focus(),50)},c);
 const a=wa(b,'confirm','Confirm and message',c);a.onclick=()=>act(a,async()=>{await api('admin/touch',{id:b.id,action:'confirmed'});await load();render(true);say('Booking confirmed')});return a};
// Certificates that end within 60 days or ended in the last 30, and have no renewal booked.
const renewed=b=>D.bookings.some(n=>n.renews===b.id&&n.status!=='cancelled');
const ending=b=>!!b.cert_expires&&b.cert_expires<=date(D.today,60)&&b.cert_expires>=date(D.today,-30)&&!renewed(b)&&!shut(b.course_id);
function tasks(){
 const T=D.today,L=[],add=(rank,b,title,note,...acts)=>L.push({rank,b,title,note,acts}),fresh=(b,days)=>!b.reminded_on||b.reminded_on<=date(T,-days);
 for(const b of D.bookings){const c=cn(b);
  if(b.question&&b.status==='new')add(1,b,`Answer ${b.name}’s question`,b.question,wa(b,'answer','Answer on WhatsApp'),touch(b,'contacted','Answered'),btn('Teach GearBot',()=>{teachThis=b.question;go('#answers')},'alt'));
  if(b.status==='cancelled'&&(b.paid>0||b.invoice_no))add(2,b,`Settle ${b.name}’s cancelled booking`,[b.paid>0&&`They paid ${R(b.paid)}`,b.invoice_no&&`invoice ${b.invoice_no} is still open`].filter(Boolean).join(', '),btn('Open booking',()=>go('#b'+b.id)));
  if(ending(b)&&(!b.cert_reminded||b.cert_reminded<=date(T,-30)))add(6,b,`${b.name}’s certificate ${b.cert_expires<T?'has ended':'ends soon'}`,`${course(b.course_id).n}, ${day(b.cert_expires)}`,wa(b,'renew','Send renewal link'),touch(b,'renewal','Sent'));
  if(b.status==='confirmed'&&b.training_date===T)add(0,b,`${b.name} trains today`,`${c}${b.training_time?' at '+b.training_time:''}`,touch(b,'completed','Mark as completed',''));
  else if(b.status==='confirmed'&&b.training_date<T)add(1,b,`Did ${b.name} finish training?`,`${c}, ${day(b.training_date)}`,touch(b,'completed','Yes, completed',''),btn('Change the date',()=>go('#b'+b.id),'alt'));
  else if(b.status==='confirmed'&&b.training_date===date(T,1)&&fresh(b,1))add(3,b,`Remind ${b.name} about tomorrow`,`${c}${b.training_time?' at '+b.training_time:''}`,wa(b,'remind'),touch(b,'reminded','Sent'));
  if(asked(b)&&b.training_date<T)add(1,b,`Find a new date for ${b.name}`,`${c}. They asked for ${day(b.training_date)}`,wa(b,'redate'),btn('Change the date',()=>go('#b'+b.id),'alt'),touch(b,'cancelled','Cancel'));
  else if(asked(b))add(1,b,`Confirm ${b.name} for ${short(b.training_date)}`,`${c}${b.total!=null?', '+R(b.total):', no price yet'}`,yes(b),wa(b,'redate','Another date','alt'));
  else if(!asked(b)&&!waiting(b)&&['new','contacted'].includes(b.status)){
   if(b.preferred==='Waiting list'&&(b.status==='new'||!b.follow_up||b.follow_up<=T))add(2,b,`Tell ${b.name} that ${c} is open`,'On the waiting list',wa(b,'open'),touch(b,'contacted','Sent'));
   else if(b.status==='new'&&!b.question)add(2,b,`Contact ${b.name}`,`${c}${b.preferred?', '+b.preferred.toLowerCase():''}, came in ${day(b.created_at)}`,wa(b,'hello'),touch(b,'contacted','Contacted'));
   else if(b.follow_up&&b.follow_up<=T)add(4,b,`Follow up with ${b.name}`,c,wa(b,'follow'),touch(b,'later','In 3 days'),touch(b,'cancelled','Not interested'))}
  if(b.status==='confirmed'&&b.training_date>=T&&deposit(b)>0&&fresh(b,2)&&b.training_date!==date(T,1))add(5,b,`Ask ${b.name} for the deposit`,`${R(deposit(b))} for ${c}, ${short(b.training_date)}`,...b.invoice_token?[wa(b,'deposit'),touch(b,'reminded','Sent')]:[btn('Create invoice',async()=>{await api('admin/invoice',{id:b.id});await load();render()})]);
  if(['confirmed','completed'].includes(b.status)&&b.training_date&&b.training_date<T&&due(b)>0&&fresh(b,3))add(6,b,`${b.name} owes ${R(due(b))}`,`${c}, trained ${day(b.training_date)}`,wa(b,'balance'),touch(b,'reminded','Sent'));
  if(b.status==='completed'&&!b.cert_no&&!due(b)&&!shut(b.course_id))add(7,b,`Give ${b.name} a certificate`,c,D.settings.instructor?btn('Create certificate',async()=>{await api('admin/certificate',{id:b.id});await load();go('#b'+b.id);say('Certificate created')}):btn('Add the instructor first',()=>go('#settings')))}
 return L.sort((a,b)=>a.rank-b.rank||a.b.id-b.b.id)}

// ---- Views ----
const empty=t=>el('p',{className:'empty',textContent:t});
const title=(t,...k)=>el('div',{className:'tools'},el('h1',{textContent:t}),...k);
const row=b=>el('button',{type:'button',className:'row',onclick:()=>go('#b'+b.id)},el('span',{className:'grow'},el('strong',{textContent:b.name}),el('small',{textContent:`${ref(b)}, ${cn(b)}${b.town?', '+b.town:''}`})),
 el('span',{className:'money'},b.total!=null?R(b.total):'',b.total!=null&&el('small',{textContent:due(b)?`${R(due(b))} due`:'Paid in full'})),waiting(b)?badge('Waiting','waiting'):badge(names[b.status],b.status));
const tile=(t,v,c,h)=>el('a',{className:'tile '+c,href:h},el('span',{textContent:t}),el('strong',{textContent:v}));
const classes=()=>{const m=new Map();for(const b of D.bookings)if(holds(b)&&b.training_date){const k=b.training_date+b.course_id;(m.get(k)||m.set(k,{date:b.training_date,id:b.course_id,list:[]}).get(k)).list.push(b)}return[...m.values()].sort((a,b)=>a.date.localeCompare(b.date))};
const klass=(c,when)=>{const n=c.list.length,max=D.settings.class_size;return el('section',{className:'klass'},el('div',{className:'split'},el('strong',{textContent:`${course(c.id)?.n||'No machine'}${when?', '+short(c.date):''}`}),n>max?badge(`${n} booked, ${max} places`,'new'):n===max?badge('Full','completed'):badge(`${n} of ${max} places`,'')),
  c.list.slice().sort((a,b)=>a.training_time.localeCompare(b.training_time)).map(b=>el('button',{type:'button',className:'row',onclick:()=>go('#b'+b.id)},el('span',{className:'grow'},el('strong',{textContent:b.name}),el('small',{textContent:b.training_time||'No time set'})),b.status==='completed'?badge('Completed','completed'):asked(b)?badge('To confirm','new'):due(b)?el('span',{className:'money',textContent:R(due(b))+' due'}):badge('Paid','completed'))))};

const views={
 today(){
  const B=D.bookings,T=tasks(),next=classes().filter(c=>c.date>=D.today&&c.list.some(b=>b.status!=='completed')).slice(0,4),pays=D.payments.slice(0,5).map(p=>({p,b:B.find(b=>b.id===p.booking_id)})).filter(x=>x.b);
  const list=el('div',{}),draw=n=>list.replaceChildren(...T.slice(0,n).map(t=>el('div',{className:'task'},el('button',{type:'button',className:'what',onclick:()=>go('#b'+t.b.id)},el('strong',{textContent:t.title}),el('small',{textContent:t.note})),el('div',{className:'actions'},t.acts))),...T.length>n?[btn(`Show all ${T.length}`,()=>draw(T.length),'alt')]:[]);
  if(T.length)draw(8);else list.append(empty(B.length?'Nothing to do right now. Well done!':'New bookings from GearBot and the website form appear here, with a message ready to send.'));
  return[alertsCard(true),setupCard(),backupCard(),el('div',{className:'tiles'},tile('New leads',B.filter(b=>b.status==='new'&&!waiting(b)).length,'t1','#bookings-new'),tile('Bookings confirmed',B.filter(b=>b.status==='confirmed').length,'t2','#bookings-confirmed'),tile('Money received',R(sum(D.payments,p=>p.delta)),'t3','#money'),tile('Balance due',R(owing().reduce((a,b)=>a+due(b),0)),'t3','#money')),
   el('section',{className:'panel'},el('div',{className:'tools'},el('h2',{textContent:'To do today'}),btn('Add booking',()=>go('#new'))),list),
   el('div',{className:'pair'},el('section',{className:'panel'},el('h2',{textContent:'Upcoming classes'}),next.length?next.map(c=>klass(c,true)):empty('No training dates yet.')),
    el('section',{className:'panel'},el('h2',{textContent:'Recent payments'}),pays.length?pays.map(({p,b})=>el('button',{type:'button',className:'row',onclick:()=>go('#b'+b.id)},el('span',{className:'grow'},el('strong',{textContent:b.name}),el('small',{textContent:day(p.paid_on)})),el('span',{className:'money',textContent:R(p.delta)}),p.kind!=='payment'?badge(p.kind==='refund'?'Refund':'Correction',''):due(b)?badge('Part paid','confirmed'):badge('Paid','completed'))):empty('No payments recorded.')))]},

 bookings(){
  const list=el('div',{className:'rows'}),n=el('p',{className:'count'}),tests={open:b=>['new','contacted','confirmed'].includes(b.status),all:()=>true,waiting,owing:b=>owing().includes(b)};
  const draw=()=>{const s=find.toLowerCase().trim(),d=s.replace(/^0(?=\d)/,'27').replace(/\s/g,''),L=D.bookings.filter(b=>(tests[filter]||(b=>b.status===filter&&!(filter==='new'&&waiting(b))))(b)&&(!s||[b.name,ref(b),cn(b),b.town].join(' ').toLowerCase().includes(s)||(/^\d+$/.test(d)&&b.phone.includes(d))));
   n.textContent=plural(L.length,'booking');list.replaceChildren(...L.length?L.map(row):[empty('No bookings match.')])};
  const pick=el('select',{ariaLabel:'Show',onchange:e=>{filter=e.target.value;draw()}},[['open','Open bookings'],['all','All bookings'],...Object.entries(names),['waiting','Waiting list'],['owing','Money owing']].map(([v,t])=>el('option',{value:v,textContent:t,selected:v===filter})));draw();
  return[title('Bookings',btn('Add booking',()=>go('#new'))),el('section',{className:'panel'},el('div',{className:'tools'},el('input',{type:'search',placeholder:'Name, number, town or machine',ariaLabel:'Search bookings',value:find,oninput:e=>{find=e.target.value;draw()}}),pick,n),list)]},

 calendar(){
  month??=D.today.slice(0,7);const C=classes(),[y,m]=month.split('-').map(Number),days=new Date(y,m,0).getDate(),lead=(new Date(y,m-1,1).getDay()+6)%7,move=n=>{const d=new Date(y,m-1+n,1);month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;picked=null;render()};
  if(!picked)picked=month===D.today.slice(0,7)?D.today:C.find(c=>c.date.startsWith(month))?.date||month+'-01';
  const cells=Array.from({length:days},(_,i)=>{const d=`${month}-${String(i+1).padStart(2,'0')}`,L=C.filter(c=>c.date===d),n=L.reduce((a,c)=>a+c.list.length,0),b=el('button',{type:'button',className:`${d===D.today?'now ':''}${L.length?'has':''}`,onclick:()=>{picked=d;render(true)}},el('span',{textContent:i+1}),n?el('b',{textContent:n}):null,L.slice(0,3).map(c=>el('small',{textContent:course(c.id)?.n})));b.setAttribute('aria-pressed',d===picked);b.setAttribute('aria-label',`${day(d)}${n?', '+plural(n,'person','people')+' training':''}`);return b});
  if(lead)cells[0].style.gridColumnStart=lead+1;
  const on=C.filter(c=>c.date===picked);
  return[title(new Date(y,m-1,1).toLocaleDateString('en-ZA',{month:'long',year:'numeric'}),btn('Previous',()=>move(-1),'alt'),btn('Next',()=>move(1),'alt')),
   el('section',{className:'panel cal'},['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(t=>el('i',{textContent:t})),cells),
   el('section',{className:'panel'},el('div',{className:'tools'},el('h2',{textContent:day(picked)}),btn('Add booking',()=>go('#new-'+picked))),on.length?on.map(c=>klass(c)):empty('No training on this day.'))]},

 money(){
  const months=Array.from({length:6},(_,i)=>{const[y,m]=D.today.split('-').map(Number),d=new Date(y,m-6+i,1),k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return{t:d.toLocaleDateString('en-ZA',{month:'short'}),v:D.payments.filter(p=>p.paid_on.startsWith(k)).reduce((a,p)=>a+p.delta,0)}}),top=Math.max(...months.map(x=>x.v),1);
  const O=owing(),real=D.bookings.filter(b=>['confirmed','completed'].includes(b.status)),count=(L,f)=>Object.entries(L.reduce((a,b)=>{const k=f(b);a[k]=(a[k]||0)+1;return a},{})).sort((a,b)=>b[1]-a[1]);
  const bars=(L,what)=>{const M=Math.max(...L.map(x=>x[1]),1);return L.length?el('div',{className:'hbars'},L.slice(0,6).map(([k,n])=>{const f=el('i');f.style.width=n/M*100+'%';return el('div',{title:plural(n,what)},el('span',{textContent:k}),el('div',{},f),el('strong',{textContent:n}))})):empty('This fills in as you confirm bookings.')};
  const tried=D.bookings.filter(b=>!waiting(b)&&b.source!=='manual'),won=tried.filter(b=>real.includes(b)).length;
  return[title('Money'),el('div',{className:'actions tabs'},btn('Reports',()=>go('#reports')),btn('Expenses',()=>go('#expenses'),'alt')),el('div',{className:'tiles'},tile('This month',R(months[5].v),'t1','#money'),tile('Last month',R(months[4].v),'t3','#money'),tile('Balance due',R(O.reduce((a,b)=>a+due(b),0)),'t2','#bookings-owing'),tile('Enquiries booked',tried.length?Math.round(won/tried.length*100)+'%':'0%','t3','#bookings-all')),
   el('section',{className:'panel'},el('h2',{textContent:'Payments received, last 6 months'}),el('div',{className:'chart'},months.map(x=>{const f=el('i');f.style.height=Math.max(x.v?2:0,x.v/top*150)+'px';return el('div',{title:`${x.t}: ${R(x.v)}`},el('strong',{textContent:x.v?R(x.v):'0'}),f,el('span',{textContent:x.t}))}))),
   el('section',{className:'panel'},el('h2',{textContent:'Who still owes you'}),O.length?O.map(b=>el('div',{className:'task'},el('button',{type:'button',className:'what',onclick:()=>go('#b'+b.id)},el('strong',{textContent:`${b.name}, ${R(due(b))}`}),el('small',{textContent:`${cn(b)}${b.training_date?', '+day(b.training_date):''}${b.training_date&&b.training_date<D.today?', overdue':''}`})),el('div',{className:'actions'},wa(b,b.paid||b.training_date<D.today?'balance':'deposit'),btn('Record payment',()=>go('#b'+b.id),'alt')))):empty('Nobody owes you money.')),
   el('div',{className:'pair'},el('section',{className:'panel'},el('h2',{textContent:'Most booked courses'}),bars(count(real,cn),'booking')),el('section',{className:'panel'},el('h2',{textContent:'Where enquiries come from'}),bars(count(D.bookings,b=>from[b.source]),'enquiry')))]},

 waiting(){
  const W=D.bookings.filter(waiting),by=Map.groupBy?Map.groupBy(W,b=>b.course_id):W.reduce((m,b)=>(m.set(b.course_id,[...m.get(b.course_id)||[],b]),m),new Map());
  return[title('Waiting list',btn('Back',()=>go('#more'),'alt')),el('p',{textContent:'These courses open once your accreditation covers them. Everyone here then moves to your to-do list, with a message ready to send.'}),
   ...by.size?[...by].sort((a,b)=>b[1].length-a[1].length).map(([id,L])=>el('section',{className:'panel'},el('div',{className:'split'},el('h2',{textContent:course(id).n}),badge(plural(L.length,'person','people'),'')),L.map(row))):[el('section',{className:'panel'},empty('Nobody is waiting yet.'))]]},

 more(){
  const w=D.bookings.filter(waiting).length,to=(t,s,h)=>el('a',{className:'row',href:h},el('span',{className:'grow'},el('strong',{textContent:t}),el('small',{textContent:s})));
  return[title('More'),alertsCard(),el('section',{className:'panel'},to('Waiting list',w?`${plural(w,'person','people')} waiting for a course to open`:'Nobody is waiting yet','#waiting'),to('Certificates',(n=>n?`${n} to renew soon`:'See who has one, and when it ends')(D.bookings.filter(ending).length),'#certificates'),to('GearBot’s answers','Teach GearBot to answer your customers’ questions','#answers'),to('Settings','Prices, training days, bank details, instructor and accreditation','#settings'),
   el('a',{className:'row',href:'/',target:'_blank'},el('span',{className:'grow'},el('strong',{textContent:'See your website'}),el('small',{textContent:location.host})))),
   el('section',{className:'panel'},el('h2',{textContent:'Download your records'}),el('p',{textContent:'These open in Excel or Google Sheets. ID numbers are left out. Keep the files private, because they hold customers’ details.'}),el('div',{className:'actions'},btn('Bookings',()=>csv('bookings',[['Reference','Received','Name','WhatsApp','Town','Machine','Status','Came from','Training date','Price','Paid','Balance','Invoice','Certificate'],...D.bookings.map(b=>[ref(b),b.created_at.slice(0,10),b.name,b.phone,b.town,cn(b),waiting(b)?'Waiting list':names[b.status],from[b.source],b.training_date,b.total==null?'':b.total/100,b.paid/100,due(b)/100,b.invoice_no,b.cert_no])])),
     btn('Payments',()=>csv('payments',ledger(D.payments,[])))),
    el('p',{},el('strong',{textContent:'Full backup. '}),'Saves everything in one file, with ID numbers scrambled. Keep it somewhere safe and private.',D.settings.backup_on?` Last saved ${day(D.settings.backup_on)}.`:''),el('div',{className:'actions'},btn('Save a backup',backup,'alt'))),
   btn('Sign out',async()=>{await api('logout');door()},'alt')]},
 settings:()=>settings(),

 certificates(){
  const L=D.bookings.filter(b=>b.cert_no).sort((a,b)=>(a.cert_expires||'9').localeCompare(b.cert_expires||'9')),part=(t,X)=>X.length>0&&el('section',{className:'panel'},el('h2',{textContent:t}),X.map(b=>el('div',{className:'task'},el('button',{type:'button',className:'what',onclick:()=>go('#b'+b.id)},el('strong',{textContent:b.name}),el('small',{textContent:`No. ${b.cert_no}, ${cn(b)}, ${b.cert_expires?(b.cert_expires<D.today?'ended ':'ends ')+day(b.cert_expires):'no end date'}`})),ending(b)&&el('div',{className:'actions'},wa(b,'renew','Send renewal link'),touch(b,'renewal','Sent')))));
  const soon=L.filter(ending),old=L.filter(b=>!soon.includes(b)&&(renewed(b)||b.cert_expires&&b.cert_expires<D.today)),rest=L.filter(b=>!soon.includes(b)&&!old.includes(b));
  return[title('Certificates',btn('Back',()=>go('#more'),'alt')),!D.settings.valid_months&&el('section',{className:'panel tip'},el('div',{className:'grow'},el('strong',{textContent:'Your certificates have no end date'}),el('small',{textContent:'Set how many months they are valid in Settings, and you will see here who needs to renew.'})),btn('Open Settings',()=>go('#settings'),'alt')),
   part('Renew soon',soon),part('Valid',rest),part('Ended or renewed',old),!L.length&&el('section',{className:'panel'},empty('No certificates yet. You create one after a customer completes training.'))]},

 answers(){
  const L=D.settings.answers.map(x=>({...x})),box=el('div',{}),hints=['How long is the training?','Is accommodation included?','Is there transport?','Do you give a discount?','Can I pay in instalments?'].filter(h=>!L.some(x=>x.q===h));
  const save=async()=>{await api('admin/teach',{answers:L});await load();render(true);say('GearBot knows it now')};
  const f=el('form',{className:'panel grid'},el('h2',{className:'wide',textContent:'Teach a new answer'}),field('Question','q',teachThis,{wide:true,set:{required:true,minLength:3,maxLength:300}}),field('Your answer','a','',{area:3,wide:true,set:{required:true,maxLength:600},hint:'GearBot sends this word for word. Name a machine in the question if the answer is only about that machine.'}),el('div',{className:'actions wide'},el('button',{className:'btn',textContent:'Save answer'})));teachThis='';
  f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.actions .btn'),async()=>{const v=values(f);L.unshift({q:v.q,a:v.a});try{await save()}catch(x){L.shift();throw x}})};
  const t=el('form',{className:'panel'},el('h2',{textContent:'Try GearBot'}),field('Ask what a customer would ask','text','',{set:{required:true}}),el('div',{className:'actions gap'},el('button',{className:'btn alt',textContent:'Ask'})),box);
  t.onsubmit=e=>{e.preventDefault();act(t.querySelector('.btn'),async()=>{const d=await api('admin/tryout',values(t));box.replaceChildren(el('p',{className:'reply',textContent:d.replies.join('\n\n')}),d.unsure&&btn('Teach this answer',()=>{teachThis=t.elements.text.value;render()},'alt')||'')})};
  return[title('GearBot’s answers',btn('Back',()=>go('#more'),'alt')),el('p',{textContent:'GearBot already answers questions about prices, dates, deposits, what to bring, jobs, certificates and choosing a machine. When it doesn’t know, it sends you the question. Teach it the answer here.'}),f,
   hints.length>0&&el('section',{className:'panel'},el('h2',{textContent:'Customers often ask'}),el('div',{className:'actions'},hints.map(h=>btn(h,()=>{teachThis=h;render()},'alt')))),t,
   el('section',{className:'panel'},el('h2',{textContent:'What you taught GearBot'}),L.length?L.map((x,i)=>el('div',{className:'task'},el('div',{className:'what'},el('strong',{textContent:x.q}),el('small',{textContent:x.a})),el('div',{className:'actions'},btn('Change',()=>{teachThis=x.q;render();$('[name=a]').value=x.a},'alt'),btn('Remove',async()=>{L.splice(i,1);await save()},'alt')))):empty('Nothing yet.'))]},

 expenses(){
  const k=once(),f=el('form',{className:'panel grid'},el('h2',{className:'wide',textContent:'Add an expense'}),field('Amount (R)','amount','',{set:{inputMode:'decimal',required:true}}),field('What was it for?','category','',{options:[['','Choose'],...D.kinds.map(x=>[x,x])],set:{required:true}}),field('Date paid','date',D.today,{type:'date',set:{max:D.today,required:true}}),field('Paid to','supplier'),field('How','method','EFT',{options:['EFT','Cash','Card','Other'].map(x=>[x,x])}),field('Note','description','',{hint:'For example, the slip or invoice number. Keep the slip itself.'}),el('div',{className:'actions wide'},el('button',{className:'btn',textContent:'Save expense'})));
  f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.actions .btn'),async()=>{await api('admin/expense',{...values(f),key:k});await load();render(true);say('Expense saved')})};
  const wrong=new Set(D.expenses.map(x=>x.reverses));
  return[title('Expenses',btn('Back',()=>go('#money'),'alt')),f,el('section',{className:'panel'},el('h2',{textContent:'Your expenses'}),D.expenses.length?D.expenses.map(x=>el('div',{className:'task'},el('div',{className:'what'},el('strong',{textContent:`${R(x.delta)}, ${x.category}`}),el('small',{textContent:`${x.kind==='correction'?`Corrects no. ${x.no}: ${x.reason}`:`No. ${x.no}`}, ${day(x.date)}${x.supplier?', '+x.supplier:''}${x.description?', '+x.description:''}`})),x.kind==='expense'&&(wrong.has(x.id)?badge('Corrected',''):btn('Correct',async()=>{const v=reason(`Take out this ${R(x.amount)} expense? It stays on your records, with a correction next to it.`);if(v===null)return;await api('admin/unspend',{expense:x.id,reason:v});await load();render(true);say('Corrected')},'alt')))):empty('No expenses yet.'))]},

 reports(){
  const Y=D.settings.year_end%12+1,ym=D.today.slice(0,7),end=m=>date(shift(m,1)+'-01',-1),mon=m=>new Date(m+'-01T00:00').toLocaleDateString('en-ZA',{month:'long',year:'numeric'});
  const fy=+ym.slice(5)>=Y?+ym.slice(0,4):+ym.slice(0,4)-1,years=[fy,fy-1,fy-2].map(y=>{const a=`${y}-${String(Y).padStart(2,'0')}`,b=shift(a,11);return[`${a}-01|${end(b)}`,`Year ending ${mon(b)}`]}),all=[...Array.from({length:12},(_,i)=>{const m=shift(ym,-i);return[`${m}-01|${end(m)}`,mon(m)]}),...years];
  period??=all[0][0];const[a,z]=period.split('|'),within=d=>d>=a&&d<=z,P=D.payments.filter(p=>within(p.paid_on)),E=D.expenses.filter(e=>within(e.date)),I=D.invoices.filter(i=>within(i.date)),IN=sum(P,p=>p.delta),OUT=sum(E,e=>e.delta),sign=i=>i.kind==='invoice'?1:-1,vat=sum(I,i=>sign(i)*i.vat);
  const group=(L,k,v)=>Object.entries(L.reduce((o,x)=>{const n=k(x);o[n]=(o[n]||0)+v(x);return o},{})).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]),lines=(L,none)=>L.length?L.map(([t,v])=>el('div',{className:'sum'},el('span',{textContent:t}),el('span',{textContent:R(v)}))):[empty(none)],total=(t,v)=>el('div',{className:'sum total'},el('span',{textContent:t}),el('span',{textContent:R(v)}));
  const B=id=>D.bookings.find(b=>b.id===id),refunds=-sum(P.filter(p=>p.kind==='refund'||D.payments.find(o=>o.id===p.reverses)?.kind==='refund'),p=>p.delta),single=a.slice(0,7)===z.slice(0,7),label=all.find(x=>x[0]===period)?.[1]||'',closed=D.settings.closed_to>=z;
  const pick=el('select',{ariaLabel:'Period',onchange:e=>{period=e.target.value;render(true)}},all.map(([v,t])=>el('option',{value:v,textContent:t,selected:v===period})));
  return[title('Reports',btn('Back',()=>go('#money'),'alt')),el('div',{className:'tools'},pick,btn('Print or save as PDF',()=>print(),'alt')),el('p',{className:'printonly',textContent:`${D.settings.business}, ${label}`}),
   el('section',{className:'panel'},el('h2',{textContent:'Money in and out'}),el('h3',{textContent:'Money in'}),lines([...group(P.filter(p=>p.kind==='payment'||D.payments.find(o=>o.id===p.reverses)?.kind==='payment'),p=>{const b=B(p.booking_id);return b?cn(b):'Other'},p=>p.delta),...refunds?[['Refunds',-refunds]]:[]],'No payments in this period.'),total('Total money in',IN),
    el('h3',{textContent:'Money out'}),lines(group(E,e=>e.category,e=>e.delta),'No expenses in this period.'),total('Total money out',OUT),el('div',{className:'sum total big'},el('span',{textContent:'Left over'}),el('span',{textContent:R(IN-OUT)})),el('p',{className:'count',textContent:'This counts money on the day it was received or paid.'})),
   el('section',{className:'panel'},el('h2',{textContent:'Invoices'}),lines([['Invoices made',sum(I.filter(i=>i.kind==='invoice'),i=>i.amount)],['Credit notes',-sum(I.filter(i=>i.kind==='credit'),i=>i.amount)]].filter(x=>x[1]),'No invoices in this period.'),total('Total invoiced',sum(I,i=>sign(i)*i.amount)),vat?lines([['VAT included',vat]]):null,el('div',{className:'sum'},el('span',{textContent:'Customers owe you today'}),el('span',{textContent:R(sum(owing(),due))}))),
   el('section',{className:'panel'},el('h2',{textContent:'For your accountant'}),el('p',{textContent:'Two files that open in Excel or Google Sheets: all money in and out, and all invoices and credit notes, for the period you chose.'}),el('div',{className:'actions'},btn('Money in and out',()=>csv('money-'+a+'-to-'+z,ledger(P,E))),btn('Invoices',()=>csv('invoices-'+a+'-to-'+z,[['Date','Type','Number','Customer','For','Booking','Amount','VAT included','Cancels invoice','Reason'],...I.slice().reverse().map(i=>[i.date,i.kind==='invoice'?'Invoice':'Credit note',i.no,i.name,i.item,'HG'+(1000+i.booking_id),sign(i)*i.amount/100,sign(i)*i.vat/100,i.credits?D.invoices.find(x=>x.id===i.credits)?.no:'',i.reason])]),'alt'))),
   single&&z<D.today&&el('section',{className:'panel'},el('h2',{textContent:closed?'This month is closed':'Close this month'}),el('p',{textContent:closed?'Nothing can be added to it any more, so this report stays the same.':'Do this once everything is captured. After that nothing can be added to this month or any month before it, so your reports stay the same. You can’t undo it.'}),!closed&&btn('Close '+label,async()=>{if(!confirm(`Close ${label} and every month before it? You can’t undo this.`))return;await api('admin/close',{month:a.slice(0,7)});await load();render(true);say(label+' is closed')},'alt'))]}};
let teachThis='',period;
const shift=(m,n)=>{const[y,k]=m.split('-').map(Number),d=new Date(Date.UTC(y,k-1+n,1));return d.toISOString().slice(0,7)};
const ledger=(P,E)=>[['Date','Type','Number','Name','Details','Booking','How','Money in','Money out','Reason'],...[...P.map(p=>{const b=D.bookings.find(b=>b.id===p.booking_id);return[p.paid_on,{payment:'Payment received',refund:'Refund',correction:'Correction'}[p.kind],p.no,b.name,cn(b),ref(b),p.method,p.delta>0?p.delta/100:'',p.delta<0?-p.delta/100:'',p.reason]}),...E.map(e=>[e.date,e.kind==='expense'?'Expense':'Expense correction',e.no,e.supplier,[e.category,e.description].filter(Boolean).join(', '),'',e.method,e.delta<0?-e.delta/100:'',e.delta>0?e.delta/100:'',e.reason])].sort((a,b)=>a[0].localeCompare(b[0]))];
const saveFile=(name,text,type)=>{const a=el('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)};
const backup=async()=>{const d=await api('admin/backup');saveFile(`heavygear-backup-${D.today}.json`,JSON.stringify(d),'application/json');await load();render(true);say('Backup saved to your downloads')};
const backupCard=()=>D.bookings.length>0&&(!D.settings.backup_on||D.settings.backup_on<=date(D.today,-7))&&el('section',{className:'panel tip'},el('div',{className:'grow'},el('strong',{textContent:'Save your weekly backup'}),el('small',{textContent:'It takes one tap. Move the file to your Google Drive so it is safe if you lose this phone.'})),btn('Save a backup',backup,'alt'));
const owing=()=>D.bookings.filter(b=>['confirmed','completed'].includes(b.status)&&due(b)>0).sort((a,b)=>(a.training_date||'9').localeCompare(b.training_date||'9'));

// A cell that starts like a formula gets a quote mark, so a spreadsheet can't run it.
const csv=(name,rows)=>{const text='\ufeff'+rows.map(r=>r.map(v=>{let s=String(v??'');if(/^[=+\-@\t]/.test(s)&&!/^-?[\d.]+$/.test(s))s="'"+s;return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s}).join(',')).join('\r\n');saveFile(`heavygear-${name}-${D.today}.csv`,text,'text/csv')};

function setupCard(){const s=D.settings,L=[[!s.bank,'bank details'],[!s.address,'address'],[!s.instructor,'instructor’s name'],[!Object.keys(s.prices).length,'real prices'],[!s.days_set,'training days']].filter(x=>x[0]).map(x=>x[1]);
 return L.length>0&&el('section',{className:'panel tip'},el('div',{className:'grow'},el('strong',{textContent:'Finish setting up'}),el('small',{textContent:`Still to add: ${L.join(', ')}.`})),btn('Open Settings',()=>go('#settings'),'alt'))}

// ---- Phone alerts ----
const canPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;let sub,ready=false;
const worker=()=>navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready);
if(canPush){worker().then(r=>r.pushManager.getSubscription()).then(s=>{sub=s;ready=true;if(D&&['today','more'].includes(view))render(true)}).catch(()=>{});
 navigator.serviceWorker.addEventListener('message',async e=>{if(D&&e.data?.go){try{await load()}catch{return}go(e.data.go)}})}
function alertsCard(small){
 if(small&&(!ready||sub||localStorage.noAlerts))return null;
 const box=(t,s,...k)=>el('section',{className:'panel tip'},el('div',{className:'grow'},el('strong',{textContent:t}),el('small',{textContent:s})),el('div',{className:'actions'},k));
 if(!canPush)return box('Phone alerts','This browser can’t show alerts. Open the dashboard in Chrome on your phone.');
 if(sub)return box('Phone alerts are on','You hear about each new booking, and get a summary every morning at about 7.',btn('Send a test',async()=>{await api('admin/test');say('Test alert sent')},'alt'),btn('Turn off',async()=>{const u=sub.endpoint;await sub.unsubscribe();sub=null;await api('admin/device',{off:u});render(true)},'alt'));
 return box('Get alerts on this phone','Hear about each new booking straight away, and get a summary every morning at about 7.',btn('Turn on alerts',async()=>{
  if(await Notification.requestPermission()!=='granted')throw Error('Alerts are blocked. Allow notifications for this site in your browser’s settings, then try again.');
  const k=Uint8Array.from(atob(D.pushKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),r=await worker();let s;
  try{s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k})}catch{throw Error('This browser would not turn on alerts. Try Chrome on your phone.')}
  try{await api('admin/device',{sub:s.toJSON()})}catch(e){await s.unsubscribe();throw e}
  sub=s;render(true);await api('admin/test');say('Alerts are on')}),small&&btn('Not now',()=>{localStorage.noAlerts=1;render(true)},'alt'))}

function settings(){const s=D.settings,off=s.off.map(x=>[...x]),offList=el('div',{}),offA=el('input',{type:'date',min:D.today}),offB=el('input',{type:'date',min:D.today}),drawOff=()=>offList.replaceChildren(...off.length?off.map((x,i)=>el('div',{className:'row'},el('span',{className:'grow',textContent:x[0]===x[1]?day(x[0]):`${day(x[0])} to ${day(x[1])}`}),btn('Remove',()=>{off.splice(i,1);drawOff();say('Now press Save settings')},'alt'))):[empty('No closed dates.')]),price=c=>{const p=s.prices[c.id]||[],g=c.guess||[],i=(k,v,h)=>{const e=el('input',{name:`${k}-${c.id}`,value:v??'',placeholder:k==='lo'?'Lowest':'Highest',inputMode:'decimal'});e.setAttribute('aria-label',`${c.n}, ${k==='lo'?'lowest':'highest'} price`);return e};return el('div',{className:'price'},el('span',{textContent:c.n}),i('lo',p[0],g[0]),i('hi',p[1],g[1]),(e=>{e.setAttribute('aria-label',c.n+', renewal price');return e})(el('input',{name:'rn-'+c.id,value:s.renewals[c.id]??'',placeholder:'Renewal',inputMode:'decimal'})))},
 f=el('form',{className:'panel grid'},el('h2',{className:'wide',textContent:'On your invoices'}),field('Business name','business',s.business),field('Company registration number','reg',s.reg),field('Address','address',s.address),field('Email','email',s.email,{type:'email'}),
  field('Bank details','bank',s.bank,{area:4,wide:true,hint:'Bank, account name, account number and branch code.'}),field('Deposit (%)','deposit',s.deposit,{type:'number',set:{min:0,max:100}}),
  el('h2',{className:'wide',textContent:'Accounting'}),field('Your financial year ends in','year_end',String(s.year_end),{options:Array.from({length:12},(_,i)=>[String(i+1),new Date(2026,i,1).toLocaleDateString('en-ZA',{month:'long'})])}),field('VAT number','vat_no',s.vat_no,{set:{inputMode:'numeric'},hint:'Leave the VAT boxes empty until SARS has registered you.'}),field('Charge VAT from','vat_from',s.vat_from,{type:'date',hint:'Invoices from this date show VAT inside your price. Older invoices stay as they are.'}),field('VAT rate (%)','vat_rate',s.vat_rate,{type:'number',set:{min:1,max:30,step:'0.1'}}),
  el('h2',{className:'wide',textContent:'Online booking'}),el('fieldset',{className:'wide'},el('legend',{textContent:'Days you train'}),el('p',{textContent:'Customers can book the next 60 days on the days you tick.'}),el('div',{className:'ticks'},[['Monday',1],['Tuesday',2],['Wednesday',3],['Thursday',4],['Friday',5],['Saturday',6],['Sunday',0]].map(([t,v])=>el('label',{},el('input',{type:'checkbox',name:'days',value:v,checked:s.days.includes(v)}),t)),el('label',{},el('input',{type:'checkbox',name:'holidays',value:1,checked:s.holidays}),'Public holidays too'))),
  field('Training starts at','start',s.start,{type:'time',set:{required:true}}),field('Places in a class','class_size',s.class_size,{type:'number',set:{min:1,max:500},hint:'For each course on each day. Booking stops when a class is full.'}),field('Days’ notice you need','notice',s.notice,{type:'number',set:{min:1,max:30},hint:'2 means the first open date is the day after tomorrow.'}),
  el('fieldset',{className:'wide'},el('legend',{textContent:'Dates you are closed'}),el('p',{textContent:'Nobody can book these dates online. Bookings already made stay as they are.'}),offList,el('div',{className:'actions'},el('label',{},'From',offA),el('label',{},'To',offB),btn('Add these dates',()=>{const a=offA.value,z=offB.value||a;if(!a||z<a)throw Error('Choose a first date, and a last date that is not before it.');off.push([a,z]);offA.value=offB.value='';drawOff();say('Now press Save settings')},'alt'))),
  el('h2',{className:'wide',textContent:'On your website'}),field('WhatsApp number','whatsapp','+'+s.whatsapp,{type:'tel',set:{required:true}}),
  el('fieldset',{className:'wide'},el('legend',{textContent:'Course prices (R)'}),el('p',{textContent:'The boxes are your lowest price, your highest price and your renewal price. For one fixed price, fill in the first box only. Leave them empty to show our estimate.'}),el('div',{className:'prices'},D.courses.map(price))),
  el('h2',{className:'wide',textContent:'On your certificates'}),field('Instructor’s name','instructor',s.instructor),field('Certificates are valid for (months)','valid_months',s.valid_months,{type:'number',set:{min:0,max:120},hint:'Leave empty for no end date. This applies to certificates you create from now on.'}),el('h2',{className:'wide',textContent:'Accreditation'}),field('Accreditation number','accreditation',s.accreditation),field('Issued by','issuer',s.issuer,{options:[['','Choose'],['TETA','TETA'],['QCTO','QCTO']]}),
  el('fieldset',{className:'wide'},el('legend',{textContent:'Machines named on your accreditation letter'}),el('p',{textContent:'Tick a machine only if the letter names it. These machines show “Opening soon” with a waiting list until you do. Ticking them opens bookings, invoices and certificates.'}),el('div',{className:'ticks'},D.courses.filter(c=>c.regulated).map(c=>el('label',{},el('input',{type:'checkbox',name:'covers',value:c.id,checked:s.covers.includes(c.id)}),c.n)))),
  el('div',{className:'actions wide'},el('button',{className:'btn',textContent:'Save settings'})));
 f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.actions .btn'),async()=>{await api('admin/settings',{...values(f),covers:new FormData(f).getAll('covers'),days:new FormData(f).getAll('days'),off});await load();say('Settings saved')})};
 drawOff();return[el('div',{className:'tools'},btn('Back',()=>go('#more'),'alt'),el('h1',{textContent:'Settings'})),f]}

// ---- One booking ----
function edit(b){
 const again=async id=>{await load();if(id&&id!==b.id)go('#b'+id);else render(true)};
 const f=el('form',{className:'panel grid'},el('h2',{className:'wide',textContent:'Booking details'}),
  field('Full name','name',b.name,{set:{required:true}}),field('WhatsApp number','phone',b.phone?'+'+b.phone:'',{type:'tel',set:{required:true}}),field('Town','town',b.town),
  field('Machine','course_id',b.course_id||'',{options:[['','Not chosen yet'],...D.courses.map(c=>[c.id,c.n+(shut(c.id)?' (waiting list)':'')])]}),field('Status','status',b.status,{options:Object.entries(names)}),
  field('Course price (R)','total',b.total!=null?b.total/100:'',{set:{inputMode:'decimal'}}),
  field('Training date','training_date',b.training_date,{type:'date',hint:' '}),field('Start time','training_time',b.training_time,{type:'time'}),field('Training completed on','completed_on',b.completed_on,{type:'date',set:{max:D.today}}),field('Type','kind',b.kind||'training',{options:[['training','New training'],['renewal','Certificate renewal']]}),b.cert_no&&field('Certificate valid until','cert_expires',b.cert_expires,{type:'date',hint:'Leave empty for no end date.'}),
  field('Follow up on','follow_up',b.follow_up,{type:'date',hint:'Puts them on your to-do list that day.'}),field(b.has_id?'Replace ID or passport number':'ID or passport number','id_number','',{hint:b.has_id?'One is saved. Leave this empty to keep it.':'',set:{autocomplete:'off'}}),field('Private notes','notes',b.notes,{area:3,wide:true}),
  el('div',{className:'actions wide'},el('button',{className:'btn',textContent:b.id?'Save changes':'Save booking'})));
 const places=()=>{const v=values(f),h=f.elements.training_date.parentNode.querySelector('small'),n=D.bookings.filter(x=>x.id!==b.id&&holds(x)&&x.training_date===v.training_date&&x.course_id===v.course_id).length;h.textContent=!v.training_date||!v.course_id?'':n>=D.settings.class_size?`This class is full: ${n} already booked.`:n?`${plural(n,'other person','other people')} booked that day.`:'Nobody else is booked that day.'};
 f.addEventListener('change',places);places();
 const priceHint=()=>{const c=f.elements.course_id.value,p=D.settings.prices[c]||course(c)?.guess;f.elements.total.placeholder=p?(D.settings.prices[c]?'Your price ':'Estimate ')+p[0]:''};f.elements.course_id.addEventListener('change',priceHint);priceHint();
 f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.actions .btn'),async()=>{const r=await api('admin/save',{...values(f),id:b.id,version:b.version});await again(r.id);say('Saved')})};
 if(!b.id)return[title('New booking',btn('Cancel',()=>history.length>1?history.back():go('#today'),'alt')),f];
 const info=[['Came from',from[b.source]],['Received',day(b.created_at)],['Preferred date',b.preferred],['Experience',b.experience],['Question',b.question]].filter(x=>x[1]);
 const show=b.has_id&&btn('Show ID number',async()=>{const d=await api('admin/idnumber',{id:b.id});show.replaceWith(el('p',{className:'idno',textContent:'ID or passport: '+d.id_number}))},'alt');
 const ks=fits(b),others=D.bookings.filter(x=>x.phone===b.phone&&x.id!==b.id);
 const past=el('div',{},empty('Loading…'));api('admin/history',{id:b.id}).then(d=>past.replaceChildren(...d.events.length?d.events.map(e=>el('div',{className:'event'},el('span',{textContent:e.what}),el('small',{textContent:new Date(e.at).toLocaleString('en-ZA',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}))):[empty('No history yet.')]),()=>past.replaceChildren(empty('The history could not be loaded.')));
 const d=due(b),pay=(()=>{const p=el('form',{className:'grid'},field('Amount (R)','amount','',{set:{inputMode:'decimal',required:true,placeholder:deposit(b)&&!b.paid?`Deposit ${deposit(b)/100}`:d?`Balance ${d/100}`:''}}),field('Date paid','paid_on',D.today,{type:'date',set:{max:D.today}}),field('How','method','EFT',{options:['EFT','Cash','Card','Other'].map(x=>[x,x])}),el('div',{className:'actions wide'},el('button',{className:'btn',textContent:'Record payment'})));
  const k=once();p.onsubmit=e=>{e.preventDefault();act(p.querySelector('.btn'),async()=>{await api('admin/pay',{...values(p),id:b.id,key:k});await again();say('Payment recorded')})};
  const X=D.payments.filter(x=>x.booking_id===b.id),wrong=new Set(X.map(x=>x.reverses)),kind={payment:'Payment, receipt',refund:'Refund',correction:'Correction'};
  const list=X.map(x=>el('div',{className:'task'},el('div',{className:'what'},el('strong',{textContent:R(x.delta)}),el('small',{textContent:`${kind[x.kind]}${x.no?' '+x.no:''}, ${day(x.paid_on)}, ${x.method}${x.reason?'. '+x.reason:''}`})),x.kind!=='correction'&&el('div',{className:'actions'},wrong.has(x.id)?badge('Corrected',''):[el('a',{className:'btn alt',href:link(x.token),target:'_blank',textContent:x.kind==='payment'?'Receipt':'Open'}),el('a',{className:'btn alt',href:`https://wa.me/${b.phone}?text=${encodeURIComponent(`Hi ${first(b)}, here is your HeavyGear ${x.kind==='payment'?'receipt':'refund note'}: ${link(x.token)}`)}`,target:'_blank',rel:'noopener',textContent:'Send'}),btn('Correct',async()=>{const v=reason(`Take out this ${R(x.amount)} ${x.kind}? Use this only if you typed it wrong. It stays on your records, with a correction next to it.`);if(v===null)return;await api('admin/correct',{payment:x.id,reason:v});await again();say('Corrected')},'alt')])));
  const back=el('form',{className:'grid'},field('Refund (R)','amount','',{set:{inputMode:'decimal',required:true,placeholder:`Up to ${b.paid/100}`}}),field('Date','paid_on',D.today,{type:'date',set:{max:D.today}}),field('How','method','EFT',{options:['EFT','Cash','Card','Other'].map(x=>[x,x])}),field('Reason','reason','',{set:{required:true}}),el('div',{className:'actions wide'},el('button',{className:'btn alt',textContent:'Record refund'}))),k2=once();
  back.onsubmit=e=>{e.preventDefault();act(back.querySelector('.btn'),async()=>{await api('admin/refund',{...values(back),id:b.id,key:k2});await again();say('Refund recorded')})};
  return el('section',{className:'panel'},el('h2',{textContent:'Payments'}),b.total==null&&!X.length?empty('Save the course price first.'):[el('p',{textContent:b.status==='cancelled'?`Cancelled. ${R(b.paid)} paid and not refunded.`:d?`${R(b.paid)} paid, ${R(d)} still due.`:`Paid in full, ${R(b.paid)}.`}),list,d>0&&!shut(b.course_id)&&p,b.paid>0&&el('details',{},el('summary',{textContent:'Give money back'}),back)])})();
 const doc=(t,no,tok,name,k,make,why)=>el('section',{className:'panel'},el('h2',{textContent:t}),tok?[el('p',{textContent:`${t} no. ${no}`}),el('div',{className:'actions'},el('a',{className:'btn',href:link(tok),target:'_blank',textContent:'Open'}),k)]:[el('p',{textContent:why}),btn(make,async()=>{await api('admin/'+name,{id:b.id});await again()})]);
 const sendInv=el('a',{className:'btn alt',href:`https://wa.me/${b.phone}?text=${encodeURIComponent(`Hi ${first(b)}, here is your HeavyGear invoice: ${b.invoice_token?link(b.invoice_token):''}`)}`,target:'_blank',rel:'noopener',textContent:'Send on WhatsApp'}),voidInv=btn('Cancel invoice',async()=>{const v=reason(`Cancel invoice ${b.invoice_no}? A credit note is made and both stay on your records. You can then change the price and make a new invoice.`);if(v===null)return;await api('admin/credit',{id:b.id,reason:v});await again();say('Invoice cancelled')},'alt');
 return[title(`${b.name}, ${ref(b)}`,btn('Back',()=>history.length>1?history.back():go('#bookings'),'alt')),
  el('section',{className:'panel'},el('div',{className:'split'},el('h2',{textContent:'Send a WhatsApp message'}),waiting(b)?badge('Waiting','waiting'):badge(names[b.status],b.status)),el('div',{className:'actions'},asked(b)&&b.training_date>=D.today&&yes(b),ks.map((k,i)=>wa(b,k,texts[k][0],i||asked(b)?'alt':'')),wa(b,'','Open chat','alt'),b.status==='new'&&touch(b,'contacted','Mark as contacted'))),
  el('section',{className:'panel'},el('dl',{},info.map(([a,v])=>el('div',{},el('dt',{textContent:a}),el('dd',{textContent:v})))),el('div',{className:'actions'},b.book_token&&el('a',{className:'btn alt',href:page(b),target:'_blank',textContent:'See the customer’s page'}),show)),f,
  el('div',{className:'pair'},pay,el('div',{},doc('Invoice',b.invoice_no,b.invoice_token,'invoice',[sendInv,voidInv],'Create invoice','Save the course and price first. The invoice shows payments as you record them.'),
   doc('Certificate',b.cert_no,b.cert_token,'certificate',b.cert_token&&wa(b,'done','Send on WhatsApp','alt'),'Create certificate',shut(b.course_id)?'This course opens once your accreditation covers it. Fill in the accreditation part of Settings first.':'Available once the training is marked as completed.'))),
  el('div',{className:'pair'},el('section',{className:'panel'},el('div',{className:'tools'},el('h2',{textContent:'Other courses'}),btn('Book another',()=>go('#again-'+b.id),'alt')),others.length?others.map(row):empty('This is their only booking.')),el('section',{className:'panel'},el('h2',{textContent:'History'}),past)),
  el('p',{className:'end'},!b.cert_no&&!D.payments.some(x=>x.booking_id===b.id)&&!D.invoices.some(x=>x.booking_id===b.id)&&btn('Delete this booking',async()=>{if(confirm(`Delete ${b.name}’s booking? This can’t be undone.`)){await api('admin/remove',{id:b.id});await load();location.replace('#bookings');say('Deleted')}},'danger'))]}

// ---- Moving around: each view has its own address, so the phone's back button works ----
function render(stay){
 if(!D)return;$('#nav').hidden=false;const h=location.hash.slice(1),blank={status:'new',kind:'training',source:'manual',paid:0,name:'',training_time:'',town:'',notes:''};let m,out;
 view=h.split('-')[0];
 if(m=/^b(\d+)$/.exec(h)){const b=D.bookings.find(b=>b.id===+m[1]);if(!b)return location.replace('#bookings');view='booking';out=edit(b)}
 else if(m=/^again-(\d+)$/.exec(h)){const b=D.bookings.find(b=>b.id===+m[1]);out=edit({...blank,...b&&{name:b.name,phone:b.phone,town:b.town}})}
 else if(m=/^new(?:-(\d{4}-\d\d-\d\d))?$/.exec(h))out=edit({...blank,training_date:m[1]});
 else{if(m=/^bookings-(\w+)$/.exec(h)){filter=m[1];find='';history.replaceState(null,'','#bookings')}if(!Object.hasOwn(views,view))view='today';out=views[view]()}
 const tab={booking:'bookings',again:'bookings',new:'bookings',waiting:'more',settings:'more',certificates:'more',answers:'more',reports:'money',expenses:'money'}[view]||view;
 for(const a of $('#nav').children)a.toggleAttribute('aria-current',a.hash==='#'+tab);
 app.replaceChildren(...[out].flat().filter(Boolean));if(stay!==true)scrollTo(0,0)}
addEventListener('hashchange',()=>render());
// Fetches fresh bookings when the owner comes back to the app, unless they are filling something in.
document.addEventListener('visibilitychange',async()=>{if(document.hidden||!D||Date.now()-seen<2e4||!['today','bookings','calendar','money','waiting'].includes(view)||document.activeElement?.matches('input,select,textarea'))return;const top=Math.max(0,...D.bookings.map(b=>b.id));try{await load();render(true);const n=D.bookings.filter(b=>b.id>top).length;if(n)say(plural(n,'new booking'))}catch{}});
const setup=/^#setup=([\w-]{20,})$/.exec(location.hash);
if(setup)door(setup[1]);else load().then(()=>render(),e=>{if(D===undefined)app.replaceChildren(el('p',{textContent:e.message}))});
