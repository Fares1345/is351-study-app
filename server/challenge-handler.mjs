import {randomUUID} from 'node:crypto';
import {
 ChallengeError,ROOM_TTL,PRESENCE_UPDATE,validToken,validCode,nickname,hashToken,roomCode,createCatalog,challengeConfig,
 buildDeck,duplicateDeck,newRoom,joinRoom,advanceRoom,applyAction,roomPhase,roomView
} from './friends-challenge.mjs';
import {createChallengeStore} from './challenge-redis.mjs';

const maxAttempts=14;
const actions=new Set(['create','preview','join','state','deck','ready','start','begin','answer','next','submit','close','leave','claim','rematch']);
const reject=(code,status)=>{throw new ChallengeError(code,status);};
const remain=(room,now)=>Math.max(1,Math.ceil((room.expiresAt-now)/1000));
const withExpiry=(room,now)=>({...room,expiresAt:now+ROOM_TTL*1000});
const playerFor=(room,tokenHash)=>room.members.find(player=>player.tokenHash===tokenHash);
const wait=attempt=>new Promise(resolve=>setTimeout(resolve,Math.min(55,5*attempt)+Math.random()*12));
async function readBody(req){
 const limit=2200;
 try{
  let body=req.body;
  if(body===undefined){
   const chunks=[];
   let length=0;
   for await(const chunk of req){
    length+=Buffer.byteLength(chunk);
    if(length>limit)reject('invalid_request',400);
    chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));
   }
   body=Buffer.concat(chunks).toString('utf8');
  }
  if(Buffer.isBuffer(body))body=body.toString('utf8');
  if(typeof body==='string'){
   if(Buffer.byteLength(body)>limit)reject('invalid_request',400);
   body=JSON.parse(body);
  }
  if(!body||typeof body!=='object'||Array.isArray(body)||Buffer.byteLength(JSON.stringify(body))>limit)reject('invalid_request',400);
  return body;
 }catch(error){
  if(error instanceof ChallengeError)throw error;
  reject('invalid_request',400);
 }
}
export function createChallengeHandler({banks,store,now=Date.now,logger=console}){
 const catalog=createCatalog(banks);
 return async(req,res)=>{
  const send=(status,payload)=>{
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Authorization'});
   res.end(JSON.stringify(payload));
  };
  try{
   const url=new URL(req.url,'http://localhost');
   const action=url.pathname.split('/').at(-1),exam=url.searchParams.get('exam');
   if(!Object.hasOwn(catalog,exam))return send(400,{error:'invalid_exam'});
   if(action==='catalog')return req.method==='GET'?send(200,{catalog:{[exam]:catalog[exam]}}):send(405,{error:'method'});
   if(!actions.has(action))return send(404,{error:'unknown_action'});
   if(req.method!=='POST')return send(405,{error:'method'});
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'invalid_request'});
   if(req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'invalid_request'});
   const db=store||createChallengeStore();
   const input=await readBody(req);
   const token=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]+)$/)?.[1];
   const address=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'local';
   if(action!=='preview'&&!validToken(token))reject('access_denied',401);
   const auth=token?hashToken(token):null;
   if(action==='create'){
    if(input.exam!==undefined&&input.exam!==exam)reject('invalid_exam',400);
    const config=challengeConfig({...input,exam},catalog),name=nickname(input.name);
    if(await db.limited('create',hashToken(String(address)),18,600))reject('rate_limited',429);
    const deck=buildDeck(banks,config);
    for(let attempt=0;attempt<maxAttempts;attempt++){
     const stamp=now(),room=withExpiry(newRoom(roomCode(),config,deck,{id:randomUUID(),name,tokenHash:auth},stamp),stamp);
     if(await db.create(room,ROOM_TTL))return send(201,roomView(room,room.members[0],stamp));
    }
    reject('try_again',503);
   }
   const code=typeof input.code==='string'?input.code.trim().toUpperCase():null;
   if(!validCode(code))reject('invalid_code',400);
   if(action==='join'||action==='preview'){
    if(await db.limited(action,hashToken(String(address)),action==='preview'?70:48,120))reject('rate_limited',429);
   }
   let retryDeck;
   for(let attempt=0;attempt<maxAttempts;attempt++){
    const room=await db.get(code),stamp=now();
    if(!room||room.expiresAt<=stamp)reject('room_missing',404);
    if(room.config.exam!==exam)reject('room_missing',404);
    if(action==='preview'){
     const phase=roomPhase(room,stamp);
     const joinable=phase==='lobby'||(phase==='active'&&room.config.mode==='open'&&!room.registrationClosed&&stamp<=room.endsAt-room.config.duration*60_000);
     return send(200,{code,config:room.config,joinable});
    }
    let member=playerFor(room,auth);
    if(!member&&action!=='join')reject('access_denied',401);
    const previous=room.version;
    let changed=advanceRoom(room,stamp);
    if(action==='join'&&!member){
     member=joinRoom(room,auth,nickname(input.name),stamp);
     changed=true;
    }
    if(action==='rematch'){
     if(room.hostId!==member.id)reject('host_only',403);
     if(room.finishedAt===null)reject('not_finished',409);
     if(!['same','new'].includes(input.kind))reject('invalid_settings',400);
     if(room.nextCode)return send(200,{code:room.nextCode});
     retryDeck??=input.kind==='same'?duplicateDeck(room.deck):buildDeck(banks,room.config,room.deck);
     const next=withExpiry(newRoom(roomCode(),room.config,retryDeck,member,stamp),stamp);
     room.nextCode=next.code;
     room.version++;
     if(await db.rematch(room,previous,remain(room,stamp),next,ROOM_TTL))return send(201,{code:next.code});
     await wait(attempt);
     continue;
    }
    if(action!=='join')changed=applyAction(room,member,action,input,stamp)||changed;
    const tracksPresence=room.finishedAt===null||(room.nextCode===null&&room.hostId===member.id);
    if(action!=='leave'&&tracksPresence&&stamp-member.lastSeen>=PRESENCE_UPDATE){
     member.lastSeen=stamp;
     changed=true;
    }
    changed=advanceRoom(room,stamp)||changed;
    if(changed){
     room.version++;
     if(!await db.save(room,previous,remain(room,stamp))){await wait(attempt);continue;}
    }
    if(action==='leave')return send(200,{left:true});
    return send(200,roomView(room,member,stamp,action==='deck'||action==='next'));
   }
   reject('try_again',503);
  }catch(error){
   if(error instanceof ChallengeError)return send(error.status,{error:error.message});
   logger.warn('IS351_CHALLENGE_FAILURE',{category:'storage_or_runtime'});
   return send(503,{error:'storage_unavailable'});
  }
 };
}
