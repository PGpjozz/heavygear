const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null&&x!==''));return e};
const R=c=>'R '+(c/100).toLocaleString('en-US',{minimumFractionDigits:2});
const D=s=>s?new Date(s+'T00:00').toLocaleDateString('en-ZA',{day:'numeric',month:'long',year:'numeric'}):'To be confirmed';
const logo=()=>{const e=el('div',{className:'logo'});e.append(document.querySelector('#logo').content.cloneNode(true));return e};
const line=(a,b)=>el('p',{},el('span',{textContent:a+': '}),el('strong',{textContent:b}));
const cell=(t,l)=>{const c=el('td',{textContent:t});c.dataset.label=l;return c};
const from=d=>el('div',{className:'from'},el('strong',{textContent:d.business}),...[d.address,d.email,d.phone,d.reg&&'Reg. no. '+d.reg,d.vat_no&&'VAT no. '+d.vat_no].filter(Boolean).map(t=>el('p',{textContent:t})));
const stamp=t=>el('p',{className:'stamp',textContent:t});
const invoice=d=>{
 const due=d.credited?0:d.total-d.paid,first=!d.credited&&!d.paid&&d.deposit>0&&d.deposit<d.total;
 return el('article',{className:'sheet invoice'},
  el('div',{className:'head'},logo(),el('h1',{textContent:d.vat?'TAX INVOICE':'INVOICE'})),d.credited?stamp(`Cancelled by credit note ${d.credited}. Please don’t pay it.`):null,
  el('div',{className:'meta'},el('p',{textContent:`Invoice #${d.no}`}),el('p',{textContent:`Date: ${D(d.date)}`})),
  el('div',{className:'who'},el('div',{},line('Customer',d.name),line('For',d.item),line('Training date',D(d.training))),from(d)),
  el('table',{},el('thead',{},el('tr',{},...['Description','Total amount','Paid','Balance due'].map(t=>el('th',{textContent:t})))),el('tbody',{},el('tr',{},cell(d.item,'Description'),cell(R(d.total),'Total amount'),cell(R(d.paid),'Paid'),cell(R(due),'Balance due')))),
  el('div',{className:'foot'},
   el('div',{className:'bank'},...(d.bank&&due?[el('h2',{textContent:'How to pay'}),el('p',{textContent:d.bank}),el('p',{textContent:`Use invoice ${d.no} as your reference.`})]:[])),
   el('div',{},el('p',{className:'thanks',textContent:d.credited?'':!due?'Paid in full. Thank you!':d.paid?'Thank you for your payment!':''}),
    ...d.vat?[['Price before VAT',d.total-d.vat],[`VAT (${d.vat_rate}%)`,d.vat],['Total with VAT',d.total]].map(([a,b])=>el('div',{className:'line'},el('span',{textContent:a}),el('strong',{textContent:R(b)}))):[],
    first?el('div',{className:'line'},el('span',{textContent:`Deposit to book (${d.percent}%)`}),el('strong',{textContent:R(d.deposit)})):null,
    el('div',{className:'due'},el('span',{textContent:'Balance due'}),el('strong',{textContent:R(due)})),
    due&&d.training?el('div',{className:'line'},el('span',{textContent:'Due before'}),el('strong',{textContent:D(d.training)})):null)))};
// Receipts, refunds and credit notes share one layout.
const slip=d=>{const T={receipt:'RECEIPT',refund:'REFUND','credit note':'CREDIT NOTE'}[d.kind],rows=d.kind==='credit note'?[['Cancels invoice','#'+d.invoice],['Reason',d.reason],...d.vat?[['VAT included',R(d.vat)]]:[]]:[['Booking',d.ref],['Paid by',d.method],...d.kind==='receipt'&&d.total!=null?[['Course price',R(d.total)],['Balance after this payment',R(d.total-d.paid)]]:[]];
 return el('article',{className:'sheet invoice'},el('div',{className:'head'},logo(),el('h1',{textContent:T})),d.wrong?stamp('This entry was a mistake and has been corrected. It no longer counts.'):null,
  el('div',{className:'meta'},el('p',{textContent:`${T[0]+T.slice(1).toLowerCase()} #${d.no}`}),el('p',{textContent:`Date: ${D(d.date)}`})),el('div',{className:'who'},el('div',{},line('Customer',d.name),line('For',d.item),...rows.map(([a,b])=>line(a,b))),from(d)),
  el('div',{className:'foot'},el('div',{}),el('div',{className:'due'},el('span',{textContent:{receipt:'Amount received',refund:'Amount refunded','credit note':'Amount credited'}[d.kind]}),el('strong',{textContent:R(d.amount)}))))};
const certificate=d=>el('article',{className:'sheet cert'},el('div',{className:'frame'},logo(),el('h1',{textContent:'Certificate of completion'}),
 el('p',{textContent:'This is to certify that'}),el('p',{className:'name',textContent:d.name}),el('p',{textContent:'has successfully completed'}),
 el('p',{className:'course',textContent:d.course+(d.renewal?' renewal training':' training')}),el('p',{},'Date of completion: ',el('strong',{textContent:D(d.date)}),...d.expires?[el('br'),'Valid until: ',el('strong',{textContent:D(d.expires)})]:[]),
 el('div',{className:'signs'},el('div',{},el('p',{className:'tag',textContent:'Power your skills'}),el('p',{textContent:`Certificate no. ${d.no}`})),el('div',{},el('p',{className:'sig'}),el('p',{},el('strong',{textContent:d.instructor}),el('br'),'Instructor'))),
 el('p',{className:'fine',textContent:(d.accreditation?`HeavyGear Training, ${d.accreditation}. `:'')+'This certificate shows that the course was completed. It is not an operator’s licence card.'})));
(async()=>{const box=document.querySelector('#doc');
 try{const r=await fetch('/api/document',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({t:location.hash.slice(1)})}),d=await r.json();if(!r.ok)throw Error(d.error);
  document.title=`HeavyGear ${d.kind} ${d.no}`;
  if(d.kind==='certificate')document.head.append(el('style',{textContent:'@page{size:A4 landscape;margin:0}'}));
  box.replaceChildren(el('div',{className:'bar'},el('button',{className:'btn',textContent:'Print or save as PDF',onclick:()=>print()}),...d.kind==='certificate'&&(d.newer||d.over)?[stamp(d.newer?`Replaced by certificate no. ${d.newer}.`:`This certificate ended on ${D(d.expires)}.`)]:[]),d.kind==='invoice'?invoice(d):d.kind==='certificate'?certificate(d):slip(d))}
 catch(e){box.replaceChildren(el('p',{className:'wait',textContent:e instanceof TypeError?'We can’t connect right now. Please try again.':e.message}))}})();
