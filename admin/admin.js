const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.flat().filter(x=>x!=null&&x!==false&&x!==''));return e};
const $=s=>document.querySelector(s),app=$('#app');
let D,filter='open',find='';
const R=c=>'R '+(c/100).toLocaleString('en-US',{minimumFractionDigits:c%100?2:0});
const day=s=>s?new Date(s.length===10?s+'T00:00':s).toLocaleDateString('en-ZA',{day:'numeric',month:'short',year:'numeric'}):'';
const names={new:'New lead',contacted:'Contacted',confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled'};
const from={gearbot:'GearBot',form:'Website form',whatsapp:'WhatsApp bot',manual:'Added by you'};
const course=id=>D.courses.find(c=>c.id===id),cn=b=>course(b.course_id)?.n||'No machine yet';
const say=(t,bad)=>{const x=$('#toast');x.textContent=t;x.className=bad?'bad':'';x.hidden=false;clearTimeout(say.t);say.t=setTimeout(()=>x.hidden=true,bad?8000:3500)};
const api=async(path,b={})=>{let r,d;try{r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});d=await r.json()}catch{throw Error('We can’t connect right now. Check your internet and try again.')}
 if(r.status===401&&path!=='login'){door();throw Error(d.error)}if(!r.ok)throw Error(d.error);return d};
const act=async(btn,f)=>{btn.disabled=true;try{await f()}catch(e){say(e.message,true)}finally{btn.disabled=false}};
const load=async()=>{D=await api('admin/data')};
const btn=(t,f,c='')=>{const b=el('button',{type:'button',className:'btn '+c,textContent:t});b.onclick=()=>act(b,f);return b};
const field=(label,name,value='',p={})=>{const i=p.options?el('select',{name},p.options.map(([v,t])=>el('option',{value:v,textContent:t,selected:v===value}))):el(p.area?'textarea':'input',{name,value:value??'',...p.area?{rows:p.area}:{type:p.type||'text'},...p.set});return el('label',{className:p.wide?'wide':''},label,i,p.hint&&el('small',{textContent:p.hint}))};
const values=f=>Object.fromEntries(new FormData(f));
const badge=(t,c)=>el('span',{className:'badge '+c,textContent:t});

function door(setup){D=null;$('#nav').hidden=true;
 const f=el('form',{className:'panel door'},el('h1',{textContent:setup?'Choose your password':'Sign in'}),setup&&el('p',{textContent:'You will use this password to open the dashboard. Use at least 10 characters, and don’t share it.'}),
  field('Password','password','',{type:'password',set:{required:true,minLength:setup?10:1,autocomplete:setup?'new-password':'current-password'}}),setup&&field('Type it again','again','',{type:'password',set:{required:true,autocomplete:'new-password'}}),el('button',{className:'btn',textContent:setup?'Save and open dashboard':'Sign in'}));
 f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.btn'),async()=>{const v=values(f);if(setup&&v.password!==v.again)throw Error('The two passwords don’t match.');
  await api(setup?'setup':'login',{password:v.password,token:setup});history.replaceState(null,'',location.pathname);await load();home()})};
 app.replaceChildren(f)}

const row=b=>{const due=(b.total||0)-b.paid,r=el('button',{type:'button',className:'row',onclick:()=>edit(b)},el('span',{className:'grow'},el('strong',{textContent:b.name}),el('small',{textContent:`HG${1000+b.id}, ${cn(b)}${b.town?', '+b.town:''}`})),
 el('span',{className:'money'},b.total!=null?R(b.total):'',b.total!=null&&el('small',{textContent:due?`${R(due)} due`:'Paid in full'})),badge(names[b.status],b.status));return r};
function home(){
 $('#nav').hidden=false;const B=D.bookings,live=B.filter(b=>['confirmed','completed'].includes(b.status));
 const tile=(t,v,c)=>el('div',{className:'tile '+c},el('span',{textContent:t}),el('strong',{textContent:v}));
 const next=B.filter(b=>b.status==='confirmed'&&b.training_date>=D.today).sort((a,b)=>(a.training_date+a.training_time).localeCompare(b.training_date+b.training_time)).slice(0,6);
 const pays=D.payments.slice(0,6).map(p=>({p,b:B.find(b=>b.id===p.booking_id)}));
 const list=el('div',{className:'rows'}),draw=()=>{const s=find.toLowerCase(),L=B.filter(b=>(filter==='all'||(filter==='open'?['new','contacted','confirmed'].includes(b.status):b.status===filter))&&(!s||[b.name,b.phone,'hg'+(1000+b.id),cn(b),b.town].join(' ').toLowerCase().includes(s)));
  list.replaceChildren(...L.length?L.map(row):[el('p',{className:'empty',textContent:B.length?'No bookings match.':'No bookings yet. They will appear here when someone books with GearBot or sends the website form.'})])};
 const pick=el('select',{ariaLabel:'Show',onchange:e=>{filter=e.target.value;draw()}},[['open','Open bookings'],['all','All bookings'],...Object.entries(names)].map(([v,t])=>el('option',{value:v,textContent:t,selected:v===filter})));
 app.replaceChildren(el('div',{className:'tiles'},tile('New leads',B.filter(b=>b.status==='new').length,'t1'),tile('Bookings confirmed',B.filter(b=>b.status==='confirmed').length,'t2'),tile('Payments received',R(D.payments.reduce((a,p)=>a+p.amount,0)),'t3'),tile('Balance due',R(live.reduce((a,b)=>a+Math.max(0,(b.total||0)-b.paid),0)),'t3')),
  el('div',{className:'pair'},el('section',{className:'panel'},el('h2',{textContent:'Upcoming schedule'}),next.length?next.map(b=>el('button',{type:'button',className:'row',onclick:()=>edit(b)},el('span',{className:'grow'},el('strong',{textContent:cn(b)+' training'}),el('small',{textContent:b.name})),el('span',{className:'money'},day(b.training_date),b.training_time&&el('small',{textContent:b.training_time})))):el('p',{className:'empty',textContent:'No confirmed training dates.'})),
   el('section',{className:'panel'},el('h2',{textContent:'Recent payments'}),pays.length?pays.map(({p,b})=>el('button',{type:'button',className:'row',onclick:()=>edit(b)},el('span',{className:'grow'},el('strong',{textContent:b.name}),el('small',{textContent:day(p.paid_on)})),el('span',{className:'money',textContent:R(p.amount)}),b.paid>=b.total?badge('Paid','completed'):badge('Part paid','confirmed'))):el('p',{className:'empty',textContent:'No payments recorded.'}))),
  el('section',{className:'panel'},el('div',{className:'tools'},el('h2',{textContent:'Bookings'}),el('input',{type:'search',placeholder:'Search name, number or reference',ariaLabel:'Search bookings',value:find,oninput:e=>{find=e.target.value;draw()}}),pick,btn('Add booking',()=>edit({status:'new',source:'manual',paid:0}))),list));draw();scrollTo(0,0)}

const link=t=>`${location.origin}/document.html#${t}`;
function edit(b){
 const again=async()=>{await load();edit(D.bookings.find(x=>x.id===b.id))},wa=t=>`https://wa.me/${b.phone}${t?'?text='+encodeURIComponent(t):''}`,first=(b.name||'').split(' ')[0];
 const f=el('form',{className:'panel grid'},el('h2',{className:'wide',textContent:'Booking details'}),
  field('Full name','name',b.name,{set:{required:true}}),field('WhatsApp number','phone',b.phone?'+'+b.phone:'',{type:'tel',set:{required:true}}),field('Town','town',b.town),
  field('Machine','course_id',b.course_id||'',{options:[['','Not chosen yet'],...D.courses.map(c=>[c.id,c.n])]}),field('Status','status',b.status,{options:Object.entries(names)}),
  field('Course price (R)','total',b.total!=null?b.total/100:'',{set:{inputMode:'decimal'}}),
  field('Training date','training_date',b.training_date,{type:'date'}),field('Start time','training_time',b.training_time,{type:'time'}),field('Training completed on','completed_on',b.completed_on,{type:'date',set:{max:D.today}}),
  field(b.has_id?'Replace ID or passport number':'ID or passport number','id_number','',{hint:b.has_id?'One is saved. Leave this empty to keep it.':'',set:{autocomplete:'off'}}),field('Private notes','notes',b.notes,{area:3,wide:true}),
  el('div',{className:'actions wide'},el('button',{className:'btn',textContent:b.id?'Save changes':'Save booking'})));
 f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.actions .btn'),async()=>{const r=await api('admin/save',{...values(f),id:b.id});b.id=r.id;await again();say('Saved')})};
 const info=b.id&&[['Came from',from[b.source]],['Received',day(b.created_at)],['Preferred date',b.preferred],['Experience',b.experience],['Question',b.question]].filter(x=>x[1]);
 const show=b.has_id&&btn('Show ID number',async()=>{const d=await api('admin/idnumber',{id:b.id});show.replaceWith(el('p',{className:'idno',textContent:'ID or passport: '+d.id_number}))},'alt');
 const pay=b.id&&(()=>{const due=(b.total||0)-b.paid,p=el('form',{className:'grid'},field('Amount (R)','amount','',{set:{inputMode:'decimal',required:true}}),field('Date paid','paid_on',D.today,{type:'date',set:{max:D.today}}),field('How','method','EFT',{options:['EFT','Cash','Card','Other'].map(x=>[x,x])}),el('div',{className:'actions wide'},el('button',{className:'btn',textContent:'Record payment'})));
  p.onsubmit=e=>{e.preventDefault();act(p.querySelector('.btn'),async()=>{await api('admin/pay',{...values(p),id:b.id});await again();say('Payment recorded')})};
  const list=D.payments.filter(x=>x.booking_id===b.id).map(x=>el('div',{className:'row'},el('span',{className:'grow'},el('strong',{textContent:R(x.amount)}),el('small',{textContent:`${day(x.paid_on)}, ${x.method}`})),btn('Remove',async()=>{if(confirm(`Remove this ${R(x.amount)} payment?`)){await api('admin/unpay',{payment:x.id});await again()}},'alt')));
  return el('section',{className:'panel'},el('h2',{textContent:'Payments'}),b.total==null?el('p',{className:'empty',textContent:'Save the course price first.'}):[el('p',{textContent:due?`${R(b.paid)} paid, ${R(due)} still due.`:`Paid in full, ${R(b.paid)}.`}),list,due>0&&p])})();
 const doc=(title,no,tok,name,text,make,why)=>el('section',{className:'panel'},el('h2',{textContent:title}),tok?[el('p',{textContent:`${title} no. ${no}`}),el('div',{className:'actions'},el('a',{className:'btn',href:link(tok),target:'_blank',textContent:'Open'}),el('a',{className:'btn alt',href:wa(text+link(tok)),target:'_blank',rel:'noopener',textContent:'Send on WhatsApp'}))]:[el('p',{textContent:why}),btn(make,async()=>{await api('admin/'+name,{id:b.id});await again()})]);
 app.replaceChildren(el('div',{className:'tools'},btn('Back',async()=>{await load();home()},'alt'),el('h1',{textContent:b.id?`${b.name}, HG${1000+b.id}`:'New booking'}),b.id&&el('a',{className:'btn alt',href:wa(),target:'_blank',rel:'noopener',textContent:'WhatsApp customer'})),
  info&&(info.length||show)&&el('section',{className:'panel'},el('dl',{},info.map(([a,v])=>el('div',{},el('dt',{textContent:a}),el('dd',{textContent:v})))),show),f,
  b.id&&el('div',{className:'pair'},pay,el('div',{},doc('Invoice',b.invoice_no,b.invoice_token,'invoice',`Hi ${first}, here is your HeavyGear invoice: `,'Create invoice','Save the course and price first. The invoice shows payments as you record them.'),
   doc('Certificate',b.cert_no,b.cert_token,'certificate',`Congratulations ${first}! Here is your HeavyGear certificate: `,'Create certificate',course(b.course_id)?.regulated&&!(D.settings.accreditation&&D.settings.issuer&&D.settings.covers.includes(b.course_id))?'This course opens once your accreditation covers it. Fill in the accreditation part of Settings first.':'Available once the training is marked as completed.'))),
  b.id&&el('p',{className:'end'},btn('Delete this booking',async()=>{if(confirm(`Delete ${b.name}, with their payments, invoice and certificate? This can’t be undone.`)){await api('admin/remove',{id:b.id});await load();home();say('Deleted')}},'danger')));scrollTo(0,0)}

function settings(){const s=D.settings,price=c=>{const p=s.prices[c.id]||[],g=c.guess||[],i=(k,v,h)=>{const e=el('input',{name:`${k}-${c.id}`,value:v??'',placeholder:h?`Estimate ${h}`:'',inputMode:'decimal'});e.setAttribute('aria-label',`${c.n}, ${k==='lo'?'lowest':'highest'} price`);return e};return el('div',{className:'price'},el('span',{textContent:c.n}),i('lo',p[0],g[0]),i('hi',p[1],g[1]))},
 f=el('form',{className:'panel grid'},el('h2',{className:'wide',textContent:'On your invoices'}),field('Business name','business',s.business),field('Company registration number','reg',s.reg),field('Address','address',s.address),field('Email','email',s.email,{type:'email'}),
  field('Bank details','bank',s.bank,{area:4,wide:true,hint:'Bank, account name, account number and branch code.'}),field('Deposit (%)','deposit',s.deposit,{type:'number',set:{min:0,max:100}}),
  el('h2',{className:'wide',textContent:'On your website'}),field('WhatsApp number','whatsapp','+'+s.whatsapp,{type:'tel',set:{required:true}}),
  el('fieldset',{className:'wide'},el('legend',{textContent:'Course prices (R)'}),el('p',{textContent:'Enter your lowest and highest price. For one fixed price, fill in the first box only. Leave both empty to show our estimate.'}),el('div',{className:'prices'},D.courses.map(price))),
  el('h2',{className:'wide',textContent:'On your certificates'}),field('Instructor’s name','instructor',s.instructor),el('h2',{className:'wide',textContent:'Accreditation'}),field('Accreditation number','accreditation',s.accreditation),field('Issued by','issuer',s.issuer,{options:[['','Choose'],['TETA','TETA'],['QCTO','QCTO']]}),
  el('fieldset',{className:'wide'},el('legend',{textContent:'Machines named on your accreditation letter'}),el('p',{textContent:'Tick a machine only if the letter names it. These machines show “Opening soon” with a waiting list until you do. Ticking them opens bookings, invoices and certificates.'}),el('div',{className:'ticks'},D.courses.filter(c=>c.regulated).map(c=>el('label',{},el('input',{type:'checkbox',name:'covers',value:c.id,checked:s.covers.includes(c.id)}),c.n)))),
  el('div',{className:'actions wide'},el('button',{className:'btn',textContent:'Save settings'})));
 f.onsubmit=e=>{e.preventDefault();act(f.querySelector('.actions .btn'),async()=>{await api('admin/settings',{...values(f),covers:new FormData(f).getAll('covers')});await load();say('Settings saved')})};
 app.replaceChildren(el('div',{className:'tools'},btn('Back',home,'alt'),el('h1',{textContent:'Settings'})),f);scrollTo(0,0)}

$('#nav').onclick=async e=>{const g=e.target.dataset.go;if(!g)return;try{if(g==='out'){await api('logout');door()}else{await load();g==='home'?home():settings()}}catch(x){say(x.message,true)}};
const setup=/^#setup=([\w-]{20,})$/.exec(location.hash);
if(setup)door(setup[1]);else load().then(home,e=>{if(D===undefined)app.replaceChildren(el('p',{textContent:e.message}))});
