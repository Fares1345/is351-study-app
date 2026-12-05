import {homeView,roomScreen,timerText,inviteAddress} from './challenge-view.js?v=2';

const root=document.getElementById('challenge-view'),notice=document.getElementById('challenge-notice');
const codePattern=/^[2-9A-HJ-NP-Z]{8}$/;
const exam=new URLSearchParams(location.search).get('exam');
const validExam=exam==='midterm'||exam==='final';
const storageKey='is351-challenge-v1:'+exam+':';
const read=(key,fallback=null)=>{
 try{return JSON.parse(localStorage.getItem(storageKey+key))??fallback;}catch{return fallback;}
};
function write(key,value){
 try{localStorage.setItem(storageKey+key,JSON.stringify(value));return true;}catch{return false;}
}
function erase(key){try{localStorage.removeItem(storageKey+key);}catch{}}
const model={
 catalog:null,form:{exam,checked:[],mode:'live',name:'',size:10,duration:12},invite:'',inviteInfo:null,inviteError:'',lastCode:read('last'),
 joinName:read('nickname',''),joinCode:'',room:null,deck:null,speedQuestion:null,index:0,record:null,code:'',busy:false,sending:false,online:navigator.onLine,
 filter:'all',celebrate:false,time:0
};
let route=0,lastRender='',pollTimer,toastTimer,clock,onlineRefresh=null,flushTask=null;
const messages={
 access_denied:'ما لقينا دخولك في هذه الغرفة. انضم من جديد إذا التسجيل لسه مفتوح.',
 already_started:'التحدي بدأ بالفعل.', already_submitted:'الاختبار تسلّم. ما تقدر تعدّل إجاباتك.',
 host_only:'صاحب الغرفة هو اللي يقدر يسوي هذا الإجراء.', host_online:'صاحب الغرفة ما زال موجودًا.',
 invalid_answer:'تعذّر حفظ هذا الاختيار.', answer_required:'جاوب عن السؤال الحالي أولًا.', invalid_code:'تأكد أن رمز الغرفة مكوّن من ٨ خانات.',
 invalid_exam:'افتح تحدي الأصدقاء من قسم الاختبار.',
 invalid_name:'اختر اسمًا من حرفين إلى ٢٨ بحروف أو أرقام.', invalid_settings:'راجع الفصول وعدد الأسئلة والمدة.',
 join_closed:'الانضمام إلى هذا التحدي مغلق.', name_taken:'هذا الاسم مستخدم في الغرفة. اختر اسمًا ثانيًا.',
 wait_for_ready:'يبدأ المباشر تلقائيًا لما يكون فيه لاعبان على الأقل والجميع جاهزين.', no_new_questions:'ما فيه أسئلة مختلفة كفاية بنفس الإعدادات. تقدر تعيد بنفس الأسئلة أو تنشئ غرفة بإعدادات جديدة.',
 not_accepting_answers:'انتهى وقت استقبال الإجابات.', not_finished:'التحدي لا يزال مستمرًا.', not_started:'التحدي ما بدأ.',
 rate_limited:'المحاولات كثيرة. انتظر قليلًا وجرّب مجددًا.', room_full:'الغرفة مكتملة.', room_missing:'الغرفة غير موجودة أو انتهت صلاحيتها.',
 storage_unavailable:'خدمة التحديات غير متاحة حاليًا.', try_again:'الغرفة مشغولة. جرّب مرة ثانية.', network:'تعذّر الاتصال. جرّب مرة ثانية.'
};
function say(text){
 notice.textContent=text;
 clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>{notice.textContent='';},4900);
}
function sayError(error){say(messages[error.code]??'تعذّر تنفيذ الطلب. جرّب مرة ثانية.');}
class RequestError extends Error{
 constructor(code,status=0){super(code);this.code=code;this.status=status;}
}
async function request(action,body,token){
 let response;
 try{
  const headers=body===undefined?{}:{'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  response=await fetch('api/challenge/'+action+'?exam='+exam,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),
   cache:'no-store',signal:AbortSignal.timeout(10_000)});
 }catch{throw new RequestError('network');}
 let result;
 try{result=await response.json();}catch{throw new RequestError('storage_unavailable',response.status);}
 if(!response.ok)throw new RequestError(result.error,response.status);
 return result;
}
function api(action,body={},session=model.record){
 return request(action,{code:session.code,...body},session.token);
}
function token(){
 return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function updateClock(serverNow,received=performance.now()){
 clock={server:serverNow,local:received};
}
function now(){return clock?clock.server+performance.now()-clock.local:Date.now();}
function recordKey(code){return 'room:'+code;}
function keep(){
 const record=model.record;
 if(!record)return;
 record.latest=model.room;
 record.deck=model.deck;
 record.speedQuestion=model.speedQuestion;
 record.index=model.index;
 record.savedAt=Date.now();
 if(!write(recordKey(record.code),record)&&Object.keys(record.pending).length&&!record.saveWarning){
  record.saveWarning=true;
  say('التخزين على هذا الجهاز غير متاح. خل الصفحة مفتوحة عشان تبقى الإجابات المعلّقة.');
 }
}
function setAddress(code){
 const url=new URL(location.href);
 url.hash=code||'';
 history.replaceState(null,'',url);
}
function copy(text){
 if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text);
 const field=document.createElement('textarea');field.value=text;
 notice.append(field);field.select();
 try{if(!document.execCommand('copy'))throw Error();}finally{field.remove();}
 return Promise.resolve();
}
function timeFields(){
 if(!model.room)return;
 model.time=now();
 const countdown=document.getElementById('challenge-countdown');
 if(countdown)countdown.textContent=String(Math.max(0,Math.ceil((model.room.startsAt-model.time)/1000)));
 const timer=document.getElementById('challenge-timer');
 if(timer){
  const remaining=model.room.me.deadline-model.time;
  timer.textContent=timerText(remaining);
  timer.dataset.urgent=String(remaining<15_000);
 }
}
function rememberFocus(){
 const current=document.activeElement;
 if(!current||!root.contains(current)||!current.dataset.action)return null;
 return Object.entries(current.dataset).filter(([key])=>['action','option','index','filter','kind'].includes(key));
}
function restoreFocus(keys){
 if(!keys?.length)return;
 const target=Array.from(root.querySelectorAll('[data-action]')).find(item=>keys.every(([key,value])=>item.dataset[key]===value));
 target?.focus({preventScroll:true});
}
function render(force=false){
 if(!model.room){
  root.innerHTML=homeView(model);
  lastRender='';
  return;
 }
 const {room,record}=model;
 model.time=now();
 const signature=JSON.stringify([room.version,room.phase,room.canClaim,room.canBegin,room.nextCode,room.players,Boolean(room.leaders),model.online,model.index,model.filter,record.pending,model.deck?.length,model.speedQuestion?.id]);
 if(!force&&signature===lastRender){timeFields();return;}
 const focus=rememberFocus();
 const open=Array.from(root.querySelectorAll('details[open]'),item=>item.dataset.review);
 root.innerHTML=roomScreen(model);
 for(const item of root.querySelectorAll('details'))if(open.includes(item.dataset.review))item.open=true;
 model.celebrate=false;
 lastRender=signature;
 restoreFocus(focus);
 timeFields();
}
function useUpdate(result,record){
 if(model.record!==record||result.code!==record.code)return;
 if(model.room&&(result.version<model.room.version||(result.version===model.room.version&&result.serverNow<model.room.serverNow)))return;
 const old=model.room;
 const needsResults=result.phase==='finished';
 if(needsResults&&!result.leaders&&old?.leaders)Object.assign(result,{leaders:old.leaders,review:old.review});
 if(result.questions){
  model.deck=result.questions;
  delete result.questions;
  model.index=Math.min(model.index,model.deck.length-1);
 }
 if(result.rules==='speed'){
  if(result.question)model.speedQuestion=result.question;
  else if(old?.me.questionIndex!==result.me.questionIndex)model.speedQuestion=null;
  delete result.question;
 }
 if(result.leaders&&!old?.leaders)model.celebrate=true;
 model.room=result;
 model.online=true;
 updateClock(result.serverNow);
 let missed=0;
 for(const [id,entry] of Object.entries(record.pending)){
  if((result.me.answers[id]?.revision??0)>=entry.revision)delete record.pending[id];
  else if(result.me.submittedAt!==null){delete record.pending[id];missed++;}
 }
 if(missed)say('انتهى الوقت قبل مزامنة '+missed+' من إجاباتك.');
 keep();
 render();
}
function markOffline(error){
 if(!error.status||error.status>=500){
  model.online=false;
  if(model.room)render();
 }
}
function schedule(delay){
 clearTimeout(pollTimer);
 if(model.record)pollTimer=setTimeout(()=>void sync(),delay);
}
function normalInterval(){
 if(model.room?.phase==='lobby'&&model.room.config.mode==='live'&&model.room.me.ready)return 1100;
 if(model.room?.phase==='countdown')return 750;
 if(document.hidden)return 14_000;
 if(model.room?.phase==='finished')return model.room.nextCode?35_000:13_000;
 if(model.room?.me.submittedAt===null&&model.room?.me.deadline&&model.room.me.deadline-now()<=4500)return 950;
 if(model.room?.phase==='active'&&model.room.config.mode==='open'&&(model.room.me.startedAt===null||model.room.me.submittedAt!==null))return 12_000;
 return model.room?.phase==='active'?2900:4200;
}
function needDeck(room){
 const loaded=room.rules==='speed'?model.speedQuestion:model.deck;
 return (room.phase==='active'&&room.me.startedAt!==null&&room.me.submittedAt===null&&!loaded)||(room.phase==='finished'&&!room.review);
}
async function sync(){
 const record=model.record;
 if(!record||onlineRefresh)return;
 const work=(async()=>{
  try{
   if(Object.keys(record.pending).length&&model.room?.me.submittedAt===null)await flush(record);
   if(model.record!==record)return;
   const upcoming=model.room?.phase==='countdown'&&model.room.startsAt<=now();
   const action=model.room&&(upcoming||needDeck(model.room))?'deck':'state';
   useUpdate(await api(action,{},record),record);
   if(model.record===record&&model.room&&needDeck(model.room)&&action!=='deck'){
    useUpdate(await api('deck',{},record),record);
   }
  }catch(error){
   if(model.record!==record)return;
   markOffline(error);
   if(error.code==='room_missing'||error.code==='access_denied'){
    erase(recordKey(record.code));
    if(model.lastCode===record.code){erase('last');model.lastCode=null;}
    showHome(record.code);
    sayError(error);
   }else if(!model.room){
    root.innerHTML='<section class="panel"><h1>تعذّر فتح الغرفة</h1><p class="challenge-meta">حاول الاتصال مرة ثانية.</p><div class="challenge-actions"><button data-action="retry" class="primary">أعد المحاولة</button><a class="challenge-button" href="#">ارجع</a></div></section>';
   }
  }
 })();
 onlineRefresh=work;
 try{await work;}finally{onlineRefresh=null;schedule(model.record===record?normalInterval():100);}
}
function activate(view,record){
 route++;
 model.record=record;
 model.room=record.latest??null;
 model.deck=record.deck??null;
 model.speedQuestion=record.speedQuestion??null;
 model.code=record.code;
 model.index=record.index??0;
 model.lastCode=record.code;
 model.online=navigator.onLine;
 model.filter='all';
 write('last',record.code);
 write('nickname',record.name);
 setAddress(record.code);
 if(view)useUpdate(view,record);
 else if(model.room){
  updateClock(model.room.serverNow+Math.max(0,Date.now()-record.savedAt));
  render(true);
 }else root.innerHTML='<p role="status">جارٍ فتح غرفة التحدي…</p>';
 schedule(view?normalInterval():0);
}
async function loadInvite(code,version){
 try{
  const info=await request('preview',{code});
  if(route!==version)return;
  model.inviteInfo=info;
  model.inviteError=info.joinable?'':messages.join_closed;
 }catch(error){
  if(route!==version)return;
  model.inviteError=messages[error.code]??'تعذّر فتح الدعوة.';
 }
 if(route===version)render();
}
function showHome(code=''){
 route++;
 clearTimeout(pollTimer);
 Object.assign(model,{code:'',room:null,deck:null,speedQuestion:null,record:null,invite:code,inviteInfo:null,inviteError:'',joinCode:code,index:0});
 clock=null;
 setAddress(code);
 render();
 if(code)void loadInvite(code,route);
}
function navigate(){
 const code=location.hash.slice(1).toUpperCase();
 if(!codePattern.test(code)){showHome();return;}
 const cached=read(recordKey(code));
 if(cached?.token){activate(null,cached);return;}
 if(model.room)model.joinName=read('nickname','');
 showHome(code);
}
function formChanged(event){
 const target=event.target,form=target.form;
 if(form?.id==='challenge-join'){
  if(target.name==='code')model.joinCode=target.value.toUpperCase();
  if(target.name==='name')model.joinName=target.value;
  return;
 }
 if(form?.id!=='challenge-create')return;
 const field=target.name;
 if(field==='chapter'){
  if(event.type!=='change')return;
  model.form.checked=Array.from(form.querySelectorAll('[name=chapter]:checked'),box=>Number(box.value));
 }else{
  model.form[field]=target.type==='number'?target.valueAsNumber||'':target.value;
  if(field!=='mode'||event.type!=='change')return;
 }
 if(model.catalog){
  const max=model.catalog[model.form.exam].filter(item=>model.form.checked.includes(item.id)).reduce((sum,item)=>sum+item.count,0);
  if(max)model.form.size=Math.min(Number(model.form.size)||1,50,max);
 }
 render();
 const next=root.querySelector('#challenge-create [name="'+field+'"]'+(field==='chapter'?'[value="'+target.value+'"]':''));
 next?.focus({preventScroll:true});
}
root.addEventListener('input',formChanged);
root.addEventListener('change',formChanged);
root.addEventListener('submit',async event=>{
 const form=event.target;
 if(!['challenge-create','challenge-join'].includes(form.id))return;
 event.preventDefault();
 if(model.busy)return;
 const values=new FormData(form),name=String(values.get('name')).trim();
 const isHost=form.id==='challenge-create',code=String(values.get('code')||'').toUpperCase().trim();
 if(!isHost&&!codePattern.test(code)){say(messages.invalid_code);return;}
 const saved=isHost?null:read(recordKey(code)),secret=saved?.token??token(),version=route;
 model.busy=true;
 const submit=form.querySelector('button');
 submit.disabled=true;
 try{
  const response=isHost?await request('create',{name,mode:values.get('mode'),chapters:values.getAll('chapter').map(Number),
   size:Number(values.get('size')),duration:Number(values.get('duration'))},secret):await request('join',{code,name},secret);
  if(route===version)activate(response,saved??{code:response.code,token:secret,name,pending:{}});
 }catch(error){if(route===version)sayError(error);}
 finally{model.busy=false;submit.disabled=false;if(!model.room&&route===version)render();}
});
function focusQuestion(index){
 model.index=index;
 keep();
 render();
 document.getElementById('challenge-question-title')?.focus({preventScroll:true});
}
function queueAnswer(option){
 const {room,deck,index,record,speedQuestion}=model;
 if(room.me.submittedAt!==null||now()>=room.me.deadline){say(messages.not_accepting_answers);schedule(0);return;}
 const speed=room.rules==='speed',item=speed?speedQuestion.id:deck[index].id;
 const previous=record.pending[item]??room.me.answers[item];
 if(speed&&previous)return;
 if(previous?.option===option)return;
 record.pending[item]={option,revision:(previous?.revision??0)+1};
 keep();
 render();
 if(navigator.onLine)void flush(record);
}
function flush(record){
 if(flushTask?.record===record)return flushTask.promise;
 const promise=(async()=>{
  while(model.record===record&&Object.keys(record.pending).length){
   const [item,entry]=Object.entries(record.pending)[0];
   try{useUpdate(await api('answer',{item,...entry},record),record);}
   catch(error){
    if(model.record!==record)return false;
    markOffline(error);
    if(error.code==='already_submitted'||error.code==='not_accepting_answers'){schedule(0);}
    else if(error.code==='invalid_answer'){delete record.pending[item];keep();render();sayError(error);}
    return false;
   }
  }
  return true;
 })();
 const task={record,promise};
 flushTask=task;
 void promise.finally(()=>{if(flushTask===task)flushTask=null;});
 return promise;
}
async function perform(action,data={}){
 const record=model.record;
 if(!record||model.sending)return;
 model.sending=true;
 try{
  if(action==='submit'){
   if(!window.confirm('تسلّم الاختبار الآن؟ بعد التسليم ما تقدر تغيّر إجاباتك.'))return;
   if(!await flush(record)){say('باقي إجابات تنتظر المزامنة. حاول التسليم بعد عودة الاتصال.');return;}
  }
  if(action==='close'&&!window.confirm('تغلق الانضمام؟ المشاركون الموجودون يقدرون يكملون محاولاتهم.'))return;
  const result=await api(action,data,record);
  if(model.record!==record)return;
  if(action==='leave'){
   erase(recordKey(record.code));
   if(model.lastCode===record.code){erase('last');model.lastCode=null;}
   showHome();return;
  }
  if(action==='rematch'){
   const next={code:result.code,token:record.token,name:record.name,pending:{}};
   write(recordKey(next.code),next);
   activate(null,next);
   return;
  }
  useUpdate(result,record);
  if(needDeck(model.room))schedule(0);
  else if(action==='ready'||action==='start')schedule(normalInterval());
  if(action==='next')document.getElementById('challenge-question-title')?.focus({preventScroll:true});
 }catch(error){markOffline(error);sayError(error);schedule(900);}
 finally{model.sending=false;}
}
root.addEventListener('click',event=>{
 const control=event.target.closest('[data-action]');
 if(!control||control.disabled)return;
 const {action,option,index,filter,kind,text}=control.dataset;
 if(action==='retry'){schedule(0);return;}
 if(!model.room)return;
 if(action==='answer'){queueAnswer(option);return;}
 if(action==='next-speed'){void perform('next',{index:model.room.me.questionIndex});return;}
 if(action==='previous'||action==='next'||action==='jump'){
  focusQuestion(action==='jump'?Number(index):model.index+(action==='next'?1:-1));return;
 }
 if(action==='filter'){model.filter=filter;render();return;}
 if(action==='copy'||action==='copy-result'){
  void copy(action==='copy'?inviteAddress(model.code,exam):text).then(()=>say('تم النسخ.')).catch(()=>say('تعذّر النسخ من هذا المتصفح.'));
  return;
 }
 const data=action==='ready'?{ready:!model.room.me.ready}:action==='rematch'?{kind}:{};
 void perform(action,data);
});
window.addEventListener('hashchange',navigate);
window.addEventListener('online',()=>{if(model.record)schedule(0);});
window.addEventListener('offline',()=>{model.online=false;if(model.room)render();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&model.record)schedule(0);});
setInterval(timeFields,220);
if(!validExam){
 location.replace('./#exams');
}else{
 document.getElementById('challenge-back').href='./#'+exam;
 try{
  const key=exam==='midterm'?'is351-study-v1':'is351-final-v1';
  const theme=JSON.parse(localStorage.getItem(key))?.theme;
  if(theme)document.documentElement.dataset.theme=theme;
 }catch{}
 navigate();
 try{
  const {catalog}=await request('catalog');
  model.catalog=catalog;
  model.form.checked=catalog[exam].map(item=>item.id);
  if(!model.room&&!model.record)render();
 }catch(error){sayError(error);}
}
