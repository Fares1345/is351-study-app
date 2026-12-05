import {mapChapterEntries} from './course-roadmap.js';

const reviewEscape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const reviewWords=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const reviewChapters=new Map();

export function examMarkIds(session){
 if(!Array.isArray(session.marked))return [];
 const allowed=new Set(session.ids);
 return [...new Set(session.marked.filter(id=>allowed.has(id)))];
}

export function toggleExamMark(session){
 const current=session.ids[session.index];
 const marks=new Set(examMarkIds(session));
 if(marks.has(current))marks.delete(current);
 else marks.add(current);
 session.marked=[...marks];
}

export function renderExamNavigator(session,attribute,{timerId,expanded=false}={}){
 const marks=new Set(examMarkIds(session));
 const answered=session.ids.filter(id=>Object.hasOwn(session.answers,id)).length;
 const tiles=session.ids.map((id,index)=>{
  const checked=Object.hasOwn(session.answers,id), marked=marks.has(id),current=index===session.index;
  const label='السؤال '+(index+1)+'، '+(checked?'مجاب':'غير مجاب')+(marked?'، معلّم للمراجعة':'');
  return '<button type="button" class="exam-question-tile'+(checked?' is-answered':'')+(marked?' is-marked':'')
   +'" '+attribute+'="exam-jump" data-index="'+index+'" aria-label="'+label+'"'+(current?' aria-current="step"':'')
   +'>'+(index+1)+'</button>';
 }).join('');
 const currentMarked=marks.has(session.ids[session.index]);
 return '<section class="exam-navigator" aria-label="خريطة أسئلة الاختبار">'
  +'<div class="exam-nav-header"><div><h2>السؤال <bdi dir="ltr">'+(session.index+1)+' / '+session.ids.length
  +'</bdi></h2><p><bdi>'+answered+'</bdi> مجابة، <bdi>'+marks.size+'</bdi> للمراجعة</p></div>'
  +(session.deadline?'<span class="timer" id="'+timerId+'" role="timer" aria-label="الوقت المتبقي" dir="ltr"></span>':'')
  +'<div class="exam-nav-actions"><button type="button" class="exam-mark-button" '+attribute
  +'="exam-mark" aria-pressed="'+currentMarked+'">'+(currentMarked?'أزل علامة المراجعة':'علّم للمراجعة')
  +'</button><button type="button" '+attribute+'="exam-toggle" aria-expanded="'+expanded
  +'" aria-controls="exam-tile-panel">'+(expanded?'أخفِ الأسئلة':'عرض الأسئلة')+'</button></div></div>'
  +'<div id="exam-tile-panel"'+(expanded?'':' hidden')+'>'
  +'<div class="exam-question-tiles" aria-label="انتقل إلى سؤال">'+tiles+'</div>'
  +'<p class="exam-nav-key"><span><i class="is-answered" aria-hidden="true"></i>مجاب</span>'
  +'<span><i aria-hidden="true"></i>غير مجاب</span><span><i class="is-marked" aria-hidden="true"></i>للمراجعة</span></p></div></section>';
}

function reviewDeck(chapter){
 const number=String(chapter).padStart(2,'0');
 return chapter<=4?{code:'CH'+number,pdf:'slides/CH'+number+'.pdf'}:{code:'L'+number,pdf:'slides/final/L'+number+'.pdf'};
}

function reviewQuestionSources(question){
 const {pdf}=reviewDeck(question.chapter);
 return new Set(question.sources.filter(item=>item.pdf===pdf).map(item=>item.page));
}

export function examQuestionGroup(question){
 const {code}=reviewDeck(question.chapter);
 if(!reviewChapters.has(code))reviewChapters.set(code,mapChapterEntries(code));
 const pages=reviewQuestionSources(question);
 const text=reviewWords([question.topic,question.conceptKey,question.stem].filter(Boolean).join(' '));
 const groups=reviewChapters.get(code);
 const ranked=[];
 for(const group of groups){
  const hits=[...pages].filter(page=>page>=group.pages[0]&&page<=group.pages[1]);
  if(!hits.length)continue;
  const matches=group.topics.filter(topic=>{
   const [from,to]=Array.isArray(topic.pages)?topic.pages:[topic.pages,topic.pages];
   const term=reviewWords(topic.title);
   return term.length>=5&&hits.some(page=>page>=from&&page<=to)&&(' '+text+' ').includes(' '+term+' ');
  });
  const specificity=Math.max(0,...matches.map(topic=>reviewWords(topic.title).length));
  ranked.push({group,score:hits.length*10+(specificity?100+specificity:0)});
 }
 return ranked.sort((a,b)=>b.score-a.score)[0]?.group;
}

export function examDebrief(session,getQuestion){
 const chapters=new Map(),missed=[],skippedIds=[];
 for(const id of session.ids){
  const question=getQuestion(id);
  if(!question)continue;
  const row=chapters.get(question.chapter)||{chapter:question.chapter,total:0,correct:0,skipped:0};
  row.total++;
  const answer=session.answers[id];
  if(answer===question.correctAnswer)row.correct++;
  else if(answer)missed.push({question,weight:2});
  else {row.skipped++;skippedIds.push(id);}
  chapters.set(question.chapter,row);
 }
 const rows=[...chapters.values()].sort((a,b)=>a.chapter-b.chapter);
 return {chapters:rows,missed,skippedIds,correct:rows.reduce((sum,row)=>sum+row.correct,0)};
}

export function restoreFocusedSession(raw,bank){
 if(!Array.isArray(raw?.ids)||typeof raw.title!=='string')return null;
 const known=new Map(bank.map(question=>[question.id,question]));
 const ids=[...new Set(raw.ids.filter(id=>known.has(id)))].slice(0,8);
 if(!ids.length)return null;
 const answers=Object.fromEntries(ids.filter(id=>known.get(id).options.some(option=>option.id===raw.answers?.[id]))
  .map(id=>[id,raw.answers[id]]));
 const previous=raw.ids[Number.isInteger(raw.index)?raw.index:0];
 return {ids,answers,index:Math.max(0,ids.indexOf(previous)),title:raw.title.slice(0,160),lang:raw.lang==='en'?'en':'ar'};
}

export function focusedSessionPending(session){
 return Boolean(session&&session.ids.some(id=>!Object.hasOwn(session.answers,id)));
}

export function repeatedExamSeeds(questions,readAttempt){
 return questions.flatMap(question=>{
  const attempt=readAttempt(question.id);
  return attempt?.wrong&&attempt.misses>0?[{question,weight:attempt.misses}]:[];
 });
}

export function examWeakGroups(seeds){
 const groups=new Map();
 for(const {question,weight} of seeds){
  const group=examQuestionGroup(question);
  if(!group)continue;
  const entry=groups.get(group.id)||{...group,chapter:question.chapter,weight:0,missed:[]};
  entry.weight+=weight;
  entry.missed.push(question);
  groups.set(group.id,entry);
 }
 return [...groups.values()].sort((a,b)=>b.weight-a.weight||b.missed.length-a.missed.length);
}

export function buildExamDrill(bank,seeds,groupId='',excludedIds=[],maximum=8){
 const ranked=examWeakGroups(seeds);
 const targets=(groupId?ranked.filter(group=>group.id===groupId):ranked).slice(0,4);
 const excluded=new Set(excludedIds);
 const missedStems=new Set(seeds.map(({question})=>reviewWords(question.stem)));
 const selected=new Set(), selectedStems=new Set();
 const rankedPool=bank.map(question=>({question,group:examQuestionGroup(question)?.id}));
 const lanes=targets.map(target=>{
  const sourcePages=new Set(target.missed.flatMap(question=>[...reviewQuestionSources(question)]));
  const options=rankedPool.filter(item=>item.group===target.id).map(({question})=>({
   question,
   trustedOverlap:[...reviewQuestionSources(question)].filter(page=>sourcePages.has(page)).length,
   previewed:excluded.has(question.id)||missedStems.has(reviewWords(question.stem))
  }));
  options.sort((a,b)=>Number(a.previewed)-Number(b.previewed)||b.trustedOverlap-a.trustedOverlap);
  if(targets.length===1&&options[0]?.trustedOverlap>0&&options[1]?.trustedOverlap===options[0].trustedOverlap){
   const alternate=options.findIndex((item,i)=>i>1&&item.previewed===options[0].previewed&&item.trustedOverlap<options[0].trustedOverlap);
   if(alternate>1)options.splice(1,0,...options.splice(alternate,1));
  }
  return options.map(item=>item.question);
 });
 const order=[];
 while(order.length<maximum&&lanes.some(lane=>lane.length)){
  for(const lane of lanes){
   while(lane.length&&(selected.has(lane[0].id)||selectedStems.has(reviewWords(lane[0].stem))))lane.shift();
   if(!lane.length||order.length>=maximum)continue;
   const step=lane.shift();
   selected.add(step.id);selectedStems.add(reviewWords(step.stem));order.push(step.id);
  }
 }
 return {ids:order,title:groupId?targets[0]?.title:'تدريب على نقاط الضعف',
  groupCount:targets.length, freshCount:order.filter(id=>!excluded.has(id)).length};
}

export function orderExamDrill(pool,mapTopic){
 if(!mapTopic?.ordered)return null;
 const indexed=new Map(pool.map(question=>[question.id,question]));
 return [...mapTopic.ids].map(id=>indexed.get(id)).filter(Boolean);
}

export function renderDrillProgress(questions,answerFor,topic,attribute,exit){
 const attempted=questions.filter(question=>answerFor(question.id));
 const correct=attempted.filter(question=>answerFor(question.id)===question.correctAnswer).length;
 const finished=questions.length>0&&attempted.length===questions.length;
 return '<div class="exam-guided-progress"><div><strong>'+(finished?'اكتملت الجلسة':'<bdi dir="auto" lang="'+(topic.lang==='en'?'en':'ar')+'">'+reviewEscape(topic.title)+'</bdi>')
  +'</strong><span><bdi dir="ltr">'+attempted.length+' / '+questions.length+'</bdi> مجابة، <bdi>'+correct
  +'</bdi> صحيحة</span></div><button type="button" '+attribute+'="'+exit+'">'+(finished?'العودة للتدريب':'احفظ وارجع')+'</button>'
  +'<progress max="'+(questions.length||1)+'" value="'+attempted.length
  +'" aria-label="تقدّم الجلسة المركّزة"></progress></div>';
}

const correctionLabels={all:"الكل",missed:"خاطئة",skipped:"متروكة",correct:"صحيحة"};

export function renderExamCorrection(result,getQuestion,attribute,{feedback,meta=()=>"",context=()=>"",figure=()=>"",stem=q=>reviewEscape(q.stem)}){
 const counts={correct:0,missed:0,skipped:0};
 const rows=result.ids.map((id,index)=>{
  const question=getQuestion(id);
  const selected=result.answers[id];
  const status=!selected?"skipped":selected===question.correctAnswer?"correct":"missed";
  counts[status]++;
  const textFor=optionId=>reviewEscape(question.options.find(option=>option.id===optionId)?.text);
  const optionOrder=result.order?.[id]??question.options.map(option=>option.id);
  const choices=optionOrder.map((optionId,i)=>
   `<li class="${optionId===question.correctAnswer?"exam-choice-correct":""}"><bdi>${String.fromCharCode(65+i)}.</bdi> ${textFor(optionId)}</li>`).join("");
  return `<article class="exam-correction-row" data-result-question="${reviewEscape(id)}" data-status="${status}">
   <div class="exam-correction-meta"><span>سؤال <bdi>${index+1}</bdi></span><strong class="exam-correction-status">${correctionLabels[status]}</strong>${meta(question)}</div>
   <h3 class="en" lang="en">${stem(question,selected)}</h3>
   ${context(question)}${figure(question)}
   <dl class="exam-correction-answers" lang="en" dir="ltr">
    ${status!=="correct"?`<div><dt>Your answer:</dt><dd>${selected?textFor(selected):"Unanswered"}</dd></div>`:""}
    <div class="exam-correction-key"><dt>Correct answer:</dt><dd>${textFor(question.correctAnswer)}</dd></div>
   </dl>
   ${feedback(question,selected)}
   <details class="exam-correction-options"><summary>خيارات السؤال</summary><ol lang="en" dir="ltr">${choices}</ol></details>
  </article>`;
 });
 const filters=Object.entries(correctionLabels).map(([status,label])=>{
  if(status!=="all"&&!counts[status])return "";
  return `<button type="button" ${attribute}="result-filter" data-status="${status}" aria-pressed="${status==="all"}">${label}</button>`;
 }).join("");
 return `<section class="exam-correction" aria-labelledby="exam-correction-title">
  <header class="exam-correction-head"><h2 id="exam-correction-title">تصحيح الاختبار</h2>
   <div class="exam-correction-filters" role="group" aria-label="عرض الأسئلة حسب الإجابة">${filters}</div>
  </header><div class="exam-correction-list">${rows.join("")}</div>
 </section>`;
}

export function filterExamCorrection(button){
 const section=button.closest(".exam-correction");
 const status=button.dataset.status;
 for(const filter of section.querySelectorAll(".exam-correction-filters button")){
  filter.setAttribute("aria-pressed",String(filter===button));
 }
 for(const row of section.querySelectorAll(".exam-correction-row")){
  row.hidden=status!=="all"&&row.dataset.status!==status;
 }
}

export function renderExamDebrief(analysis,attribute,chapterTitle,correction,actions){
 const blocks=analysis.chapters.map(({chapter,total,correct,skipped})=>{
  const percent=Math.round(correct/total*100);
  return '<li class="exam-breakdown-row"><bdi class="exam-breakdown-code" dir="ltr">'+reviewDeck(chapter).code+'</bdi>'
   +'<div><bdi lang="en" dir="ltr">'+reviewEscape(chapterTitle(chapter))+'</bdi>'
   +'<progress value="'+correct+'" max="'+total+'" aria-label="النتيجة في '+reviewDeck(chapter).code+'"></progress></div>'
   +'<div class="exam-breakdown-score"><strong><bdi dir="ltr">'+correct+' / '+total+'</bdi></strong>'
   +'<span><bdi dir="ltr">'+percent+'%</bdi>'+(skipped?'، '+skipped+' متروك':'')+'</span></div></li>';
 }).join('');
 const topics=examWeakGroups(analysis.missed);
 const summary='<div class="exam-result-totals" aria-label="ملخص الإجابات">'
  +[['صحيحة',analysis.correct],['خاطئة',analysis.missed.length],['متروكة',analysis.skippedIds.length]].map(([label,count])=>
   '<div><strong><bdi>'+count+'</bdi></strong><span>'+label+'</span></div>').join('')+'</div>';
 const next=topics[0]?'<div class="exam-next-action"><div><h2>الخطوة التالية</h2><p><bdi lang="en" dir="ltr">'
  +reviewEscape(topics[0].title)+'</bdi></p></div><button type="button" '+attribute+'="result-focus" data-topic="'
  +reviewEscape(topics[0].id)+'" class="primary">تدرّب على هذا الموضوع</button></div>'
  :'';
 const weak=topics.slice(0,5).map(group=>'<li class="exam-focus-row"><div><bdi lang="en" dir="ltr">'
  +reviewEscape(group.title)+'</bdi><span>'+group.missed.length+' سؤال للمراجعة</span></div><div class="exam-focus-actions">'
  +'<button type="button" '+attribute+'="result-map" data-topic="'+reviewEscape(group.id)+'">افتح في الخريطة</button>'
  +'<button type="button" '+attribute+'="result-focus" data-topic="'+reviewEscape(group.id)+'">تدرّب على الموضوع</button></div></li>').join('');
 return '<section class="exam-debrief" aria-label="تحليل نتيجة الاختبار">'+summary+next+correction+actions+'<div class="exam-breakdown">'
  +'<h2>النتيجة حسب المحاضرة</h2><ul>'+blocks+'</ul></div>'
  +(weak?'<div class="exam-focus"><div class="exam-focus-header"><h2>مواضيع تحتاج مراجعة</h2>'
    +'<button type="button" '+attribute+'="result-focus" class="study-text-button">تدرّب على كل مواضيع الأخطاء</button></div><ul>'+weak+'</ul></div>':'')
  +'</section>';
}
