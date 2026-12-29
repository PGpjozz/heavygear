// How GearBot understands questions. Everything it says comes from machines.mjs or the dashboard. When it doesn't know, it says so.
import {courses,prices} from '../machines.mjs';
import {course,regulated,priceText,dateText,rand,addDays,today} from './plain.mjs';

export const soon=(id,site)=>regulated(id)&&!site?.trains?.includes(id);
export const low=id=>['tlb','lhd-scoop'].includes(id)?course(id).n:course(id).n.toLowerCase();

// ---- Machines, in customers' words ----
const words={'lhd-scoop':/\b(lhd|scoop|scooptram)\b/,tlb:/\b(tlb|backhoe)\b/,'front-end-loader':/\b(front.?end|fel|loader)\b/,'skid-steer':/skid|bobcat/,'dump-truck':/\b(dump|dumper|tipper|adt|haul|777)\b/,'cherry-picker':/cherry|boom lift/,'reach-stacker':/stacker/,'reach-truck':/reach.?truck|^reach$/,'tower-crane':/tower/,'overhead-crane':/overhead/,'truck-mounted-crane':/truck.?mount|crane truck/,'mobile-crane':/\bcranes?\b/,'drill-rig':/\bdrill/,excavator:/excavat|digger/,bulldozer:/dozer/,grader:/grader/,roller:/roller/,telehandler:/telehand/,tractor:/tractor/,forklift:/fork ?lift/};
export const findAll=t=>{const s=fix(t),full=courses.filter(c=>s.includes(c.n.toLowerCase())).map(c=>c.id);
 return full.length?full.filter(id=>!(id==='mobile-crane'&&full.length>1&&!/mobile crane/.test(s))):Object.keys(words).filter(id=>words[id].test(s)).filter((id,i,a)=>!(id==='mobile-crane'&&a.some(x=>x!==id&&x.endsWith('crane')))&&!(id==='front-end-loader'&&/\b(tlb|skid)/.test(s)))};
export const find=t=>findAll(t)[0];

// ---- Spelling. Only used to understand a message; what the customer typed is what gets saved ----
const known='forklift excavator loader bulldozer grader roller telehandler tractor crane stacker tower overhead cherry picker digger dumper backhoe training course courses price prices much cost costs deposit payment instalments discount cheapest certificate licence license accredited accreditation requirements documents medical qualification matric experience beginner address location located where when start dates available duration weeks months hours salary recommend suggest difference compare cancel reschedule transport accommodation learn weekend weekends tomorrow monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december whatsapp waiting booking happens hoeveel wanneer malini bokae'.split(' '),knownSet=new Set(known);
const plainWords=new Set('grade grades place please there these those their three other after before think thing things right plate crate trade great peace piece weeks house could would should month state later power dated costa pride train trains trained learned house force dozen start started starting coarse chance change month carry merry marry works worked working street strict still stick towel lower never next rolled leader ladder older order trading traveling learning leaving yearly early address dress accident evening morning nearest'.split(' '));
const far=(a,b,max)=>{if(Math.abs(a.length-b.length)>max)return max+1;let p=Array.from({length:b.length+1},(_,i)=>i),pp;for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])c[j]=Math.min(c[j],pp[j-2]+1)}pp=p;p=c}return p[b.length]};
export const fix=t=>String(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’'`]/g,'').replace(/fork lift/g,'forklift').replace(/[^a-z0-9/:-]+/g,' ').trim().split(' ').map(w=>{
 if(w.length<5||/\d/.test(w)||knownSet.has(w)||plainWords.has(w))return w;const max=w.length>=8?2:1;let best=max+1,hit=w;
 for(const k of known){if(k[0]!==w[0]||k.length<5)continue;const d=far(w,k,max);if(d<best){best=d;hit=k}}return hit}).join(' ');

// ---- Dates, in customers' words ----
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],week=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'],wd=d=>new Date(d+'T12:00Z').getUTCDay();
const monthIn=s=>{const m=/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b/.exec(s);return m?months.indexOf(m[1].slice(0,3))+1:0};
// Picks from the open dates. Returns {one} for an exact date, {some} for a wider wish, or null when the words hold no date.
export const datesIn=(t,open)=>{
 const s=fix(t),T=today(),only=f=>{const some=open.filter(f);return{some,one:null}};let m;
 if(m=/\b(\d{4}-\d\d-\d\d)\b/.exec(s))return{one:open.find(d=>d===m[1])||null,some:[]};
 if(m=/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/.exec(s))return{one:open.find(d=>+d.slice(8)===+m[1]&&+d.slice(5,7)===+m[2])||null,some:[]};
 const M=monthIn(s),n=/\b(\d{1,2})(?:st|nd|rd|th)?\b/.exec(s.replace(/\b\d{4}\b/g,''));
 if(M&&n)return{one:open.find(d=>+d.slice(8)===+n[1]&&+d.slice(5,7)===M)||null,some:open.filter(d=>+d.slice(5,7)===M)};
 if(/\b(tomorrow|mangwana|kusasa|more)\b/.test(s)&&!/more dates/.test(s)&&/tomorrow|mangwana|kusasa/.test(s))return{one:open.find(d=>d===addDays(T,1))||null,some:open.slice(0,6)};
 if(/as soon as|\basap\b|soonest|earliest|first (date|one|available)|any ?(day|time|date)/.test(s))return{one:open[0]||null,some:[]};
 const days=week.map((w,i)=>new RegExp(`\\b(${w}s?|${w.slice(0,3)})\\b`).test(s)?i:-1).filter(i=>i>=0);
 if(/next month/.test(s)){const k=addDays(T.slice(0,8)+'01',32).slice(0,7);return only(d=>d.startsWith(k)&&(!days.length||days.includes(wd(d))))}
 if(/next week/.test(s)){const mon=addDays(T,(8-wd(T))%7||7),end=addDays(mon,6);return only(d=>d>=mon&&d<=end&&(!days.length||days.includes(wd(d))))}
 if(M)return only(d=>+d.slice(5,7)===M&&(!days.length||days.includes(wd(d))));
 if(/weekends?\b/.test(s))return only(d=>[0,6].includes(wd(d)));
 if(/week ?days?\b/.test(s))return only(d=>![0,6].includes(wd(d)));
 return days.length?only(d=>days.includes(wd(d))):null};

// ---- Is this a question? Strict, because names and towns must not be mistaken for one ----
export const asks=t=>/\?/.test(t)||/^(how|what|whats|when|where|wheres|which|why|whos?|hoeveel|malini|bokae|do you|does|did you|can (i|you|we|my|someone)|could (i|you)|is (it|the|there|this|your)|are (you|there|the|your)|will (i|you|the|it|there)|should i|must i|do i|if i)\b/.test(fix(t));

// ---- Answers the owner taught GearBot ----
const dull=new Set('a an the is are was be do does did you your yours i me my we us our it its this that these there of to for in on at and or if can could will would should may must have has had get got any some please hi hello how what when where which who why much many training course courses heavygear gearbot about with from also take takes need want know tell'.split(' '));
const alike={long:/^(duration|days?|weeks?|months?|lasts?)$/,accommodation:/^(sleep|lodging|room|rooms|hostel|stay)$/,food:/^(lunch|meals?|eat|catering)$/,transport:/^(taxi|bus|lift|travel)$/,discount:/^(special|specials|discounts|cheaper)$/,instalments:/^(installments?|instalment|terms|laybye|monthly)$/,finish:/^(end|ends|finishes|knock)$/};
const keys=t=>[...new Set(fix(t).split(' ').filter(w=>w.length>1&&!dull.has(w)).map(w=>Object.keys(alike).find(k=>alike[k].test(w))||w.replace(/s$/,'')))];
const taught=(t,about,site)=>{const mine=keys(t);let best=.6,hit;
 for(const x of site?.answers||[]){const ids=findAll(x.q);if(ids.length&&!ids.includes(find(t)||about))continue;
  for(const part of x.q.split(/[?\n]/)){const k=keys(part).filter(w=>!ids.length||!findAll(w).length);if(!k.length)continue;const n=k.filter(w=>mine.includes(w)).length/k.length;if(n>=best+(hit?.001:0)){best=n;hit=x.a}}}
 return hit};

// ---- Built-in answers ----
const list=a=>a.map(x=>'• '+x).join('\n'),and=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
const cost=(id,site)=>(site?.prices?.[id]||prices[id])?.[0]??Infinity;
const priceLine=(id,site)=>`${course(id).n}: ${site?.prices?.[id]?'':'estimated '}${priceText(id,site).replace(/^about /,'about ')}`;
const has={
 greet:/^(hi|hello|hey|hallo|sawubona|sanibonani|molo|molweni|dumela|dumelang|thobela|avuxeni|inhlikani|ndaa|aa|good (morning|day|afternoon|evening)|more|goeie ?more|howzit|heita)\b/,
 thanks:/\b(thanks?|thank you|thx|ngiyabonga|siyabonga|enkosi|kea leboha|ke a leboga|ndza khensa|inkomu|ndo livhuwa|dankie|cheers)\b/,
 cheap:/\b(cheap|cheapest|lowest price|least expensive|affordable|goedkoop)\b/,
 deposit:/\b(deposit|eft|bank|banking|pay|payment|payments|card|cash|instal\w*|laybye|refund|betaal|patala)\b/,
 price:/\b(price|prices|pricing|cost|costs|how much|fee|fees|rates?|quote|quotation|expensive|hoeveel|malini|imalini|bokae|ke bokae|mali muni|i mali|vhugai|prys|imali)\b/,
 where:/\b(where|address|location|located|venue|branch|directions|waar|kuphi|ikuphi|nikuphi|kae|kwihi|ngafhi|phi)\b/,
 dates:/\b(when|dates?|available|availability|next (class|intake|course)|slots?|spaces?|start|starting|wanneer|nini|neng|rini|lini)\b/,
 papers:/\b(requirements?|require|required|do i need|i need to have|needed|documents?|(what|to) bring|bring my|qualify|qualification|matric|grade \d+|age|how old|years old|medical|id copy|papers|must i have|vereistes)\b/,
 cert:/\b(certificates?|certified|licen[cs]e|licen[cs]es)\b/,
 renew:/\b(renew|renewal|renewing|re ?licen[cs]\w*|expire|expires|expired|lost (my )?certificate|copy of my certificate|find my certificate|hernu)\b/,
 reach:/\b(reach you|contact you|your (number|phone|email|contact)|phone number|call you|whatsapp number)\b/,
 accredited:/\b(accredited|accreditation|teta|qcto|seta|registered|legit|recogni[sz]ed)\b/,
 learn:/\b(learn|covers?|taught|content|syllabus|modules|include|included|what do you teach)\b/,
 jobs:/\b(jobs?|hire|hiring|employment|employers?|career|work after|vacancy|vacancies|umsebenzi|werk)\b/,
 novice:/\b(beginner|no experience|never (operated|driven|worked)|without experience|new to|first time)\b/,
 choose:/\b(which (course|machine|one)|recommend|suggest|help me choose|not sure|dont know (which|what)|best (course|machine)|what should i)\b/,
 change:/\b(cancel|reschedule|postpone|change my|my booking|booking status|status of my)\b/,
 all:/\b(what|which|all|list|see) (courses?|machines?|training|do you (have|offer|train))|\bcourses do you|\bdo you (train|offer|teach)\b|\bmachines do you/,
 diff:/\b(difference|differ|compare|versus|vs|or)\b/,
 speech:/\b(online|theory|language|languages|taal)\b/};
export const greeting=t=>has.greet.test(fix(t))&&fix(t).split(' ').length<4;
export const thanks=t=>has.thanks.test(fix(t));
export const wantsHelp=t=>has.choose.test(fix(t));

// Returns {say:[...], about, person, all}, or null when GearBot doesn't know.
export const answer=(t,about,site)=>{
 const s=fix(t),ids=findAll(t),id=ids[0]||about,N=id&&course(id).n,own=taught(t,id,site);
 if(own)return{say:[own],about:id};
 const say=[],open=id&&!soon(id,site)?site?.open?.(id)||[]:[],which='Which machine are you asking about?',lift='Bookings for this course are not open yet. You can join the waiting list.';
 if(ids.length>1&&has.diff.test(s))return{say:[ids.slice(0,3).map(i=>`${course(i).n}: ${course(i).s} ${priceLine(i,site).replace(/^[^:]+: (.)/,(_,c)=>c.toUpperCase())}.`).join('\n\n')],about:ids[0]};
 // These need a person: nothing in the dashboard answers them.
 if(/\b(instal\w*|laybye|discount\w*|refund|how long|duration|how many (days|weeks|hours|months)|salary|earn|salaries|accommodation|transport|sleep|food|bursary|bursaries|sponsor\w*|nsfas|learnership\w*|hours (do|are|is))\b/.test(s))return null;
 if(has.change.test(s))return{say:['Open the booking page you got when you booked. It shows your status, and has a button to change or cancel on WhatsApp. If you lost the link, message us with your reference number.'],about:id,person:true};
 if(has.renew.test(s))return{say:['You can find your HeavyGear certificate and book a renewal on our Renew page. You need the certificate number and the WhatsApp number you booked with.'],about:id,page:'renew.html'};
 if(has.reach.test(s))return{say:[`WhatsApp or call us on ${site?.phone||'078 610 1360'}.`],about:id,person:true};
 if(has.cheap.test(s)){const L=courses.filter(c=>!soon(c.id,site)&&cost(c.id,site)<Infinity).sort((a,b)=>cost(a.id,site)-cost(b.id,site)).slice(0,3);return{say:[`These have our lowest prices right now:\n${list(L.map(c=>priceLine(c.id,site)))}\nWe confirm the final price before you pay.`],offer:L.map(c=>c.id)}}
 if(has.accredited.test(s)){const yes=courses.filter(c=>site?.trains?.includes(c.id)).map(c=>low(c.id));
  say.push(id&&soon(id,site)?`We are not taking bookings for ${low(id)} training yet. You can join the waiting list, and we will message you when it opens.`:yes.length&&(!id||regulated(id))?`Our accreditation covers ${and(yes)} training.`:'If your employer or site needs an accredited certificate, please check with us before you book. I can send your question to a person.');return{say,about:id,person:!yes.length}}
 const deposit=has.deposit.test(s),price=has.price.test(s);
 if(price&&!(deposit&&/deposit/.test(s)))say.push(id?`${N} training: the ${site?.prices?.[id]?'price':'estimated price'} is ${priceText(id,site)}. We confirm the final price before you pay.`:`Prices depend on the machine. ${which}`);
 if(deposit)say.push(`You don’t pay when you book. Once we confirm your place, you pay a deposit of ${site?.deposit??50}%, and the rest later. Your booking page then shows how to pay.`);
 if(has.dates.test(s)&&!price)say.push(!id?`I can show you the open dates. ${which}`:soon(id,site)?`${N} training opens soon. We don’t have a date yet, but you can join the waiting list.`:open.length?`The next open dates for ${low(id)} training are ${and(open.slice(0,5).map(d=>dateText(d)))}.${site?.start?` Training starts at ${site.start}.`:''}`:`There are no open dates for ${low(id)} training right now. We can arrange one with you.`);
 if(has.where.test(s)&&!/where (can|will|could|do) i (work|get)/.test(s))say.push(site?.address?`We train at ${site.address}.`:'We tell you the exact place when we confirm your booking, before you pay anything.');
 if(has.papers.test(s))say.push(!id?`Bring your ID or passport. The other requirements depend on the machine. ${which}`:course(id).need?`For ${low(id)} training you need to:\n${list(course(id).need)}`:`Bring your ID or passport. We confirm the age, schooling and medical requirements for ${low(id)} training before you pay.`);
 if(has.cert.test(s))say.push('You get a HeavyGear certificate when you complete your training. We don’t issue licence cards. If your employer needs a specific certificate or card, ask us before you book.');
 if(has.learn.test(s)&&!has.papers.test(s))say.push(id?`${N} training usually covers:\n${list(course(id).learn)}`:`That depends on the machine. ${which}`);
 if(has.jobs.test(s)||/where (can|will|could) i work/.test(s))say.push(id?`${N} operators work in places like these: ${course(id).work.replace(/\.$/,'').replace(/^./,c=>c.toLowerCase())}. Training helps you apply, but it doesn’t guarantee a job.`:'We train you, but we don’t offer jobs, and training doesn’t guarantee one. Our Careers page shows where operators work.');
 if(has.novice.test(s))say.push('You can start without experience. Tell us you are a beginner when you book.');
 if(!say.length&&has.speech.test(s))return null;
 if(!say.length&&(has.all.test(s)||/^(do you|is there|can i).*(train|course|offer|learn|book)/.test(s))){
  if(ids[0])say.push(soon(id,site)?`Yes, ${low(id)} training opens soon.`:`Yes, we train on the ${low(id)}. ${course(id).s}`);else return{say:['These are all the machines we train on:'],all:true}}
 if(!say.length)return null;
 if(id&&soon(id,site)&&!say.some(x=>/waiting list|opens soon/.test(x)))say.push(lift);
 return{say:[say.slice(0,3).join('\n\n')],about:id}};

// ---- Helping someone choose ----
export const places=[['Warehouse or store',['forklift','reach-truck','cherry-picker']],['Building site',['excavator','tlb','skid-steer','telehandler','mobile-crane']],['Mine or quarry',['dump-truck','front-end-loader','excavator','drill-rig','lhd-scoop']],['Roads',['grader','roller','tlb']],['Farm',['tractor','front-end-loader','telehandler']],['Port or factory',['reach-stacker','overhead-crane','forklift']]];
export const placeIn=t=>{const s=fix(t),k=[/ware|store|shop|retail/,/build|construct|site|civil/,/mine|mining|quarr|underground/,/road|municip/,/farm|agric|plaas/,/port|harbou?r|factory|steel|container/].findIndex(r=>r.test(s));return places[k]};
export const suggest=(place,beginner,site)=>{
 let ids=place[1];if(beginner)ids=ids.filter(id=>!['drill-rig','lhd-scoop','mobile-crane'].includes(id));
 const ready=ids.filter(id=>!soon(id,site)).slice(0,3),later=ids.filter(id=>soon(id,site)).slice(0,2);
 return{ids:[...ready,...later].slice(0,4),say:`${ready.length?`For this kind of work, look at these:\n${list(ready.map(id=>`${priceLine(id,site)}. ${course(id).s}`))}`:'The courses for this kind of work open soon.'}${later.length?`\n\nOpening soon, with a waiting list: ${and(later.map(low))}.`:''}`}};
