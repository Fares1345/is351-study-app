import {examMarkIds,restoreFocusedSession} from './exam-review.js';
import {normalizeMapProgress} from './course-roadmap.js';
export const FINAL_KEY='is351-final-v1';
export const FINAL_LECTURES=[5,6,7,8,9,10,11];
export function finalEmpty(){return {exam:'final',version:1,attempts:{},wrong:[],bookmarks:[],read:[],roadmapReviews:{},roadmapProgress:{},focusedSession:null,nextStudyTopic:null,cardMarks:{},history:[],session:null,lastResult:null,theme:'light'};}
export function finalShuffle(items,rng=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const isEnglishText=text=>typeof text==='string'&&Boolean(text.trim())&&!/\p{Script=Arabic}/u.test(text);
function validateChoiceFeedback(q){
 const {clues,distractors}=q.choiceFeedbackEn??{};
 const wrongOptions=q.options.filter(option=>option.id!==q.correctAnswer);
 if(!Array.isArray(clues)||!clues.length||!distractors||typeof distractors!=='object'||Array.isArray(distractors)||
    Object.keys(distractors).length!==wrongOptions.length||
    !wrongOptions.every(option=>Object.hasOwn(distractors,option.id)&&isEnglishText(distractors[option.id])))return false;
 let cursor=0;
 for(const clue of clues){
  if(!isEnglishText(clue))return false;
  const start=q.stem.indexOf(clue,cursor);
  if(start<0)return false;
  cursor=start+clue.length;
 }
 return true;
}
export function finalValidateBank(qs,scope){
 if(!scope?.confirmed||JSON.stringify(scope.lectures)!==JSON.stringify(FINAL_LECTURES)||!Array.isArray(qs)||!qs.length)throw Error('Final scope is not confirmed');
 const ids=new Set(),stems=new Set(),concepts=new Set();
 for(const q of qs){const stem=q.stem?.toLowerCase().replace(/[^a-z0-9]/g,'');const optionCount={mcq:4,true_false:2}[q.type];if(!q.id?.startsWith('F-')||ids.has(q.id)||stems.has(stem)||concepts.has(q.conceptKey)||!FINAL_LECTURES.includes(q.chapter)||q.exam!=='final'||!['past','generated'].includes(q.sourceKind)||q.verificationStatus!=='accepted_slide_verified'||!q.verificationNotes?.secondPassComplete||!q.explanation||!isEnglishText(q.explanationEn)||!q.sources?.length||!optionCount||q.options?.length!==optionCount||new Set(q.options.map(o=>o.id)).size!==optionCount||!q.options.some(o=>o.id===q.correctAnswer))throw Error('Invalid final question '+q.id);
  if(q.calculationEn!==undefined&&(!Array.isArray(q.calculationEn)||!q.calculationEn.length||!q.calculationEn.every(isEnglishText)))throw Error('Invalid final calculation ' + q.id);
  if(q.choiceFeedbackEn!==undefined&&!validateChoiceFeedback(q))throw Error('Invalid final choice feedback '+q.id);
  const meta=scope.lecturesMetadata.find(l=>l.lecture===q.chapter);for(const s of q.sources){if(s.pdf!==meta.pdf||!Number.isInteger(s.page)||s.page<1||s.page>meta.pdfPages||!s.quoteOrVisualEvidence||!['text','visual'].includes(s.evidenceType))throw Error('Invalid final source '+q.id);}
  if(q.alsoIn!==undefined){
   const files=new Set([q.originalSource?.pdf]);
   if(q.sourceKind!=='past'||!Array.isArray(q.alsoIn))throw Error('Invalid final question archive links '+q.id);
   for(const source of q.alsoIn){
    if(!/^past-assessments\/[\w.-]+\.pdf$/.test(source?.pdf)||!Number.isInteger(source.page)||source.page<1||!source.questionNumber||files.has(source.pdf))throw Error('Invalid final question archive source '+q.id);
    const ids=source.options?.map(o=>o.id);
    if(!source.stem||ids?.length!==optionCount||new Set(ids).size!==optionCount||q.options.some(o=>!ids.includes(o.id)))throw Error('Invalid final source question variant '+q.id);
    files.add(source.pdf);
   }
  }
  ids.add(q.id);stems.add(stem);concepts.add(q.conceptKey);
 }return qs;
}
export function finalSourceFor(q,pdf){
 if(!pdf||q.originalSource?.pdf===pdf)return q.originalSource;
 return q.alsoIn?.find(source=>source.pdf===pdf);
}
export function finalPool(qs,{chapter='',kind='',mode='all',search='',sourcePDF='',mapTopic=null}={},p=finalEmpty()){const term=search.trim().toLowerCase();return qs.filter(q=>{
 if(mapTopic&&!mapTopic.ids.has(q.id))return false;
 const source=finalSourceFor(q,sourcePDF);
 return (!sourcePDF||source)&&(!chapter||q.chapter===Number(chapter))&&(!kind||q.sourceKind===kind)&&
  (mode!=='wrong'||p.wrong.includes(q.id))&&(mode!=='bookmarks'||p.bookmarks.includes(q.id))&&
  (!term||`${source?.stem??q.stem} ${q.topic} ${(source?.options??q.options).map(o=>o.text).join(' ')}`.toLowerCase().includes(term));
});}
export function finalOrders(qs,rng=Math.random){const out={};let bag=[],last=[];for(const q of qs){if(q.options.length===2){out[q.id]=finalShuffle(q.options.map(o=>o.id),rng);continue;}if(!bag.length)bag=finalShuffle([0,1,2,3],rng);const valid=bag.filter(i=>last.length<2||last[0]!==i||last[1]!==i);const slot=finalShuffle(valid,rng)[0];bag.splice(bag.indexOf(slot),1);last=[last.at(-1),slot];const order=finalShuffle(q.options.filter(o=>o.id!==q.correctAnswer).map(o=>o.id),rng);order.splice(slot,0,q.correctAnswer);out[q.id]=order;}return out;}
// Interleave lectures to avoid a form accidentally consisting of only one topic.
export function finalSelect(pool,count,rng=Math.random){if(!Number.isInteger(count)||count<1||count>pool.length)throw Error('Choose a valid training question count');const groups=finalShuffle(FINAL_LECTURES,rng).map(c=>finalShuffle(pool.filter(q=>q.chapter===c),rng));const out=[];while(out.length<count){for(const g of groups){if(g.length&&out.length<count)out.push(g.pop());}}return finalShuffle(out,rng);}
export function finalNewSession(pool,count,minutes=null,now=Date.now(),rng=Math.random){if(minutes!==null&&(!Number.isFinite(minutes)||minutes<=0||minutes>600))throw Error('Invalid optional training timer');const selected=finalSelect(pool,count,rng);return {exam:'final',gradingMode:'on_finish',ids:selected.map(q=>q.id),order:finalOrders(selected,rng),answers:{},marked:[],index:0,started:now,deadline:minutes===null?null:now+minutes*60000};}
export function finalRestoreSession(s,qs){const map=new Map(qs.map(q=>[q.id,q]));if(!s||s.exam!=='final'||s.gradingMode!=='on_finish'||!Array.isArray(s.ids)||!s.ids.length||s.ids.length>qs.length||new Set(s.ids).size!==s.ids.length||!s.ids.every(id=>map.has(id))||!Number.isInteger(s.index)||s.index<0||s.index>=s.ids.length||!Number.isFinite(s.started)||!(s.deadline===null||Number.isFinite(s.deadline))||!s.answers||typeof s.answers!=='object'||!s.order)return null;
 for(const id of s.ids){const o=s.order[id];const options=map.get(id).options;if(!Array.isArray(o)||o.length!==options.length||new Set(o).size!==options.length||o.some(a=>!options.some(x=>x.id===a)))return null;}
 for(const [id,a]of Object.entries(s.answers)){if(!s.ids.includes(id)||!map.get(id).options.some(o=>o.id===a))return null;}
 return {...structuredClone(s),marked:examMarkIds(s)};
}
export function finalRecord(p,q,answer){if(!q.options.some(o=>o.id===answer))throw Error('Invalid answer');const old=p.attempts[q.id]||{total:0,correct:0};p.attempts[q.id]={total:old.total+1,correct:old.correct+(answer===q.correctAnswer?1:0),last:answer};p.wrong=p.wrong.filter(id=>id!==q.id);if(answer!==q.correctAnswer)p.wrong.push(q.id);}
export function finalChoose(s,q,answer){if(!s.ids.includes(q.id)||!q.options.some(o=>o.id===answer))throw Error('Invalid session answer');s.answers[q.id]=answer;return s;}
export function finalFinish(p,qs,now=Date.now()){const s=finalRestoreSession(p.session,qs);if(!s)throw Error('No active final exam');const map=new Map(qs.map(q=>[q.id,q]));let correct=0;for(const id of s.ids){const q=map.get(id),a=s.answers[id];if(a){finalRecord(p,q,a);if(a===q.correctAnswer)correct++;}}
 const r={...s,finished:now,correct,total:s.ids.length,answered:Object.keys(s.answers).length};p.history.push({finished:now,correct,total:r.total,answered:r.answered});p.history=p.history.slice(-1000);p.lastResult=r;p.session=null;return r;
}
export function finalRestore(raw,qs,cards=[],assessments=[]){const p=finalEmpty(),all=[...qs,...assessments],map=new Map(all.map(q=>[q.id,q]));if(!raw||raw.exam!=='final'||raw.version!==1)return p;
 p.roadmapProgress=normalizeMapProgress(raw.roadmapProgress,'final');
 p.focusedSession=restoreFocusedSession(raw.focusedSession,qs);
 p.nextStudyTopic=typeof raw.nextStudyTopic==='string'?raw.nextStudyTopic.slice(0,160):null;
 for(const key of ['wrong','bookmarks'])p[key]=[...new Set(Array.isArray(raw[key])?raw[key].filter(id=>map.has(id)):[])];p.read=[...new Set(Array.isArray(raw.read)?raw.read.filter(c=>FINAL_LECTURES.includes(c)):[])];
 // Keep legacy review dates in imported and exported backups.
 for(const chapter of FINAL_LECTURES){
  const entry = raw.roadmapReviews?.[chapter];
  if(Number.isInteger(entry?.step)&&entry.step>=-1&&entry.step<=2&&
     Number.isInteger(entry.dueDay)&&entry.dueDay>=0&&entry.dueDay<=100000000){
   p.roadmapReviews[chapter]={step:entry.step,dueDay:entry.dueDay};
  }
 }
 const cardIds=new Set(cards.map(card=>card.id));
 for(const [id,mark]of Object.entries(raw.cardMarks||{}))if(cardIds.has(id)&&['known','review'].includes(mark))p.cardMarks[id]=mark;
 for(const [id,a]of Object.entries(raw.attempts||{})){if(map.has(id)&&Number.isSafeInteger(a.total)&&a.total>=0&&Number.isSafeInteger(a.correct)&&a.correct>=0&&a.correct<=a.total&&map.get(id).options.some(o=>o.id===a.last))p.attempts[id]={total:a.total,correct:a.correct,last:a.last};}
 p.wrong=p.wrong.filter(id=>p.attempts[id]?.last&&p.attempts[id].last!==map.get(id).correctAnswer);
 p.history=Array.isArray(raw.history)?raw.history.filter(h=>Number.isFinite(h.finished)&&Number.isInteger(h.total)&&h.total>0&&h.total<=all.length&&Number.isInteger(h.correct)&&h.correct>=0&&h.correct<=h.total).slice(-1000):[];
 p.session=finalRestoreSession(raw.session,all);const result=finalRestoreSession(raw.lastResult,all);if(result&&Number.isFinite(raw.lastResult.finished)){const correct=result.ids.filter(id=>result.answers[id]===map.get(id).correctAnswer).length;p.lastResult={...result,correct,total:result.ids.length,answered:Object.keys(result.answers).length,finished:raw.lastResult.finished};}p.theme=raw.theme==='dark'?'dark':'light';return p;
}
export function finalStats(p,qs){const attempted=qs.filter(q=>p.attempts[q.id]?.total),total=attempted.reduce((n,q)=>n+p.attempts[q.id].total,0),correct=attempted.reduce((n,q)=>n+p.attempts[q.id].correct,0);return {seen:attempted.length,available:qs.length,total,correct,accuracy:total?Math.round(correct/total*100):0,wrong:qs.filter(q=>p.wrong.includes(q.id)).length};}
