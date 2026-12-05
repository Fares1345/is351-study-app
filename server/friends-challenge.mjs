import {createHash, randomBytes, randomInt} from 'node:crypto';

export const ROOM_TTL = 7 * 24 * 60 * 60;
export const OPEN_WINDOW = 24 * 60 * 60 * 1000;
export const HOST_TIMEOUT = 75_000;
export const PRESENCE_UPDATE = 18_000;
const ONLINE_WINDOW = 35_000;
const LIVE_COUNTDOWN = 3_000;
const MAX_PLAYERS = 20;
const MAX_QUESTIONS = 50;
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const names = {
 midterm: ['Project Management Framework','Project Scope Management','Project Schedule Management','Project Cost Management'],
 final: ['Project Quality Management','Project Resource Management','Project Communications Management','Project Risk Management','Project Procurement Management','Project Stakeholder Management','Project Integration Management (2)']
};
const firstChapter = {midterm:1,final:5};

export class ChallengeError extends Error {
 constructor(code,status=400){super(code);this.status=status;}
}
const fail=(code,status)=>{throw new ChallengeError(code,status);};
const opaque=()=>randomBytes(9).toString('base64url');
export const hashToken=token=>createHash('sha256').update(token).digest('base64url');
export const validToken=token=>typeof token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(token);
export const validCode=code=>typeof code==='string'&&/^[2-9A-HJ-NP-Z]{8}$/.test(code);
export function roomCode(){
 return Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join('');
}
export function nickname(value){
 if(typeof value!=='string')fail('invalid_name');
 const normalized=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
 if(!/^[\p{L}\p{M}\p{N} ._-]{2,28}$/u.test(normalized)||!/[\p{L}\p{N}]/u.test(normalized))fail('invalid_name');
 return normalized;
}
export function createCatalog(banks){
 return Object.fromEntries(Object.entries(names).map(([exam,chapters])=>[exam,chapters.map((title,index)=>{
  const id=firstChapter[exam]+index;
  return {id,title,count:banks[exam].filter(question=>question.chapter===id).length};
 })]));
}
export function challengeConfig(input,catalog){
 const {exam,mode,chapters,size,duration}=input;
 if(!Object.hasOwn(catalog,exam)||!['live','open'].includes(mode)||!Array.isArray(chapters)||chapters.length===0||
    !Number.isInteger(size)||size<1||size>MAX_QUESTIONS||!Number.isInteger(duration)||duration<1||duration>60)fail('invalid_settings');
 const selected=new Set(chapters);
 const valid=catalog[exam].filter(chapter=>selected.has(chapter.id));
 if(valid.length!==selected.size||valid.reduce((sum,chapter)=>sum+chapter.count,0)<size)fail('invalid_settings');
 return {exam,mode,chapters:valid.map(chapter=>chapter.id),size,duration};
}
function shuffle(items){
 const result=[...items];
 for(let index=result.length-1;index>0;index--){
  const chosen=randomInt(index+1);
  [result[index],result[chosen]]=[result[chosen],result[index]];
 }
 return result;
}
export function buildDeck(banks,config,previous=[]){
 const pool=banks[config.exam].filter(question=>config.chapters.includes(question.chapter));
 const prior=new Set(previous.map(item=>item.bankId));
 const fresh=pool.filter(question=>!prior.has(question.id));
 if(prior.size&&fresh.length<config.size)fail('no_new_questions',409);
 return shuffle(fresh).slice(0,config.size).map(question=>{
  const options=shuffle(question.options).map(option=>({id:opaque(),original:option.id,text:option.text}));
  const {id:correct}=options.find(option=>option.original===question.correctAnswer);
  const figure=question.questionFigure;
  return {
   id:opaque(),bankId:question.id,chapter:question.chapter,stem:question.stem,
   options:options.map(({id,text})=>({id,text})),correct,explanation:question.explanationEn||question.explanation||'',
   ...(question.questionContext?{context:question.questionContext}:{}),
   ...(figure&&/^assets\/[\w.-]+\.png$/.test(figure.src)?{figure:{src:figure.src,alt:figure.alt}}:{})
  };
 });
}
export function duplicateDeck(deck){
 return deck.map(question=>{
  const options=question.options.map(option=>({...option,id:opaque()}));
  return {...question,id:opaque(),options,correct:options[question.options.findIndex(option=>option.id===question.correct)].id};
 });
}
export function newRoom(code,config,deck,owner,now){
 return {version:0,code,config,deck,rules:'speed',hostId:owner.id,openedAt:null,startsAt:null,endsAt:null,registrationClosed:false,finishedAt:null,nextCode:null,
  members:[makePlayer(owner.name,owner.tokenHash,now,owner.id)]};
}
function makePlayer(name,tokenHash,now,id=opaque()){
 return {id,name,tokenHash,joinedAt:now,lastSeen:now,ready:false,startedAt:null,submittedAt:null,score:null,answers:{},questionIndex:0,questionOpenedAt:null};
}
export function joinRoom(room,tokenHash,name,now){
 const member=room.members.find(player=>player.tokenHash===tokenHash);
 if(member)return member;
 if(room.finishedAt!==null||room.registrationClosed||(room.openedAt!==null&&room.config.mode==='live'))fail('join_closed',409);
 if(room.openedAt!==null&&now>room.endsAt-room.config.duration*60_000)fail('join_closed',409);
 if(room.members.length>=MAX_PLAYERS)fail('room_full',409);
 if(room.members.some(player=>player.name.toLowerCase()===name.toLowerCase()))fail('name_taken',409);
 const added=makePlayer(name,tokenHash,now);
 room.members.push(added);
 return added;
}
function deadline(room,member){
 if(member.startedAt===null)return null;
 return room.config.mode==='live'?room.endsAt:Math.min(room.endsAt,member.startedAt+room.config.duration*60_000);
}
function lockAttempt(room,member,now){
 if(member.submittedAt!==null)return;
 member.submittedAt=now;
 member.score=room.deck.reduce((score,item)=>score+Number(member.answers[item.id]?.option===item.correct),0);
}
export function advanceRoom(room,now){
 if(room.finishedAt!==null)return false;
 if(room.openedAt===null){
  if(room.config.mode!=='live'||room.members.length<2||!room.members.every(player=>player.ready&&now-player.lastSeen<ONLINE_WINDOW))return false;
  room.openedAt=now;
  room.startsAt=now+LIVE_COUNTDOWN;
  room.endsAt=room.startsAt+room.config.duration*60_000;
  for(const player of room.members)player.startedAt=room.startsAt;
  return true;
 }
 let changed=false;
 for(const member of room.members){
  const until=deadline(room,member);
  if(until!==null&&member.submittedAt===null&&now>=until){lockAttempt(room,member,until);changed=true;}
 }
 const allSubmitted=room.members.every(member=>member.submittedAt!==null);
 if(now>=room.endsAt||((room.config.mode==='live'||room.registrationClosed)&&allSubmitted)){
  for(const member of room.members){
   if(member.submittedAt===null)lockAttempt(room,member,room.endsAt);
  }
  room.finishedAt=Math.min(now,room.endsAt);
  return true;
 }
 return changed;
}
export function roomPhase(room,now){
 if(room.finishedAt!==null)return 'finished';
 if(room.openedAt===null)return 'lobby';
 if(room.startsAt!==null&&now<room.startsAt)return 'countdown';
 return 'active';
}
export function mayClaim(room,member,now){
 const host=room.members.find(player=>player.id===room.hostId);
 return host.id!==member.id&&now-host.lastSeen>=HOST_TIMEOUT;
}
export function applyAction(room,member,action,input,now){
 const owner=member.id===room.hostId;
 const phase=roomPhase(room,now);
 if(action==='state')return false;
 if(action==='deck'){
  if(room.rules!=='speed'||phase!=='active'||member.startedAt===null||member.submittedAt!==null||member.questionOpenedAt!==null)return false;
  member.questionOpenedAt=now;
  return true;
 }
 if(action==='claim'){
  if(!mayClaim(room,member,now))fail('host_online',409);
  room.hostId=member.id;
  return true;
 }
 if(action==='leave'){
  if(phase!=='lobby')fail('already_started',409);
  room.members=room.members.filter(player=>player.id!==member.id);
  if(!room.members.length){room.finishedAt=now;room.registrationClosed=true;}
  else if(owner)room.hostId=room.members[0].id;
  return true;
 }
 if(action==='ready'){
  if(phase!=='lobby'||typeof input.ready!=='boolean')fail('already_started',409);
  if(member.ready===input.ready)return false;
  member.ready=input.ready;
  return true;
 }
 if(action==='start'){
  if(!owner)fail('host_only',403);
  if(phase!=='lobby')fail('already_started',409);
  if(room.config.mode==='live')fail('wait_for_ready',409);
  room.openedAt=now;
  room.endsAt=now+OPEN_WINDOW;
  return true;
 }
 if(action==='begin'){
  if(room.config.mode!=='open'||phase!=='active')fail('not_started',409);
  if(member.startedAt!==null)return false;
  if(now>room.endsAt-room.config.duration*60_000)fail('too_late',409);
  member.startedAt=now;
  return true;
 }
 if(action==='close'){
  if(!owner)fail('host_only',403);
  if(room.config.mode!=='open'||phase!=='active')fail('not_started',409);
  if(room.registrationClosed)return false;
  room.registrationClosed=true;
  return true;
 }
 if(action==='answer'||action==='submit'||action==='next'){
  if(member.submittedAt!==null){
   if(action==='submit')return false;
   fail('already_submitted',409);
  }
  const until=deadline(room,member);
  if(phase!=='active'||until===null||now<member.startedAt||now>=until)fail('not_accepting_answers',409);
  if(action==='next'){
   if(room.rules!=='speed'||!Number.isInteger(input.index))fail('invalid_answer');
   if(input.index<member.questionIndex)return false;
   if(input.index!==member.questionIndex||!member.answers[room.deck[member.questionIndex].id])fail('answer_required',409);
   member.questionIndex++;
   member.questionOpenedAt=now;
   return true;
  }
  if(action==='submit'){
   if(room.rules==='speed')fail('answer_required',409);
   lockAttempt(room,member,now);
   return true;
  }
  const question=room.deck.find(item=>item.id===input.item);
  const {option,revision}=input;
  if(!question||!question.options.some(choice=>choice.id===option)||!Number.isInteger(revision)||revision<1||revision>1_000_000)fail('invalid_answer');
  if(room.rules==='speed'){
   if(member.answers[question.id])return false;
   if(room.deck[member.questionIndex]!==question||member.questionOpenedAt===null)fail('answer_required',409);
   const milliseconds=Math.max(0,now-member.questionOpenedAt);
   const correct=option===question.correct;
   const bonusWindow=Math.min(20_000,room.config.duration*60_000/room.config.size);
   const points=correct?500+Math.round(500*Math.max(0,1-milliseconds/bonusWindow)):0;
   member.answers[question.id]={option,revision,milliseconds,points};
   if(member.questionIndex+1===room.deck.length)lockAttempt(room,member,now);
   return true;
  }
  if((member.answers[question.id]?.revision??0)>=revision)return false;
  member.answers[question.id]={option,revision};
  return true;
 }
 fail('unknown_action',404);
}
function publicQuestion({id,chapter,stem,options,context,figure}){
 return {id,chapter,stem,options,...(context?{context}:{}),...(figure?{figure}:{})};
}
function elapsed(member){
 return member.startedAt===null||member.submittedAt===null?null:Math.max(0,member.submittedAt-member.startedAt);
}
function earned(member){
 return Object.values(member.answers).reduce((sum,answer)=>sum+(answer.points??0),0);
}
function results(room,member){
 const speed=room.rules==='speed';
 const compareTime=(a,b)=>(a.elapsed??Infinity)-(b.elapsed??Infinity)||0;
 const order=(a,b)=>speed?(b.points-a.points||compareTime(a,b)||b.score-a.score):(b.score-a.score||compareTime(a,b));
 const leaders=room.members.map(player=>({id:player.id,name:player.name,score:player.score,elapsed:elapsed(player),...(speed?{points:earned(player)}:{})})).sort(order);
 for(let index=0;index<leaders.length;index++)leaders[index].rank=index>0&&order(leaders[index-1],leaders[index])===0?leaders[index-1].rank:index+1;
 const review=room.deck.map(item=>{
  let correctCount=0,wrongCount=0,unanswered=0;
  for(const player of room.members){
   const answer=player.answers[item.id]?.option;
   if(!answer)unanswered++;
   else if(answer===item.correct)correctCount++;
   else wrongCount++;
  }
  return {...publicQuestion(item),correct:item.correct,explanation:item.explanation,correctCount,wrongCount,unanswered,selected:member.answers[item.id]?.option??null};
 });
 return {leaders,review};
}
export function roomView(room,member,now,withDeck=false){
 const phase=roomPhase(room,now);
 const speed=room.rules==='speed';
 const view={
  code:room.code,version:room.version,config:room.config,rules:room.rules??'classic',hostId:room.hostId,phase,startsAt:room.startsAt,endsAt:room.endsAt,serverNow:now,registrationClosed:room.registrationClosed,
  nextCode:room.nextCode,canClaim:mayClaim(room,member,now),canBegin:phase==='active'&&room.config.mode==='open'&&member.startedAt===null&&now<=room.endsAt-room.config.duration*60_000,
  me:{id:member.id,ready:member.ready,startedAt:member.startedAt,submittedAt:member.submittedAt,deadline:deadline(room,member),answers:member.answers},
  players:room.members.map(player=>({id:player.id,name:player.name,online:now-player.lastSeen<ONLINE_WINDOW,ready:player.ready,
   started:player.startedAt!==null,submitted:player.submittedAt!==null,answered:Object.keys(player.answers).length}))
 };
 if(speed){
  const item=room.deck[member.questionIndex],answer=member.answers[item.id];
  view.me.questionIndex=member.questionIndex;
  view.me.points=earned(member);
  view.me.feedback=answer?{matched:answer.option===item.correct,points:answer.points,milliseconds:answer.milliseconds}:null;
  if(withDeck&&phase==='active'&&member.startedAt!==null&&member.submittedAt===null&&member.questionOpenedAt!==null){
   view.question=publicQuestion(item);
  }
 }else if(withDeck&&phase==='active'&&member.startedAt!==null&&member.submittedAt===null)view.questions=room.deck.map(publicQuestion);
 if(member.submittedAt!==null)view.me.result={score:member.score,elapsed:elapsed(member)};
 if(phase==='finished'&&withDeck)Object.assign(view,results(room,member));
 return view;
}
