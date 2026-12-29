const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null&&x!==''));return e};
const R=c=>'R '+(c/100).toLocaleString('en-US',{minimumFractionDigits:2});
const D=s=>s?new Date(s+'T00:00').toLocaleDateString('en-ZA',{day:'numeric',month:'long',year:'numeric'}):'To be confirmed';
const logo=()=>{const e=el('div',{className:'logo'});e.append(document.querySelector('#logo').content.cloneNode(true));return e};
const line=(a,b)=>el('p',{},el('span',{textContent:a+': '}),el('strong',{textContent:b}));
const cell=(t,l)=>{const c=el('td',{textContent:t});c.dataset.label=l;return c};
const invoice=d=>{
 const due=d.total-d.paid,first=!d.paid&&d.deposit>0&&d.deposit<d.total;
 return el('article',{className:'sheet invoice'},
  el('div',{className:'head'},logo(),el('h1',{textContent:'INVOICE'})),
  el('div',{className:'meta'},el('p',{textContent:`Invoice #${d.no}`}),el('p',{textContent:`Date: ${D(d.date)}`})),
  el('div',{className:'who'},el('div',{},line('Customer',d.name),line('Course',d.course+' training'),line('Training date',D(d.training))),
   el('div',{className:'from'},el('strong',{textContent:d.business}),...[d.address,d.email,'078 610 1360',d.reg&&'Reg. no. '+d.reg].filter(Boolean).map(t=>el('p',{textContent:t})))),
  el('table',{},el('thead',{},el('tr',{},...['Description','Total amount','Paid','Balance due'].map(t=>el('th',{textContent:t})))),el('tbody',{},el('tr',{},cell(d.course+' training course','Description'),cell(R(d.total),'Total amount'),cell(R(d.paid),'Paid'),cell(R(due),'Balance due')))),
  el('div',{className:'foot'},
   el('div',{className:'bank'},...(d.bank&&due?[el('h2',{textContent:'How to pay'}),el('p',{textContent:d.bank}),el('p',{textContent:`Use invoice ${d.no} as your reference.`})]:[])),
   el('div',{},el('p',{className:'thanks',textContent:!due?'Paid in full. Thank you!':d.paid?'Thank you for your payment!':''}),
    first?el('div',{className:'line'},el('span',{textContent:`Deposit to book (${d.percent}%)`}),el('strong',{textContent:R(d.deposit)})):null,
    el('div',{className:'due'},el('span',{textContent:'Balance due'}),el('strong',{textContent:R(due)})),
    due&&d.training?el('div',{className:'line'},el('span',{textContent:'Due before'}),el('strong',{textContent:D(d.training)})):null)))};
const certificate=d=>el('article',{className:'sheet cert'},el('div',{className:'frame'},logo(),el('h1',{textContent:'Certificate of completion'}),
 el('p',{textContent:'This is to certify that'}),el('p',{className:'name',textContent:d.name}),el('p',{textContent:'has successfully completed'}),
 el('p',{className:'course',textContent:d.course+' training'}),el('p',{},'Date of completion: ',el('strong',{textContent:D(d.date)})),
 el('div',{className:'signs'},el('div',{},el('p',{className:'tag',textContent:'Power your skills'}),el('p',{textContent:`Certificate no. ${d.no}`})),el('div',{},el('p',{className:'sig'}),el('p',{},el('strong',{textContent:d.instructor}),el('br'),'Instructor'))),
 el('p',{className:'fine',textContent:(d.accreditation?`HeavyGear Training, ${d.accreditation}. `:'')+'This certificate shows that the course was completed. It is not an operator’s licence card.'})));
(async()=>{const box=document.querySelector('#doc');
 try{const r=await fetch('/api/document',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({t:location.hash.slice(1)})}),d=await r.json();if(!r.ok)throw Error(d.error);
  document.title=`HeavyGear ${d.kind} ${d.no}`;
  if(d.kind==='certificate')document.head.append(el('style',{textContent:'@page{size:A4 landscape;margin:0}'}));
  box.replaceChildren(el('div',{className:'bar'},el('button',{className:'btn',textContent:'Print or save as PDF',onclick:()=>print()})),d.kind==='invoice'?invoice(d):certificate(d))}
 catch(e){box.replaceChildren(el('p',{className:'wait',textContent:e instanceof TypeError?'We can’t connect right now. Please try again.':e.message}))}})();
