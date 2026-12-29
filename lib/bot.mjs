// GearBot: a scripted booking chat. step() takes the last state and the customer's words, and returns the next state and replies.
// The same script serves the website chat and WhatsApp. lib/answers.mjs understands the questions.
import {courses} from '../machines.mjs';
import {course,priceText,localPhone,PHONE,phoneOf,idOf,token,dateText} from './plain.mjs';
import {soon,low as lower,find,datesIn,asks,answer,greeting,thanks,wantsHelp,places,placeIn,suggest} from './answers.mjs';

const start=site=>[...['forklift','excavator','dump-truck','tlb'].filter(id=>!soon(id,site)).slice(0,3).map(id=>`${course(id).n} training`),'Help me choose','See all machines','Talk to a person'];
// prompt keeps the question that is open, so GearBot can answer something else and then come back to it.
const ask=(state,step,text,options=[])=>{const all=[].concat(text);return{state:{...state,step,options,prompt:all.at(-1)},replies:all,options}};
const menu=(s,site,hi)=>ask(s,'course',hi?[hi,'Which machine do you want to train on? You can also ask me a question.']:'Which machine do you want to train on?',start(site));
const name1=s=>s.name.split(' ')[0];
const book=(id,site)=>soon(id,site)?`Join the ${lower(id)} waiting list`:`Book ${lower(id)} training`;

const chose=(s,id,site)=>soon(id,site)?ask({...s,course:id,about:id,wait:true},'consent',[`${course(id).n} training opens soon. You can join the waiting list, and we will message you when bookings open.`,
 `I need your name${s.channel==='whatsapp'?'':', WhatsApp number'} and town. HeavyGear uses them only to contact you about training. Is that okay?`],['Yes, join the waiting list','Choose another machine']):ask({...s,course:id,about:id,wait:false},'consent',[
 `${course(id).n} training. The ${site?.prices?.[id]?'price':'estimated price'} is ${priceText(id,site)}. We confirm the final price and dates before you pay.`,
 `To book, I need your name,${s.channel==='whatsapp'?'':' WhatsApp number,'} town, ID number and preferred date. HeavyGear uses them only to arrange your training. Is that okay?`],['Yes, book this course','Choose another machine']);
const summary=s=>ask(s,'confirm',`Please check your details:\nCourse: ${course(s.course).n} training\nName: ${s.name}\nWhatsApp: +${s.phone}\nTown: ${s.town}${s.wait?'':`\nID: ${s.idNumber?'ending in '+s.idNumber.slice(-4):'to be given later'}\n${s.date?`Training date: ${dateText(s.date,true)}`:`Preferred date: ${s.preferred}`}`}${s.question?`\nYour question: ${s.question}`:''}`,[s.wait?'Yes, join the waiting list':'Send my booking request','Start again']);

// site.open(id) lists the dates that still have places.
const free=(s,site)=>site?.open?.(s.course)||[];
const offer=(s,text,d)=>ask(s,'date',text,[...d.slice(0,6).map(x=>dateText(x)),'None of these']);
const askDate=(s,site)=>{const d=free(s,site),w=s.want&&datesIn(s.want,d);s={...s,want:null};
 if(w?.one)return summary({...s,date:w.one,preferred:''});
 if(w?.some.length)return offer(s,'You mentioned a date earlier. These have places:',w.some);
 return d.length?offer(s,'When would you like to train? These dates have places. You can also type another date.',d):ask(s,'date','When would you like to train? Choose one, or type a date.',['As soon as possible','Weekdays','Weekends','Next month'])};

export const begin=(channel='web',phone,site)=>menu({channel,phone,dedupe:token()},site,'Hello! Welcome to HeavyGear Training. I’m GearBot, the automated booking assistant.');

// Answers a question without losing the customer's place in the booking.
const respond=(s,t,site)=>{
 const a=answer(t,s.course||s.about,site),middle=!['course','work','level','send'].includes(s.step);
 if(!a){
  if(middle)return ask({...s,question:[s.question,t].filter(Boolean).join(' ').slice(0,900)},s.step,['I don’t have the answer to that. I will send your question to HeavyGear with your booking, and a person will answer you.',s.prompt],s.options);
  return ask({...s,ask:t.slice(0,500),about:find(t)||s.about},'send','I don’t have the answer to that. Shall I send your question to HeavyGear, so a person can answer you on WhatsApp?',['Yes, send my question','See all machines','Talk to a person'])}
 if(a.all)return ask(s,'course',a.say,courses.map(c=>c.n));
 if(middle)return{...ask(s,s.step,[...a.say,s.prompt],s.options),person:a.person,page:a.page};
 const id=a.about,next=id?[book(id,site),...!/open dates|opens soon/.test(a.say[0])&&!soon(id,site)?['When can I start?']:[],...!/price/.test(a.say[0])?['What does it cost?']:[],'See all machines']:a.offer?a.offer.map(i=>course(i).n):start(site);
 return{...ask({...s,about:id},'course',a.say,next),person:a.person,page:a.page}};

export const step=(s,input,site)=>{
 let t=String(input).trim().slice(0,500);
 const n=/^\d{1,2}$/.test(t)&&s.options[+t-1];if(n)t=n;
 const low=t.toLowerCase(),picked=s.options.includes(t),yes=/^(yes|y|yeah|yep|ok|okay|sure|yebo|ewe|eya|ja|send)\b/.test(low);
 if(/^(start again|restart|menu|start|hi|hello)$/.test(low))return begin(s.channel,s.channel==='whatsapp'?s.phone:undefined,site);
 if(/talk to (a|some) ?(person|one|body)|speak to|call me|^(human|agent|person)$/.test(low))return{...ask(s,'course',`You can speak to us on ${localPhone(site?.whatsapp||PHONE)} by WhatsApp or phone. You can also carry on here.`,start(site)),person:true};
 if(!t)return ask(s,s.step,'Please type an answer.',s.options);
 if(low==='see all machines')return ask(s,'course','These are all our machines:',courses.map(c=>c.n));
 if(low==='help me choose'||(['course','send'].includes(s.step)&&wantsHelp(t)))return ask(s,'level','I can help with that. Have you operated a machine before?',['No, I’m a beginner','Yes, some experience']);
 if(!picked&&s.step!=='course'&&asks(t))return respond(s,t,site);
 switch(s.step){
 case'course':{
  if(/^(all|more|list)\b/.test(low))return ask(s,'course','These are all our machines:',courses.map(c=>c.n));
  const id=find(t),want=id&&datesIn(t,site?.open?.(id)||[])?t:null;
  if(picked&&id)return chose(s,id,site);
  if(!id&&s.about&&(yes||/^(book|join)\b/.test(low)))return chose(s,s.about,site);
  if(greeting(t))return ask(s,'course','Hello! Which machine do you want to train on? You can also ask me a question.',start(site));
  if(thanks(t))return ask(s,'course','It’s a pleasure. Is there anything else you want to know?',s.about?[book(s.about,site),'See all machines']:start(site));
  if(id&&!asks(t)&&(/\b(book|want|like|interested|enrol|register|join|do)\b/.test(low)||want||!answer(t,s.about,site)))return chose({...s,want},id,site);
  if(asks(t)||answer(t,s.about,site)||t.split(/\s+/).length>3)return respond(s,t,site);
  return ask(s,'course','I didn’t recognise that machine. Please choose one, or ask me a question.',start(site))}
 case'send':
  if(yes)return ask({...s,passing:true,course:s.about||null,question:s.ask},'name','What is your full name? HeavyGear uses your name and WhatsApp number only to answer you.');
  return step({...s,step:'course',options:[]},t,site);
 case'level':return ask({...s,novice:!/^(yes|some|i have)\b/.test(low)},'work','Where would you like to work?',[...places.map(p=>p[0]),'I’m not sure']);
 case'work':{
  const p=placeIn(t)||(/not sure|any|dont know|don’t know/.test(low)?places[1]:null);
  if(!p){const id=find(t);return id?chose(s,id,site):ask(s,'work','Please choose the kind of place you want to work in.',[...places.map(p=>p[0]),'I’m not sure'])}
  const x=suggest(p,s.novice,site);return ask(s,'course',[x.say,'Which one do you want to book?'],[...x.ids.map(i=>course(i).n),'See all machines'])}
 case'consent':{
  if(yes)return ask(s,'name','Great! What is your full name, as it appears on your ID?');
  const id=find(t);return id?chose(s,id,site):/^(choose|no|n)\b/.test(low)?menu(s,site):answer(t,s.course,site)?respond(s,t,site):ask(s,'consent','Please answer yes to carry on, or choose another machine.',s.options)}
 case'name':
  if(t.length<3||/\d/.test(t))return ask(s,'name','Please type your full name, using letters only.');
  s={...s,name:t.replace(/^(my name is|i am|i’m|i'm|this is)\s+/i,'')};
  if(s.passing&&s.phone)return{state:s,save:true};
  return s.phone?ask(s,'town',`Thanks, ${name1(s)}. Which town or city are you in?`):ask(s,'phone',`Thanks, ${name1(s)}. What is your WhatsApp number?`);
 case'phone':{
  const p=phoneOf(t);if(!p)return ask(s,'phone','That number doesn’t look right. Please type it like 082 123 4567.');
  return s.passing?{state:{...s,phone:p},save:true}:ask({...s,phone:p},'town','Which town or city are you in?')}
 case'town':if(s.wait)return summary({...s,town:t.slice(0,120),preferred:'Waiting list'});return ask({...s,town:t.slice(0,120)},'id','What is your ID or passport number? You can also give it to us later.',['Give it later']);
 case'id':{
  const later=/later|skip|^no$|dont have|don’t have|don't have/.test(low),id=later?null:idOf(t);
  return later||id?askDate({...s,idNumber:id},site):ask(s,'id','That ID number doesn’t look right. Please check it, or give it to us later.',['Give it later'])}
 case'date':{const open=free(s,site),d=datesIn(t,open);
  if(d?.one)return summary({...s,date:d.one,preferred:''});
  if(low==='none of these')return ask({...s,date:null},'date','Which date or days would suit you better? We will check if we can arrange it.',['Weekends','Next month','Later than that']);
  // A wish such as "Fridays" or "next week" brings up the open dates that fit, once.
  if(d?.some.length&&s.wish!==low&&!picked)return offer({...s,wish:low},'These dates have places:',d.some);
  return summary({...s,date:null,preferred:t.slice(0,120)})}
 case'confirm':return yes?{state:s,save:true}:ask(s,'confirm',s.passing?'Shall I send it?':'Please send your booking request, or start again.',s.options);
 default:return begin(s.channel,s.phone,site)}};

export const saved=(s,ref,link)=>ask({channel:s.channel,phone:s.channel==='whatsapp'?s.phone:undefined,dedupe:token()},'course',
 s.passing?`Thank you, ${name1(s)}! We have your question, and a person will answer you on WhatsApp. Your reference is ${ref}. You can also book a course here.`:s.wait?`Thank you, ${name1(s)}! You are on the ${course(s.course).n} waiting list. Your reference is ${ref}. We will message you when bookings open.`:s.date?`Thank you, ${name1(s)}! We are holding your place on ${dateText(s.date,true)}. Your reference is ${ref}. We will confirm it and the price on WhatsApp. You don’t pay anything before that.${link?`\nSee your booking: ${link}`:''}`:`Thank you, ${name1(s)}! We have your booking request. Your reference is ${ref}. We will contact you on WhatsApp to confirm the price, date and deposit. Your place is booked once we confirm it.`,['Start again','See all machines']);
