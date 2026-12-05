import {restoreFocusedSession} from './exam-review.js';
import {normalizeMapProgress} from './course-roadmap.js';
export const KEY = 'is351-study-v1';
export function studyRoadmap(bank,_past,progress){
 const chapters=[1,2,3,4].map(chapter=>{const items=bank.filter(q=>q.chapter===chapter),bankMastered=items.filter(q=>progress.answers[q.id]?.lastCorrect===true).length,read=(progress.readChapters||[]).includes(chapter);return {chapter,bankTotal:items.length,bankMastered,read,done:bankMastered+Number(read),total:items.length+1,complete:read&&bankMastered===items.length};});
 const practicePassed=progress.history.some(h=>!h.assessmentId&&(!h.sourcePool||h.sourcePool==='bank')&&h.total>=Math.min(20,bank.length)&&h.score/h.total>=0.8);
 const final={practicePassed,done:Number(practicePassed),total:1,complete:practicePassed};
 return {chapters,final,total:chapters.reduce((n,c)=>n+c.total,0)+1,done:chapters.reduce((n,c)=>n+c.done,0)+final.done,currentChapter:chapters.find(c=>!c.complete)?.chapter||null,complete:chapters.every(c=>c.complete)&&final.complete};
}
export function retirePastProgress(value){
 if(!value||typeof value!=='object')return value;
 const retired=id=>typeof id==='string'&&id.startsWith('PAST-');
 return {...value,answers:value.answers&&typeof value.answers==='object'&&!Array.isArray(value.answers)?Object.fromEntries(Object.entries(value.answers).filter(([id])=>!retired(id))):value.answers,bookmarks:Array.isArray(value.bookmarks)?value.bookmarks.filter(id=>!retired(id)):value.bookmarks,history:Array.isArray(value.history)?value.history.filter(h=>!h?.assessmentId&&!['past','past-all','all'].includes(h?.sourcePool)):value.history,session:value.session&&(value.session.assessmentId||value.session.ids?.some(retired))?null:value.session};
}
export const emptyProgress = () => ({version:1, answers:{}, bookmarks:[], history:[], readChapters:[], roadmapProgress:{}, focusedSession:null, nextStudyTopic:null, theme:'light', session:null});
export function shuffle(items, random = Math.random) {
  const a=[...items]; for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
}
export function sourceLink(s){return `${s.pdf}#page=${s.page}`;}
export function selectQuestions(pool,n,random=Math.random){
 if(!Number.isInteger(n)||n<1||n>pool.length)throw Error('Invalid question count');
 const chapters=[...new Set(pool.map(q=>q.chapter))];
 if(n<chapters.length)return shuffle(pool,random).slice(0,n);
 const first=chapters.map(c=>shuffle(pool.filter(q=>q.chapter===c),random)[0]);
 const ids=new Set(first.map(q=>q.id));return shuffle([...first,...shuffle(pool.filter(q=>!ids.has(q.id)),random).slice(0,n-first.length)],random);
}
export function eligible(questions,filters,progress){
 return questions.filter(q=>q.verificationStatus==='accepted_slide_verified' && (!filters.chapter || q.chapter===Number(filters.chapter)) && (!filters.type || q.type===filters.type) && (!filters.topic || q.topic===filters.topic) && (filters.mode!=='wrong' || progress.answers[q.id]?.lastCorrect===false) && (filters.mode!=='bookmarks' || progress.bookmarks.includes(q.id)) && (!filters.search || (q.stem+' '+q.topic).toLowerCase().includes(filters.search.toLowerCase())));
}
export function recordAnswer(progress,q,option){
 if(!q.options.some(o=>o.id===option))throw Error('Invalid option');
 const old=progress.answers[q.id]||{attempts:0,correct:0};const correct=option===q.correctAnswer;
 progress.answers[q.id]={attempts:old.attempts+1,correct:old.correct+(correct?1:0),lastCorrect:correct,lastOption:option};return correct;
}
export function validateProgress(value,questions){
 if(!value||value.version!==1||!value.answers||typeof value.answers!=='object'||Array.isArray(value.answers)||!Array.isArray(value.bookmarks)||!Array.isArray(value.history)||!['light','dark'].includes(value.theme))throw Error('Invalid progress format');
 const ids=new Map(questions.map(q=>[q.id,q]));const p=emptyProgress();p.theme=value.theme;p.roadmapProgress=normalizeMapProgress(value.roadmapProgress,'midterm');
 p.focusedSession=restoreFocusedSession(value.focusedSession,questions.filter(question=>question.sourceKind!=="assessment"));
 p.nextStudyTopic=typeof value.nextStudyTopic==='string'?value.nextStudyTopic.slice(0,160):null;
 for(const [id,a] of Object.entries(value.answers)){
  if(!ids.has(id)||!a||!Number.isSafeInteger(a.attempts)||a.attempts<1||!Number.isSafeInteger(a.correct)||a.correct<0||a.correct>a.attempts||typeof a.lastCorrect!=='boolean'||!ids.get(id).options.some(o=>o.id===a.lastOption)||a.lastCorrect!==(a.lastOption===ids.get(id).correctAnswer))throw Error('Invalid answer record');
  p.answers[id]={attempts:a.attempts,correct:a.correct,lastCorrect:a.lastCorrect,lastOption:a.lastOption};
 }
 if(value.bookmarks.some(id=>!ids.has(id)))throw Error('Unknown bookmark');p.bookmarks=[...new Set(value.bookmarks)];
 if(value.history.length>1000)throw Error('History too large');
 if(value.readChapters!==undefined&&(!Array.isArray(value.readChapters)||value.readChapters.some(c=>![1,2,3,4].includes(c))))throw Error('Invalid reading progress');p.readChapters=[...new Set(value.readChapters||[])];
 p.history=value.history.map(h=>{if(!h||!Number.isFinite(h.date)||!Number.isInteger(h.total)||h.total<1||h.total>questions.length||!Number.isInteger(h.score)||h.score<0||h.score>h.total||![0,1,2,3,4].includes(h.chapter))throw Error('Invalid history');if(h.assessmentId&&!questions.some(q=>q.assessmentId===h.assessmentId))throw Error('Unknown assessment');if(h.sourcePool&&!['bank','all','past','past-all'].includes(h.sourcePool))throw Error('Invalid source pool');return {date:h.date,total:h.total,score:h.score,chapter:h.chapter,...(h.sourcePool?{sourcePool:h.sourcePool}:{}),...(h.assessmentId?{assessmentId:h.assessmentId}:{})};});
 // Imported files carry study progress only, never active quizzes or question content.
 return p;
}
export function stats(questions,p){
 const a=questions.map(q=>p.answers[q.id]).filter(Boolean);const attempts=a.reduce((n,x)=>n+x.attempts,0);return {seen:a.length,mastered:a.filter(x=>x.lastCorrect).length,wrong:a.filter(x=>!x.lastCorrect).length,accuracy:attempts?Math.round(100*a.reduce((n,x)=>n+x.correct,0)/attempts):0};
}
