const STUDY_OPERATIONS=new Set(['triangular','beta','subtract','ratio','sum','eacPlanned','eacCombined','tcpiBac','tcpiEac']);
export function validateStudyKit(data){
 if(data?.version!==1||!Array.isArray(data.formulas)||!Array.isArray(data.flashcards))throw Error('Invalid study kit');
 const ids=new Set();for(const x of [...data.formulas,...data.flashcards]){
  if(!x.id||ids.has(x.id)||![1,2,3,4].includes(x.chapter)||![x.source,...(x.additionalSources||[])].every(s=>s?.pdf===`slides/CH0${x.chapter}.pdf`&&Number.isInteger(s.page)&&s.page>=1&&s.page<=[58,59,47,30][x.chapter-1]&&s.quote?.trim()))throw Error('Invalid study source');ids.add(x.id);
 }
 for(const f of data.formulas)if(!f.title||!f.formula||!f.condition||!STUDY_OPERATIONS.has(f.operation)||!f.inputs?.length||f.inputs.some(i=>!i.key||!i.label))throw Error('Invalid formula');
 for(const c of data.flashcards)if(!c.front||!c.back)throw Error('Invalid flashcard');return data;
}
export function calculateLaw(law,values){
 const n=law.inputs.map(i=>{const v=values[i.key];if(v===undefined||v===null||String(v).trim()===''||!Number.isFinite(Number(v)))throw Error('أدخل رقمًا صالحًا في كل خانة.');return Number(v);});
 const div=(a,b)=>{if(b===0)throw Error('لا يمكن القسمة على صفر. راجع القيم وشروط القانون.');return a/b;};let answer;
 switch(law.operation){
 case 'triangular':answer=(n[0]+n[1]+n[2])/3;break;
 case 'beta':answer=(n[0]+4*n[1]+n[2])/6;break;
 case 'subtract':answer=n[0]-n[1];break;
 case 'ratio':answer=div(n[0],n[1]);break;
 case 'sum':answer=n[0]+n[1];break;
 case 'eacPlanned':answer=n[0]+n[1]-n[2];break;
 case 'eacCombined':answer=n[0]+div(n[1]-n[2],n[3]*n[4]);break;
 case 'tcpiBac':answer=div(n[0]-n[1],n[0]-n[2]);break;
 case 'tcpiEac':answer=div(n[0]-n[1],n[2]-n[3]);break;
 default:throw Error('قانون غير متاح.');
 }if(!Number.isFinite(answer))throw Error('القيم أكبر من المدى المدعوم.');return answer;
}
export function flashcardPool(cards,chapter,mode,marks){return cards.filter(c=>(!chapter||c.chapter===Number(chapter))&&(mode==='all'||(mode==='new'?!marks[c.id]:marks[c.id]===mode)));}
export function validCardMarks(raw,cards){const allowed=new Set(cards.map(c=>c.id));return Object.fromEntries(Object.entries(raw&&typeof raw==='object'?raw:{}).filter(([id,v])=>allowed.has(id)&&['known','review'].includes(v)));}
