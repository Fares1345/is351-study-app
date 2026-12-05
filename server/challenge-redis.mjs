import {LIMIT_SCRIPT,redisCommand} from './answer-stats.mjs';

export const SAVE_ROOM=String.raw/* Lua */`
local current=redis.call('GET',KEYS[1])
if not current or cjson.decode(current).version~=tonumber(ARGV[1]) then return 0 end
redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3])
return 1`;
export const SAVE_REMATCH=String.raw/* Lua */`
local current=redis.call('GET',KEYS[1])
if not current or cjson.decode(current).version~=tonumber(ARGV[1]) then return 0 end
if not redis.call('SET',KEYS[2],ARGV[4],'EX',ARGV[5],'NX') then return 0 end
redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3])
return 1`;
export function createChallengeStore(command=redisCommand(),env=process.env){
 const prefix=env.VERCEL_ENV==='preview'?'is351:challenge:preview:v1:':'is351:challenge:v1:';
 const key=code=>prefix+'{rooms}:'+code;
 return {
  async get(code){
   const value=await command(['GET',key(code)]);
   return value===null?null:JSON.parse(value);
  },
  async create(room,ttl){
   return await command(['SET',key(room.code),JSON.stringify(room),'EX',ttl,'NX'])==='OK';
  },
  async save(room,previous,ttl){
   return Number(await command(['EVAL',SAVE_ROOM,1,key(room.code),previous,JSON.stringify(room),ttl]))===1;
  },
  async rematch(room,previous,ttl,next,nextTtl){
   return Number(await command(['EVAL',SAVE_REMATCH,2,key(room.code),key(next.code),previous,JSON.stringify(room),ttl,JSON.stringify(next),nextTtl]))===1;
  },
  async limited(type,address,count,seconds){
   const hits=await command(['EVAL',LIMIT_SCRIPT,1,prefix+'rate:'+type+':'+address,seconds]);
   return Number(hits)>count;
  }
 };
}
