// The GearBot chat window. The conversation itself is scripted in lib/bot.mjs.
{
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const wa=(text)=>`https://wa.me/${window.hgPhone||'27786101360'}?text=`+encodeURIComponent(text);
const open=el('button',{id:'gb-open',className:'btn',textContent:'Book with GearBot'});document.body.append(open);
let box,log,input,state,busy;
const add=(t,me)=>{log.append(el('p',{textContent:t,className:me?'me':''}));log.scrollTop=1e9};
const send=async text=>{
 if(busy)return;busy=true;log.querySelector('.opts')?.remove();if(text)add(text,true);
 const wait=el('p',{textContent:'Typing…'});log.append(wait);log.scrollTop=1e9;
 let d;try{const r=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({state,text})});d=await r.json();if(!r.ok)throw Error(d.error)}
 catch(e){d={replies:[e instanceof TypeError||e instanceof SyntaxError?'I can’t connect right now. Please try again, or message us on WhatsApp.':e.message],options:text?[text]:[],person:true}}
 wait.remove();busy=false;if(d.state)state=d.state;d.replies.forEach(t=>add(t));
 const o=el('div',{className:'opts'});
 if(d.page)o.append(el('a',{href:d.page,textContent:'Open the page'}));
 if(d.link)o.append(el('a',{href:d.link,textContent:'See your booking'}));
 if(d.ref)o.append(el('a',{href:wa(`Hi HeavyGear, I sent you a message with GearBot${d.course?` about ${d.course} training`:''}. My reference is ${d.ref}.`),target:'_blank',rel:'noopener',textContent:'Tell us on WhatsApp'}));
 if(d.person)o.append(el('a',{href:wa('Hi HeavyGear, I have a question about training.'),target:'_blank',rel:'noopener',textContent:'Open WhatsApp'}));
 for(const t of d.options)o.append(el('button',{type:'button',textContent:t,onclick:()=>send(t)}));
 if(o.children.length)log.append(o);
 // Long lists start at their first line, so the question stays in view.
 if(d.options.length>6)o.previousElementSibling.scrollIntoView({block:'start'});else log.scrollTop=1e9};
const shut=()=>{box.hidden=true;open.hidden=false;open.focus()};
open.onclick=()=>{open.hidden=true;
 if(!box){log=el('div',{className:'log'});log.setAttribute('role','log');input=el('input',{autocomplete:'off',maxLength:500,placeholder:'Message'});input.setAttribute('aria-label','Message');
  const top=el('div',{className:'top'});top.append(document.querySelector('.logo svg').cloneNode(true),el('div',{},el('strong',{textContent:'GearBot'}),el('small',{textContent:'Automated booking assistant'})));
  const x=el('button',{type:'button',textContent:'×',onclick:shut});x.setAttribute('aria-label','Close chat');top.append(x);
  const form=el('form',{},input,el('button',{className:'btn',textContent:'Send'}));form.onsubmit=e=>{e.preventDefault();const t=input.value.trim();if(t&&!busy){input.value='';send(t)}};
  box=el('section',{id:'gb'},top,log,form);box.setAttribute('aria-label','GearBot chat');box.onkeydown=e=>{if(e.key==='Escape')shut()};document.body.append(box);send()}
 box.hidden=false;if(matchMedia('(min-width:700px)').matches)input.focus()};
}
