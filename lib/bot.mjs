// GearBot: a scripted booking chat. step() takes the last state and the customer's words, and returns the next state and replies.
// The same script serves the website chat and WhatsApp.
import {courses} from '../machines.mjs';
import {course,regulated,priceText,localPhone,PHONE,phoneOf,idOf,token,dateText} from './plain.mjs';

// Lifting machines have a waiting list until the dashboard says HeavyGear's accreditation covers them.
const soon=(id,site)=>regulated(id)&&!site?.trains?.includes(id);
const start=site=>[...['forklift','excavator','dump-truck','tlb'].filter(id=>!soon(id,site)).slice(0,3).map(id=>`${course(id).n} training`),'See all machines','Talk to a person'];
const words={'lhd-scoop':/\b(lhd|scoop)\b/,tlb:/\b(tlb|backhoe)\b/,'front-end-loader':/\b(front.?end|fel|loader)\b/,'skid-steer':/skid|bobcat/,'dump-truck':/\b(dump|dumper|adt|haul|777)\b/,'cherry-picker':/cherry|boom lift/,'reach-stacker':/stacker/,'reach-truck':/reach/,'tower-crane':/tower/,'overhead-crane':/overhead/,'truck-mounted-crane':/truck.?mount|crane truck/,'mobile-crane':/\bcrane\b/,'drill-rig':/drill/,excavator:/excavat|digger/,bulldozer:/dozer/,grader:/grader/,roller:/roller/,telehandler:/tele/,tractor:/tractor/,forklift:/fork/};
const find=t=>{const s=t.toLowerCase();return courses.find(c=>s.includes(c.n.toLowerCase()))?.id||Object.keys(words).find(id=>words[id].test(s))};
const ask=(state,step,text,options=[])=>({state:{...state,step,options},replies:[].concat(text),options});
const menu=(s,site,hi)=>ask(s,'course',hi?[hi,'Which machine do you want to train on?']:'Which machine do you want to train on?',start(site));
const name1=s=>s.name.split(' ')[0];

const chose=(s,id,site)=>soon(id,site)?ask({...s,course:id,wait:true},'consent',[`${course(id).n} training opens soon. You can join the waiting list, and we will message you when bookings open.`,
 `I need your name${s.channel==='whatsapp'?'':', WhatsApp number'} and town. HeavyGear uses them only to contact you about training. Is that okay?`],['Yes, join the waiting list','Choose another machine']):ask({...s,course:id,wait:false},'consent',[
 `${course(id).n} training. The ${site?.prices?.[id]?'price':'estimated price'} is ${priceText(id,site)}. We confirm the final price and dates before you pay.`,
 `To book, I need your name,${s.channel==='whatsapp'?'':' WhatsApp number,'} town, ID number and preferred date. HeavyGear uses them only to arrange your training. Is that okay?`],['Yes, book this course','Choose another machine']);
const summary=s=>ask(s,'confirm',`Please check your details:\nCourse: ${course(s.course).n} training\nName: ${s.name}\nWhatsApp: +${s.phone}\nTown: ${s.town}${s.wait?'':`\nID: ${s.idNumber?'ending in '+s.idNumber.slice(-4):'to be given later'}\n${s.date?`Training date: ${dateText(s.date,true)}`:`Preferred date: ${s.preferred}`}`}`,[s.wait?'Yes, join the waiting list':'Send my booking request','Start again']);

// site.open(id) lists the dates that still have places.
const free=(s,site)=>site?.open?.(s.course)||[];
const askDate=(s,site)=>{const d=free(s,site);return d.length?ask(s,'date','When would you like to train? These dates have places. You can also type another date.',[...d.slice(0,6).map(x=>dateText(x)),'None of these']):ask(s,'date','When would you like to train? Choose one, or type a date.',['As soon as possible','Weekdays','Weekends','Next month'])};
const month=t=>/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.exec(t)?.[1].toLowerCase();
const dateIn=(t,list)=>{const n=/\b(\d{1,2})(st|nd|rd|th)?\b/i.exec(t.replace(/\d{4}/,'')),m=month(t);return list.find(d=>t.includes(d)||(m&&n&&+d.slice(8)===+n[1]&&dateText(d).toLowerCase().endsWith(m)))};

export const begin=(channel='web',phone,site)=>menu({channel,phone,dedupe:token()},site,'Hello! Welcome to HeavyGear Training. I’m GearBot, the automated booking assistant.');

export const step=(s,input,site)=>{
 let t=String(input).trim().slice(0,500);
 const n=/^\d{1,2}$/.test(t)&&s.options[+t-1];if(n)t=n;
 const low=t.toLowerCase(),yes=/^(yes|y|ok|okay|sure|yebo|ja|send)\b/.test(low);
 if(/^(start again|restart|menu|hi|hello|start)$/.test(low))return begin(s.channel,s.channel==='whatsapp'?s.phone:undefined,site);
 if(/talk to a person|^(human|agent|person)$/.test(low))return{...ask(s,'course',`You can speak to us on ${localPhone(site?.whatsapp||PHONE)} by WhatsApp or phone. You can also carry on here.`,start(site)),person:true};
 if(!t)return ask(s,s.step,'Please type an answer.',s.options);
 switch(s.step){
 case'course':{
  if(low==='see all machines'||/^(all|more|list)\b/.test(low))return ask(s,'course','These are all our machines:',courses.map(c=>c.n));
  const id=find(t);return id?chose(s,id,site):ask(s,'course','I didn’t recognise that machine. Please choose one, or talk to a person.',start(site))}
 case'consent':{
  if(yes)return ask(s,'name','Great! What is your full name, as it appears on your ID?');
  const id=find(t);return id?chose(s,id,site):/^(choose|no|n)\b/.test(low)?menu(s,site):ask(s,'consent','Please answer yes to carry on, or choose another machine.',s.options)}
 case'name':
  if(t.length<3||/\d/.test(t))return ask(s,'name','Please type your full name, using letters only.');
  s={...s,name:t};return s.phone?ask(s,'town',`Thanks, ${name1(s)}. Which town or city are you in?`):ask(s,'phone',`Thanks, ${name1(s)}. What is your WhatsApp number?`);
 case'phone':{
  const p=phoneOf(t);return p?ask({...s,phone:p},'town','Which town or city are you in?'):ask(s,'phone','That number doesn’t look right. Please type it like 082 123 4567.')}
 case'town':if(s.wait)return summary({...s,town:t.slice(0,120),preferred:'Waiting list'});return ask({...s,town:t.slice(0,120)},'id','What is your ID or passport number? You can also give it to us later.',['Give it later']);
 case'id':{
  const later=/later|skip|^no$/.test(low),id=later?null:idOf(t);
  return later||id?askDate({...s,idNumber:id},site):ask(s,'id','That ID number doesn’t look right. Please check it, or give it to us later.',['Give it later'])}
 case'date':{const open=free(s,site),d=dateIn(t,open);
  if(d)return summary({...s,date:d,preferred:''});
  if(low==='none of these')return ask({...s,date:null},'date','Which date or days would suit you better? We will check if we can arrange it.',['Weekends','Next month','Later than that']);
  return summary({...s,date:null,preferred:t.slice(0,120)})}
 case'confirm':return yes?{state:s,save:true}:ask(s,'confirm','Please send your booking request, or start again.',s.options);
 default:return begin(s.channel,s.phone,site)}};

export const saved=(s,ref,link)=>ask({channel:s.channel,phone:s.channel==='whatsapp'?s.phone:undefined,dedupe:token()},'course',
 s.wait?`Thank you, ${name1(s)}! You are on the ${course(s.course).n} waiting list. Your reference is ${ref}. We will message you when bookings open.`:s.date?`Thank you, ${name1(s)}! We are holding your place on ${dateText(s.date,true)}. Your reference is ${ref}. We will confirm it and the price on WhatsApp. You don’t pay anything before that.${link?`\nSee your booking: ${link}`:''}`:`Thank you, ${name1(s)}! We have your booking request. Your reference is ${ref}. We will contact you on WhatsApp to confirm the price, date and deposit. Your place is booked once we confirm it.`,['Start again']);
