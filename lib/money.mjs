// Invoices, payments, refunds and expenses. Every entry is final: a mistake is fixed by adding a correction, never by changing the old entry.
import {tx,q,today,course,str,day,cents,fail,once} from './core.mjs';

const next=async(run,name)=>(await run('update app.counters set n=n+1 where name=$1 returning n',[name]))[0].n;
// Locks the booking first and adds up its money second, so the total includes a payment that was being saved a moment ago.
const locked=async(run,id)=>{const[b]=await run('select *,training_date::text from app.bookings where id=$1 for update',[+id||0]);if(!b)fail(404,'That booking no longer exists.');b.paid=(await run('select coalesce(sum(delta),0)::int n from app.payments where booking_id=$1',[b.id]))[0].n;return b};
const note=(run,id,what)=>run('insert into app.events(booking_id,what) values($1,$2)',[id,what.slice(0,300)]);
const R=c=>'R'+(c/100).toLocaleString('en-US');
const why=v=>str(v,200)||fail(400,'Give a short reason. It stays on your records.');
const open=(s,date)=>{if(date>today())fail(400,'The date can’t be in the future.');if(s.closed_to&&date<=s.closed_to)fail(400,`Your books are closed up to ${s.closed_to}. Use a later date.`);return date};
// Corrections go on the day of the original entry, or on today when that month is already closed.
const fixDate=(s,date)=>s.closed_to&&date<=s.closed_to?today():date;
const method=v=>['EFT','Cash','Card','Other'].includes(v)?v:'Other';
export const name=b=>`${course(b.course_id)?.n||'Operator'} ${b.kind==='renewal'?'certificate renewal':'training'}`;

export const invoice=(id,s)=>tx(async run=>{const b=await locked(run,id);if(!b.course_id||!b.total)fail(400,'Save the course and price first.');if(b.invoice_no)return{};
 if(b.status==='cancelled')fail(400,'This booking is cancelled.');
 const t=today(),vat=s.vat_no&&s.vat_from&&s.vat_from<=t?Math.round(b.total*s.vat_rate/(100+s.vat_rate)):0,no=await next(run,'invoice');
 const detail={name:b.name,item:name(b),business:s.business,address:s.address,email:s.email,reg:s.reg,...vat&&{vat_no:s.vat_no,vat_rate:s.vat_rate}};
 const[i]=await run(`insert into app.invoices(kind,no,booking_id,date,amount,vat,detail) values('invoice',$1,$2,$3,$4,$5,$6) returning token`,[no,b.id,t,b.total,vat,detail]);
 await run('update app.bookings set invoice_no=$1,invoice_token=$2,invoice_date=$3 where id=$4',[no,i.token,t,b.id]);await note(run,b.id,`Invoice ${no} created`);return{}});

export const credit=(b,s)=>tx(async run=>{const x=await locked(run,b.id),reason=why(b.reason);const[i]=await run(`select * from app.invoices where kind='invoice' and no=$1`,[x.invoice_no]);if(!i)fail(400,'This booking has no open invoice.');
 const no=await next(run,'credit');await run(`insert into app.invoices(kind,no,booking_id,date,amount,vat,detail,credits,reason) values('credit',$1,$2,$3,$4,$5,$6,$7,$8)`,[no,x.id,today(),i.amount,i.vat,{...i.detail,invoice:i.no},i.id,reason]);
 await run('update app.bookings set invoice_no=null,invoice_token=null,invoice_date=null where id=$1',[x.id]);await note(run,x.id,`Invoice ${i.no} cancelled with credit note ${no}: ${reason}`);return{}});

const entry=(b,s,kind)=>tx(async run=>{const x=await locked(run,b.id),k=once(b.key);
 if(k&&(await run('select 1 from app.payments where key=$1',[k])).length)return{};
 const a=cents(b.amount),date=open(s,day(b.paid_on)||today());if(!a)fail(400,'Enter an amount.');
 if(kind==='payment'){if(x.status==='cancelled')fail(400,'This booking is cancelled.');if(x.total==null)fail(400,'Save the course price first.');if(a>x.total-x.paid)fail(400,'That is more than the balance due.')}
 else if(a>x.paid)fail(400,'You can’t refund more than the customer has paid.');
 const reason=kind==='refund'?why(b.reason):'',no=await next(run,kind==='payment'?'receipt':'refund'),delta=kind==='payment'?a:-a;
 await run('insert into app.payments(booking_id,kind,no,amount,delta,paid_on,method,reason,key,detail) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[x.id,kind,no,a,delta,date,method(b.method),reason,k,{name:x.name,item:name(x),total:x.total,paid:x.paid+delta,business:s.business,address:s.address,email:s.email,reg:s.reg}]);
 await note(run,x.id,kind==='payment'?`Payment of ${R(a)} recorded, receipt ${no}`:`Refund of ${R(a)} recorded: ${reason}`);return{}});
export const pay=(b,s)=>entry(b,s,'payment');
export const refund=(b,s)=>entry(b,s,'refund');

export const correct=(b,s)=>tx(async run=>{const reason=why(b.reason),[p]=await run('select *,paid_on::text from app.payments where id=$1',[+b.payment||0]);if(!p||p.kind==='correction')fail(404,'That entry can’t be corrected.');
 const x=await locked(run,p.booking_id);if((await run('select 1 from app.payments where reverses=$1',[p.id])).length)return{};
 if(x.paid-p.delta<0)fail(400,'This payment was already refunded. Correct the refund first.');if(p.kind==='refund'&&x.total!=null&&x.paid-p.delta>x.total)fail(400,'That would make the customer’s payments more than the price.');
 await run(`insert into app.payments(booking_id,kind,amount,delta,paid_on,method,reason,reverses,detail) values($1,'correction',$2,$3,$4,$5,$6,$7,$8)`,[x.id,p.amount,-p.delta,fixDate(s,p.paid_on),p.method,reason,p.id,{name:x.name,item:p.detail.item,of:p.no}]);
 await note(run,x.id,`${p.kind==='payment'?'Payment':'Refund'} of ${R(p.amount)} corrected: ${reason}`);return{}});

export const kinds=['Fuel','Machine hire','Repairs and parts','Wages','Instructor fees','Rent and venue','Equipment','Advertising','Phone and internet','Insurance','Bank charges','Travel','Office','Licences and accreditation','Other'];
export const expense=(b,s)=>tx(async run=>{const k=once(b.key);if(k&&(await run('select 1 from app.expenses where key=$1',[k])).length)return{};
 const a=cents(b.amount),date=open(s,day(b.date)||today());if(!a)fail(400,'Enter an amount.');if(!kinds.includes(b.category))fail(400,'Choose what the money was for.');
 await run('insert into app.expenses(no,date,category,supplier,description,method,amount,delta,key) values($1,$2,$3,$4,$5,$6,$7,$7,$8)',[await next(run,'expense'),date,b.category,str(b.supplier,120),str(b.description,300),method(b.method),a,k]);return{}});
export const unspend=(b,s)=>tx(async run=>{const reason=why(b.reason);await run(`select 1 from app.counters where name='expense' for update`,[]);
 const[e]=await run(`select *,date::text from app.expenses where id=$1 and kind='expense'`,[+b.expense||0]);if(!e)fail(404,'That expense can’t be corrected.');if((await run('select 1 from app.expenses where reverses=$1',[e.id])).length)return{};
 await run(`insert into app.expenses(kind,no,date,category,supplier,description,method,amount,delta,reverses,reason) values('correction',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,[e.no,fixDate(s,e.date),e.category,e.supplier,e.description,e.method,e.amount,-e.amount,e.id,reason]);return{}});

export const books=()=>Promise.all([q(`select id,booking_id,kind,no,amount,delta,paid_on::text,method,reason,reverses,token from app.payments order by paid_on desc,id desc`),
 q(`select id,booking_id,kind,no,date::text,amount,vat,credits,reason,token,detail->>'name' name,detail->>'item' item from app.invoices order by id desc`),
 q(`select id,kind,no,date::text,category,supplier,description,method,amount,delta,reverses,reason from app.expenses order by date desc,id desc`)]);

// The paper a customer sees. Names and business details are the ones at the time it was made.
export const paper=async(t,s)=>{
 const[i]=await q(`select i.*,i.date::text,c.no credited,b.training_date::text training,b.kind bkind,(select coalesce(sum(delta),0) from app.payments p where p.booking_id=b.id)::int paid from app.invoices i join app.bookings b on b.id=i.booking_id left join app.invoices c on c.credits=i.id where i.token=$1`,[t]);
 if(i){const d=i.detail;return i.kind==='credit'?{...d,kind:'credit note',no:i.no,date:i.date,amount:i.amount,vat:i.vat,reason:i.reason}:
  {business:s.business,address:s.address,email:s.email,reg:s.reg,item:'Operator training',...d,kind:'invoice',no:i.no,date:i.date,training:i.training,total:i.amount,vat:i.vat,paid:i.credited?0:i.paid,credited:i.credited,deposit:Math.round(i.amount*s.deposit/100),percent:s.deposit,bank:s.bank}}
 const[p]=await q(`select p.*,p.paid_on::text,c.id is not null wrong from app.payments p left join app.payments c on c.reverses=p.id where p.token=$1 and p.kind<>'correction'`,[t]);
 return p?{...p.detail,kind:p.kind==='payment'?'receipt':'refund',no:p.no,date:p.paid_on,amount:p.amount,method:p.method,wrong:p.wrong,ref:'HG'+(1000+p.booking_id)}:null};
