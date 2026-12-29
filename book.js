// The booking page and the customer's own "follow your booking" page.
{
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.flat().filter(x=>x!=null&&x!==false&&x!==''));return e};
const $=s=>document.querySelector(s),post=async(path,b)=>{let r,d;try{r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(25e3)});d=await r.json()}catch{throw Error('We can’t connect right now. Check your internet and try again. You won’t be booked twice.')}if(!r.ok)throw Object.assign(Error(d.error),{status:r.status});return d};
const when=(s,o)=>new Date(s+'T12:00').toLocaleDateString('en-ZA',o||{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const chips=(list,name='date')=>{const chip=x=>el('label',{className:'date'},el('input',{type:'radio',name,value:x.date,required:true}),el('span',{},el('b',{textContent:when(x.date,{weekday:'short',day:'numeric',month:'short'})}),x.left<4&&el('small',{textContent:x.left===1?'1 place left':`${x.left} places left`}))),
 grid=el('div',{className:'dates'},list.slice(0,9).map(chip)),more=list.length>9&&el('button',{type:'button',className:'btn alt',textContent:'Show more dates',onclick:()=>{const extra=list.slice(9).map(chip);grid.append(...extra);more.remove();extra[0].querySelector('input').focus()}});return[grid,more||'']};
const f=$('#book');
if(f){
 const key=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g,'-').replace(/\//g,'_'),course=$('#b-course'),box=$('#b-dates'),facts=$('#b-price'),go=f.querySelector('.btn'),msg=$('#b-msg'),kind=$('#b-kind');let n=0;
 const problem=t=>{msg.textContent=t;msg.hidden=!t};
 const label=()=>go.textContent=f.dataset.wait?'Join the waiting list':'Book this date';
 const dates=async()=>{
  const id=course.value,mine=++n;facts.textContent='';delete f.dataset.wait;label();problem('');
  if(!id)return box.replaceChildren(el('p',{textContent:'Choose a machine to see the dates.'}));
  box.replaceChildren(el('p',{textContent:'Finding dates…'}));let d;
  try{d=await post('slots',{course:id})}catch(e){if(mine===n)box.replaceChildren(el('p',{textContent:e.message}),el('button',{type:'button',className:'btn alt',textContent:'Try again',onclick:dates}));return}
  if(mine!==n)return;
  const cost=()=>facts.textContent=kind.value==='renewal'?d.renewal?`Renewal price: ${d.renewal}`:'We confirm the renewal price on WhatsApp':`${d.fixed?'Price':'Estimated price'}: ${d.price}`;kind.onchange=cost;cost();
  if(d.waiting){f.dataset.wait=1;label();return box.replaceChildren(el('p',{textContent:'This course opens soon. Leave your details to join the waiting list, and we will message you when bookings open.'}))}
  const ask=el('p',{className:'small'},'No date that suits you? ',el('a',{href:'contact.html?machine='+id,textContent:'Ask us for another one'}),'.');
  if(!d.dates.length)return box.replaceChildren(el('p',{textContent:'There are no open dates right now.'}),ask);
  box.replaceChildren(el('p',{textContent:`Training starts at ${d.start}${d.address?`, at ${d.address}`:''}.`}),...chips(d.dates),ask)};
 const query=new URLSearchParams(location.search),want=query.get('machine'),renews=/^#renew=([\w-]+)$/.exec(location.hash)?.[1];if(renews||query.has('renewal'))kind.value='renewal';
 if(renews)post('certificate',{t:renews}).then(c=>{$('#b-name').value=c.name;$('#b-exp').value='Experienced operator'}).catch(()=>{});
 if([...course.options].some(o=>o.value===want))course.value=want;
 course.onchange=dates;dates();
 f.onsubmit=async e=>{e.preventDefault();if(go.disabled)return;
  const v=Object.fromEntries(new FormData(f));if(!f.dataset.wait&&!v.date)return problem('Choose a date first.');
  problem('');go.disabled=true;go.textContent='Sending';
  try{const r=await post('book',{...v,agree:$('#b-agree').checked,key,renews});location.href='booking.html#'+r.token}
  catch(x){go.disabled=false;label();if(x.status===409)await dates();problem(x.message)}};
}
const look=$('#find');
if(look){
 const box=$('#found'),msg=$('#r-msg'),show=c=>{
  look.hidden=true;box.hidden=false;const line=(a,b)=>b&&el('div',{},el('dt',{textContent:a}),el('dd',{textContent:b}));
  const[say,can]=c.newer?[`This certificate was renewed. Your new one is number ${c.newer}.`]:c.busy?['You already have a renewal booked for this certificate.']:c.waiting?['Renewals for this machine are not open yet. Join the waiting list, and we will message you when they open.','Join the waiting list']:c.over?['Your certificate has ended. You can book a renewal now.','Choose a renewal date']:['Your certificate is valid.','Choose a renewal date'];
  box.replaceChildren(el('p',{textContent:`Hi ${c.name.split(' ')[0]}. ${say}`}),el('dl',{className:'mine'},line('Certificate no.',c.no),line('Course',c.n+' training'),line('Completed',when(c.date)),line(c.over?'Ended on':'Valid until',c.expires&&when(c.expires))),
   el('div',{className:'row'},can&&el('a',{className:'btn',href:`book.html?machine=${c.course}#renew=${c.t}`,textContent:can}),el('a',{className:'btn alt',href:'document.html#'+c.t,textContent:'Open my certificate'})))};
 const problem=e=>{msg.textContent=e.message;msg.hidden=false};
 look.onsubmit=async e=>{e.preventDefault();const b=look.querySelector('.btn');b.disabled=true;msg.hidden=true;try{show(await post('certificate',Object.fromEntries(new FormData(look))))}catch(x){problem(x)}b.disabled=false};
 if(location.hash.length>20)post('certificate',{t:location.hash.slice(1)}).then(show,problem);
}
const own=$('#booking');
if(own){
 const wa=(d,t)=>`https://wa.me/${d.whatsapp}?text=${encodeURIComponent(t)}`,R=c=>'R'+(c/100).toLocaleString('en-US',{minimumFractionDigits:c%100?2:0});
 const open=async()=>{
  const t=location.hash.slice(1);let d;
  try{d=t?await post('booking',{t}):null;if(!d)throw Error('This link is not complete. Open the full link from your booking.')}catch(e){return own.replaceChildren(el('h1',{textContent:'We can’t show your booking'}),el('p',{textContent:e.message}),el('a',{className:'btn',href:'contact.html',textContent:'Contact us'}))}
  draw(d,t)};
 const draw=(d,t,news)=>{
  const course=d.course?d.course+(d.kind==='renewal'?' certificate renewal':' training'):'Training',dated=!!d.date,owe=d.total!=null&&d.paid!=null?d.total-d.paid:0;
  const[head,say]={waiting:['You are on the waiting list','We will message you on WhatsApp when bookings open for this course.'],
   new:dated?['We are holding your place','We will confirm your date and price on WhatsApp. You don’t pay anything before that.']:['We have your request','We will contact you on WhatsApp to arrange a date.'],
   confirmed:['Your place is confirmed','Bring your ID or passport on the day.'],completed:['Training completed','Well done! Thank you for training with HeavyGear.'],cancelled:['This booking is cancelled','You can book again at any time. If you have paid, we will contact you about your money.']}[d.status==='contacted'?'new':d.status];
  const line=(a,b)=>b&&el('div',{},el('dt',{textContent:a}),el('dd',{textContent:b}));
  own.replaceChildren(...[news&&el('p',{className:'good',role:'status',textContent:news}),el('h1',{textContent:head}),el('p',{textContent:`Hi ${d.name}. ${say}`}),
   el('dl',{className:'mine'},line('Your reference',d.ref),line('Course',course),line('Date',dated?when(d.date):d.status==='waiting'?'':d.preferred&&d.preferred!=='Waiting list'?`To be arranged (${d.preferred})`:'To be arranged'),line('Starts at',dated&&d.time),line('Where',d.address||(dated&&'We will send you the address')),line(d.total!=null?'Price':'Estimated price',d.total!=null?R(d.total):d.price),d.paid>0&&line('Paid',R(d.paid)),d.paid!=null&&line('Balance due',R(owe))),
   d.status==='confirmed'&&!d.paid&&d.deposit>0&&el('div',{className:'pay'},el('h2',{textContent:'Keep your place'}),el('p',{textContent:`Please pay your deposit of ${R(d.deposit)}. Use ${d.ref} as the payment reference.`}),d.bank?el('p',{className:'bank',textContent:d.bank}):el('p',{textContent:'We will send you our bank details on WhatsApp.'})),
   d.status==='confirmed'&&d.paid>0&&owe>0&&d.bank&&el('div',{className:'pay'},el('h2',{textContent:'Pay your balance'}),el('p',{textContent:`Use ${d.ref} as the payment reference.`}),el('p',{className:'bank',textContent:d.bank})),
   el('div',{className:'row'},d.invoice&&el('a',{className:'btn',href:'document.html#'+d.invoice,textContent:'Open your invoice'}),d.certificate&&el('a',{className:'btn',href:'document.html#'+d.certificate,textContent:'Open your certificate'}),
    ['cancelled','completed'].includes(d.status)?el('a',{className:'btn alt',href:'book.html',textContent:'Book another course'}):d.change?[el('button',{type:'button',className:'btn alt',textContent:'Change the date',onclick:()=>change(d,t)}),el('button',{type:'button',className:'btn alt',textContent:'Cancel booking',onclick:()=>cancel(d,t)})]:el('a',{className:'btn alt',href:wa(d,`Hi HeavyGear, I would like to change or cancel my booking ${d.ref}.`),target:'_blank',rel:'noopener',textContent:'Change or cancel on WhatsApp'})),
   el('div',{id:'edit'}),
   el('p',{className:'small',textContent:'Save this page to check your booking later. Anyone with the link can open it, so don’t share it.'})].filter(Boolean))};
 const panel=(...k)=>{const e=$('#edit');e.className='pay';e.replaceChildren(...k);e.scrollIntoView({block:'nearest'})},fail=e=>{const p=$('#edit .bad')||$('#edit').appendChild(el('p',{className:'bad',role:'alert'}));p.textContent=e.message};
 const close=()=>el('button',{type:'button',className:'btn alt',textContent:'Keep my booking',onclick:()=>{const e=$('#edit');e.className='';e.replaceChildren()}});
 const send=(b,path,body,t,news)=>{b.disabled=true;post(path,{t,...body}).then(d=>{draw(d,t,news);scrollTo(0,0)},e=>{b.disabled=false;fail(e)})};
 const change=async(d,t)=>{panel(el('p',{textContent:'Finding dates…'}));let s;try{s=await post('slots',{course:d.courseId})}catch(e){return fail(e)}
  const list=s.dates.filter(x=>x.date!==d.date);if(!list.length)return panel(el('p',{textContent:'There are no other open dates right now.'}),close());
  const go=el('button',{className:'btn',textContent:'Move my booking'}),f=el('form',{},el('h2',{textContent:'Choose a new date'}),el('div',{},chips(list,'move')),el('p',{textContent:'We will confirm the new date on WhatsApp.'}),el('div',{className:'row'},go,close()));
  f.onsubmit=e=>{e.preventDefault();send(go,'move',{date:new FormData(f).get('move')},t,'Your date is changed.')};panel(f)};
 const cancel=(d,t)=>{const go=el('button',{type:'button',className:'btn',textContent:'Yes, cancel it',onclick:()=>send(go,'cancel',{},t,'Your booking is cancelled.')});panel(el('h2',{textContent:'Cancel this booking?'}),el('p',{textContent:'Someone else can then take your place.'}),el('div',{className:'row'},go,close()))};
 addEventListener('hashchange',open);open();
}
}
