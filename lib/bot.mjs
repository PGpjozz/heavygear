// GearBot: a scripted booking chat. step() takes the last state and the customer's words, and returns the next state and replies.
// The same script serves the website chat and WhatsApp.
import {courses} from '../machines.mjs';
import {course,regulated,priceText,localPhone,PHONE,phoneOf,idOf,token} from './plain.mjs';

const start=[...['forklift','excavator','dump-truck'].map(id=>`${course(id).n} training`),'See all machines','Talk to a person'];
const words={'lhd-scoop':/\b(lhd|scoop)\b/,tlb:/\b(tlb|backhoe)\b/,'front-end-loader':/\b(front.?end|fel|loader)\b/,'skid-steer':/skid|bobcat/,'dump-truck':/\b(dump|dumper|adt|haul|777)\b/,'cherry-picker':/cherry|boom lift/,'reach-stacker':/stacker/,'reach-truck':/reach/,'tower-crane':/tower/,'overhead-crane':/overhead/,'truck-mounted-crane':/truck.?mount|crane truck/,'mobile-crane':/\bcrane\b/,'drill-rig':/drill/,excavator:/excavat|digger/,bulldozer:/dozer/,grader:/grader/,roller:/roller/,telehandler:/tele/,tractor:/tractor/,forklift:/fork/};
const find=t=>{const s=t.toLowerCase();return courses.find(c=>s.includes(c.n.toLowerCase()))?.id||Object.keys(words).find(id=>words[id].test(s))};
const ask=(state,step,text,options=[])=>({state:{...state,step,options},replies:[].concat(text),options});
const menu=(s,hi)=>ask(s,'course',hi?[hi,'Which machine do you want to train on?']:'Which machine do you want to train on?',start);
const name1=s=>s.name.split(' ')[0];

// Lifting machines are trained elsewhere until the dashboard says HeavyGear's accreditation covers them.
const outside=(id,site)=>regulated(id)&&!site?.trains?.includes(id);
const chose=(s,id,site)=>ask({...s,course:id},'consent',[
 `${course(id).n} training. The ${site?.prices?.[id]?'price':'estimated price'} is ${priceText(id,site)}. We confirm the final price and dates before you pay.`,
 ...(outside(id,site)?['A separate training provider delivers and assesses the training for this machine. Ask for proof of TETA or QCTO accreditation before you pay.']:[]),
 `To book, I need your name,${s.channel==='whatsapp'?'':' WhatsApp number,'} town, ID number and preferred date. HeavyGear uses them only to arrange your training${outside(id,site)?', and shares them with that provider':''}. Is that okay?`],['Yes, book this course','Choose another machine']);
const summary=s=>ask(s,'confirm',`Please check your details:\nCourse: ${course(s.course).n} training\nName: ${s.name}\nWhatsApp: +${s.phone}\nTown: ${s.town}\nID: ${s.idNumber?'ending in '+s.idNumber.slice(-4):'to be given later'}\nPreferred date: ${s.preferred}`,['Send my booking request','Start again']);

export const begin=(channel='web',phone)=>menu({channel,phone,dedupe:token()},'Hello! Welcome to HeavyGear Training. I’m GearBot, the automated booking assistant.');

export const step=(s,input,site)=>{
 let t=String(input).trim().slice(0,500);
 const n=/^\d{1,2}$/.test(t)&&s.options[+t-1];if(n)t=n;
 const low=t.toLowerCase(),yes=/^(yes|y|ok|okay|sure|yebo|ja|send)\b/.test(low);
 if(/^(start again|restart|menu|hi|hello|start)$/.test(low))return begin(s.channel,s.channel==='whatsapp'?s.phone:undefined);
 if(/talk to a person|^(human|agent|person)$/.test(low))return{...ask(s,'course',`You can speak to us on ${localPhone(site?.whatsapp||PHONE)} by WhatsApp or phone. You can also carry on here.`,start),person:true};
 if(!t)return ask(s,s.step,'Please type an answer.',s.options);
 switch(s.step){
 case'course':{
  if(low==='see all machines'||/^(all|more|list)\b/.test(low))return ask(s,'course','These are all our machines:',courses.map(c=>c.n));
  const id=find(t);return id?chose(s,id,site):ask(s,'course','I didn’t recognise that machine. Please choose one, or talk to a person.',start)}
 case'consent':{
  if(yes)return ask(s,'name','Great! What is your full name, as it appears on your ID?');
  const id=find(t);return id?chose(s,id,site):/^(choose|no|n)\b/.test(low)?menu(s):ask(s,'consent','Please answer yes to book, or choose another machine.',s.options)}
 case'name':
  if(t.length<3||/\d/.test(t))return ask(s,'name','Please type your full name, using letters only.');
  s={...s,name:t};return s.phone?ask(s,'town',`Thanks, ${name1(s)}. Which town or city are you in?`):ask(s,'phone',`Thanks, ${name1(s)}. What is your WhatsApp number?`);
 case'phone':{
  const p=phoneOf(t);return p?ask({...s,phone:p},'town','Which town or city are you in?'):ask(s,'phone','That number doesn’t look right. Please type it like 082 123 4567.')}
 case'town':return ask({...s,town:t.slice(0,120)},'id','What is your ID or passport number? You can also give it to us later.',['Give it later']);
 case'id':{
  const later=/later|skip|^no$/.test(low),id=later?null:idOf(t);
  return later||id?ask({...s,idNumber:id},'date','When would you like to train? Choose one, or type a date.',['As soon as possible','Weekdays','Weekends','Next month']):ask(s,'id','That ID number doesn’t look right. Please check it, or give it to us later.',['Give it later'])}
 case'date':return summary({...s,preferred:t.slice(0,120)});
 case'confirm':return yes?{state:s,save:true}:ask(s,'confirm','Please send your booking request, or start again.',s.options);
 default:return begin(s.channel,s.phone)}};

export const saved=(s,ref)=>ask({channel:s.channel,phone:s.channel==='whatsapp'?s.phone:undefined,dedupe:token()},'course',
 `Thank you, ${name1(s)}! We have your booking request. Your reference is ${ref}. We will contact you on WhatsApp to confirm the price, date and deposit. Your place is booked once we confirm it.`,['Start again']);
