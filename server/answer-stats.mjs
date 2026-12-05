import {createHash,createHmac,timingSafeEqual,randomBytes} from 'node:crypto';

const COUNTS='is351:bank:counts:v1',PRACTICE_COUNTS='is351:practice:counts:v1';
export const BATCH_COUNT_SCRIPT=`-- practice-count-v1
if redis.call('SET',KEYS[1],'1','NX','EX',86400) then
 for i=1,#ARGV do redis.call('HINCRBY',KEYS[2],ARGV[i],1) end
 return 1
end
return 0`;
export const COUNT_SCRIPT=`-- answer-count-v1
if redis.call('SET',KEYS[1],'1','NX','EX',86400) then
 redis.call('HINCRBY',KEYS[2],ARGV[1],1)
 return 1
end
return 0`;
export const LIMIT_SCRIPT=`-- rate-limit-v1
local count=redis.call('INCR',KEYS[1])
if count==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end
return count`;
const digest=s=>createHash('sha256').update(s).digest();
const equal=(a,b)=>timingSafeEqual(digest(a),digest(b));
const mac=(s,key)=>createHmac('sha256',key).update(s).digest('base64url');
const goodSecret=s=>typeof s==='string'&&s.length>=20;
export function redisCommand(env=process.env,fetcher=fetch){
 const url=env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL,token=env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN;
 return async command=>{
  if(!url||!token||!url.startsWith('https://'))throw Error('Storage unavailable');
  const response=await fetcher(url,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(command),signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error('Storage unavailable');const value=await response.json();if(value.error)throw Error('Storage unavailable');return value.result;
 };
}
export function aggregate(bank,raw){
 const counts=Array.isArray(raw)?Object.fromEntries(Array.from({length:raw.length/2},(_,i)=>[raw[i*2],raw[i*2+1]])):raw||{};
 const questions=bank.map(q=>{const options=q.options.map(o=>({...o,...(q.optionRevision?.optionIds.includes(o.id)?{previousText:q.optionRevision.previousOptions.find(x=>x.id===o.id).text}:{}),count:Math.max(0,Number(counts[`${q.id}:${o.id}`])||0)}));const attempts=options.reduce((n,o)=>n+o.count,0),correct=options.find(o=>o.id===q.correctAnswer).count,wrong=attempts-correct;
  return {id:q.id,...(q.optionRevision?{optionsRevised:true}:{}),...(q.archived?{archived:true}:{}),...(q.practiceOnly?{practiceOnly:true,assessmentTitle:q.assessmentTitle,answerBasis:q.answerBasis}:{}),chapter:q.chapter,type:q.type,stem:q.stem,...(q.questionFigure?{questionFigure:{src:q.questionFigure.src,alt:q.questionFigure.alt}}:{}),correctAnswer:q.correctAnswer,options,attempts,wrong,errorRate:attempts?Math.round(wrong/attempts*1000)/10:0,topWrong:options.filter(o=>o.id!==q.correctAnswer&&o.count>0).sort((a,b)=>b.count-a.count)[0]||null,sources:q.sources.map(s=>({pdf:s.pdf,page:s.page}))};}).filter(q=>(!q.archived&&!q.practiceOnly)||q.attempts>0);
 const attempts=questions.reduce((n,q)=>n+q.attempts,0),wrong=questions.reduce((n,q)=>n+q.wrong,0);
 return {attempts,wrong,errorRate:attempts?Math.round(wrong/attempts*1000)/10:0,questions};
}
async function body(req,limit=2048){
 if(req.body!==undefined){const value=typeof req.body==='string'?req.body:JSON.stringify(req.body);if(Buffer.byteLength(value)>limit)throw Error('Invalid request');return JSON.parse(value);}
 let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>limit)throw Error('Invalid request');}return JSON.parse(text||'{}');
}
export function createStatsHandler({bank,env:fixedEnv,getEnv=()=>fixedEnv||process.env,command:fixedCommand,now=Date.now,logger=console}={}){
 const known=new Map(bank.map(q=>[q.id,q]));
 return async(req,res)=>{
  const env=getEnv(),command=fixedCommand||redisCommand(env);
  const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'});res.end(JSON.stringify(data));};
  const secret=env.IS351_ADMIN_PASSWORD,path=new URL(req.url,'https://localhost').pathname.replace(/\/$/,'');
  const origin=req.headers.origin,allowed=new Set(['https://is351-vercel.vercel.app',...(env.IS351_ALLOWED_ORIGINS||'').split(',').filter(Boolean)]);
  if(env.VERCEL_URL)allowed.add(`https://${env.VERCEL_URL}`);
  if(!goodSecret(secret)){
   logger.warn('IS351_STATS_CONFIG', {adminPassword:secret?'too_short':'missing',storageUrlPresent:!!(env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL),storageTokenPresent:!!(env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN)});
   return send(503,{error:'not_configured'});
  }
  const signedIn=()=>{const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-is351-admin='))?.split('=')[1];if(!cookie)return false;const [expires,nonce,signature,...extra]=cookie.split('.');return !extra.length&&/^\d+$/.test(expires)&&Number(expires)>now()&&Number(expires)<=now()+3600000&&!!nonce&&equal(signature||'',mac(`${expires}.${nonce}`,secret));};
  const secureCookie=value=>res.setHeader('Set-Cookie',`__Host-is351-admin=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${value?3600:0}`);
  try{
   if(req.method==='POST'&&(!origin||!allowed.has(origin)))return send(403,{error:'origin_denied'});
   if(path==='/api/answer-stats/status'&&req.method==='GET'){await command(['PING']);return send(200,{enabled:true});}
   if(path==='/api/answer-stats/admin'&&req.method==='GET'){
    if(!signedIn())return send(401,{error:'unauthorized'});
    const [bankRaw,practiceRaw]=await Promise.all([command(['HGETALL',COUNTS]),command(['HGETALL',PRACTICE_COUNTS])]);
    const bySource={bank:aggregate(bank,bankRaw),practice:aggregate(bank,practiceRaw)},merged={};
    for(const group of Object.values(bySource))for(const q of group.questions)for(const o of q.options)merged[`${q.id}:${o.id}`]=(merged[`${q.id}:${o.id}`]||0)+o.count;
    return send(200,{...aggregate(bank,merged),bySource,updatedAt:new Date(now()).toISOString()});
   }
   if(path==='/api/answer-stats/logout'&&req.method==='POST'){secureCookie('');return send(200,{ok:true});}
   if(path==='/api/answer-stats/login'&&req.method==='POST'){
    const value=await body(req);if(typeof value.password!=='string'||Object.keys(value).some(k=>k!=='password'))return send(400,{error:'invalid_request'});
    const fingerprint=mac(String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown'),secret).slice(0,32);
    if(Number(await command(['EVAL',LIMIT_SCRIPT,1,`is351:login:${fingerprint}`,600]))>5)return send(429,{error:'rate_limited'});
    if(!equal(value.password,secret))return send(401,{error:'unauthorized'});
    const payload=`${now()+3600000}.${randomBytes(16).toString('hex')}`;secureCookie(`${payload}.${mac(payload,secret)}`);return send(200,{ok:true});
   }
   if(path==='/api/answer-stats/quiz'&&req.method==='POST'){
    const value=await body(req,32768);
    if(Object.keys(value).sort().join(',')!=='answers,eventId'||!/^[-a-f0-9]{36}$/i.test(value.eventId||'')||!Array.isArray(value.answers)||!value.answers.length||value.answers.length>bank.length)return send(400,{error:'invalid_event'});
    const seen=new Set(),fields=[];
    for(const a of value.answers){const q=known.get(a?.questionId);if(!a||Object.keys(a).sort().join(',')!=='optionId,questionId'||!q||seen.has(q.id)||!q.options.some(o=>o.id===a.optionId))return send(400,{error:'invalid_event'});seen.add(q.id);fields.push(`${q.id}:${a.optionId}`);}
    const fingerprint=mac(String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown'),secret).slice(0,32);
    if(Number(await command(['EVAL',LIMIT_SCRIPT,1,`is351:event-rate:${fingerprint}`,60]))>90)return send(429,{error:'rate_limited'});
    await command(['EVAL',BATCH_COUNT_SCRIPT,2,`is351:practice-event:${value.eventId}`,PRACTICE_COUNTS,...fields]);return send(200,{ok:true});
   }
   if(path==='/api/answer-stats/event'&&req.method==='POST'){
    const value=await body(req),q=known.get(value.questionId);
    if(Object.keys(value).sort().join(',')!=='eventId,optionId,questionId'||!q||q.practiceOnly||!q.options.some(o=>o.id===value.optionId)||!/^[-a-f0-9]{36}$/i.test(value.eventId||''))return send(400,{error:'invalid_event'});
    const fingerprint=mac(String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown'),secret).slice(0,32);
    if(Number(await command(['EVAL',LIMIT_SCRIPT,1,`is351:event-rate:${fingerprint}`,60]))>90)return send(429,{error:'rate_limited'});
    await command(['EVAL',COUNT_SCRIPT,2,`is351:event:${value.eventId}`,COUNTS,`${q.id}:${value.optionId}`]);return send(200,{ok:true});
   }
   return send(404,{error:'not_found'});
  }catch(error){const invalid=error instanceof SyntaxError||error.message==='Invalid request';if(!invalid)logger.warn('IS351_STATS_FAILURE',{category:'storage_or_runtime',storageUrlPresent:!!(env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL),storageTokenPresent:!!(env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN)});return send(invalid?400:503,{error:invalid?'invalid_request':'temporarily_unavailable'});}
 };
}
