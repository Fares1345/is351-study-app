import {scrollStudyTarget,updateStudyPageMotion} from './study-motion.js';
import {formatAssessmentTitle,readStudyResource,renderStudyHint} from './assessment-content.js';
import {toggleExamMark, renderExamNavigator, examDebrief, repeatedExamSeeds, buildExamDrill, orderExamDrill, renderExamDebrief, renderExamCorrection, filterExamCorrection, renderDrillProgress, restoreFocusedSession, focusedSessionPending, examWeakGroups} from './exam-review.js';
import {createCourseRoadmap,formatChapterCode} from './course-roadmap.js';
import {finalValidateKit,finalCardPool,finalCalculate,finalSlideExcerpt} from './final-aids.js';
import {FINAL_KEY,FINAL_LECTURES,finalEmpty,finalShuffle,finalValidateBank,finalPool,finalOrders,finalNewSession,finalRecord,finalChoose,finalFinish,finalRestore,finalStats,finalSourceFor} from './final-core.js';
export function createFinalApp(){
 const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),app=()=>document.getElementById('app');
 const finalCourseMap=createCourseRoadmap('final');
 const studyTools={};
let examNavigationOpen=false, examTab='mock', archiveChapter='', trainingAdvanced=false;
 const trainingFilter=(values={})=>({chapter:'',kind:'',mode:'all',search:'',sourcePDF:'',...values});
 let kit=null,cardIds=null,cardIndex=0,cardFlipped=false,cardChapter='',cardMode='all',lawValues={},lawResults={};
 let qs=[],finalMockQuestions=[],finalPracticeHints={},scope=null,p=finalEmpty(),loaded=null,active=false,page='home',filter=trainingFilter(),ids=null,index=0,orders={},answers={},setup={chapter:'',count:'',minutes:''},timer=null,saveError=false;
 const title=c=>scope.lecturesMetadata.find(l=>l.lecture===c)?.title||'';
 const lectureName=c=>`<bdi lang="en" dir="ltr">${e(title(c))}</bdi>`;
 const qmap=()=>new Map(qs.map(q=>[q.id,q]));
 const examMap=()=>new Map([...qs,...finalMockQuestions].map(q=>[q.id,q]));
 function save(){try{localStorage.setItem(FINAL_KEY,JSON.stringify(p));saveError=false;}catch{saveError=true;}}
 function message(t){document.getElementById('notice').textContent=t;}
 async function load(){if(loaded)return loaded;loaded=(async()=>{const data=async(id,file)=>{const node=document.getElementById(id);if(node)return JSON.parse(node.textContent);const r=await fetch(file);if(!r.ok)throw Error('Missing final data');return r.json();};const [scopeData,questionData,kitData,assessments,hints]=await Promise.all([data('is351-final-scope','content/final/scope.json'),data('is351-final-data','content/final/questions_verified.json'),data('is351-final-kit','content/final/study_kit.json'),readStudyResource("is351-mock-data","content/mock_questions.json"),readStudyResource("is351-hint-data","content/practice_hints.json")]);scope=scopeData;qs=finalValidateBank(questionData,scope);kit=finalValidateKit(kitData,qs,scope);
   finalMockQuestions=assessments.final;finalPracticeHints=hints;
   try{p=finalRestore(JSON.parse(localStorage.getItem(FINAL_KEY)),qs,kit.flashcards,finalMockQuestions);}catch{message("تعذّر قراءة تقدّمك في الفاينل. تقدر تستورد نسخة احتياطية.");}})();try{return await loaded;}catch(err){loaded=null;throw err;}}
 const nav=[
  ['home','◫','الرئيسية'],['roadmap','◎','مسار المذاكرة'],
  ['summaries','≡','ملخصات المحاضرات'],['formulas','∑','القوانين'],
  ['flashcards','▱','بطاقات المذاكرة'],['training','▤','التدريب'],
  ['exams','◷','الاختبارات'],['progress','▥','التقدّم'],['settings','⚙','الإعدادات']
 ];
 const button=(action,text,extra='')=>`<button data-final="${action}" ${extra}>${text}</button>`;
 const heading=(h,t='')=>`<div class="intro"><div><h1>${h}</h1>${t?`<p class="muted">${t}</p>`:''}</div></div>`;
 const chapterOptions=(v,all=true)=>`${all?`<option value="">${'كل المحاضرات'}</option>`:''}${FINAL_LECTURES.map(c=>`<option value="${c}" ${String(v)===String(c)?'selected':''} lang="en" dir="ltr">${formatChapterCode(c)}, ${e(title(c))}</option>`).join('')}`;
 const sourceLabel=kind=>kind==='assessment'?'أسئلة التقييم':kind==='past'?'أسئلة سابقة':'أسئلة تدريبية';
 const kindOptions=v=>`<option value="">${'كل المصادر'}</option>${['past','generated'].map(kind=>
  `<option value="${kind}" ${v===kind?'selected':''}>${sourceLabel(kind)}</option>`).join('')}`;
 const summaryPdf=summary=>summary.englishGuide?.pdf??summary.pdf.replace(/\.pdf$/,'-Visual.pdf');
 function slideExcerpt(source,focus,reason){
  const parts=finalSlideExcerpt(source.quoteOrVisualEvidence,focus,reason,source.evidenceType);
  const content=parts.map(part=>`<p>${e(part)}</p>`).join('');
  return source.evidenceType==='visual'?`<div class="final-quote" lang="en" dir="ltr">${content}</div>`:`<blockquote class="final-quote" lang="en" dir="ltr">${content}</blockquote>`;
 }
 function slideReferences(sources,chapter,focus,reason){
  return `<details class="final-slide-references">
   <summary>Slide references</summary>
   ${sources.map(s=>`<section class="final-slide-reference">
    <a href="${e(s.pdf)}#page=${s.page}" target="_blank" rel="noopener">${formatChapterCode(chapter)} (PDF page ${s.page}) ↗</a>
    ${slideExcerpt(s,focus,reason)}
   </section>`).join('')}
  </details>`;
 }
 function explanation(q,{answer,original,chosenReason}={}){
  const focus=q.type==='true_false'?q.stem:q.options.find(option=>option.id===q.correctAnswer).text;
  return `<div class="final-answer-guide" lang="en" dir="ltr">
   ${answer?`<div class="final-answer-key"><h3>Correct answer</h3><p>${e(answer)}</p></div>`:''}
   ${chosenReason?`<div class="final-choice-feedback"><h3>Why your choice doesn’t fit</h3><p>${e(chosenReason)}</p></div>`:''}
   <div class="final-answer-reason">
    <h3>Why it’s correct</h3>
    <p class="final-explanation" lang="en" dir="ltr">${e(q.explanationEn)}</p>
    ${q.calculationEn?`<div class="final-calculation"><h4>Calculation</h4><ol>${q.calculationEn.map(step=>`<li>${e(step)}</li>`).join('')}</ol></div>`:''}
   </div>
   ${slideReferences(q.sources,q.chapter,focus,q.explanationEn)}
   ${original?`<a class="final-original-link" href="${e(original.pdf)}#page=${original.page}" target="_blank" rel="noopener">Original question (PDF page ${original.page}) ↗</a>`:''}
  </div>`;
 }
 function evidence(q,selected,showAnswer=true){
  const answer=q.options.find(o=>o.id===q.correctAnswer).text;
  const original=finalSourceFor(q,page==='training'?filter.sourcePDF:'');
  const chosenReason=selected&&selected!==q.correctAnswer?q.choiceFeedbackEn?.distractors[selected]:null;
  return `<section class="final-feedback" data-final-feedback tabindex="-1">${explanation(q,{answer:showAnswer?answer:null,original,chosenReason})}</section>`;
 }
 function questionStem(stem,clues){
  if(!clues)return e(stem);
  let cursor=0;
  const parts=[];
  for(const clue of clues){
   const start=stem.indexOf(clue,cursor);
   if(start<0)continue;
   parts.push(e(stem.slice(cursor,start)),'<mark class="final-question-clue">'+e(clue)+'</mark>');
   cursor=start+clue.length;
  }
  parts.push(e(stem.slice(cursor)));
  return parts.join('');
 }
 function card(q,answer,order,reveal=false,mode='study'){
  const source=page==='training'?finalSourceFor(q,filter.sourcePDF):null;
  if(source?.stem)q={...q,stem:source.stem,options:source.options};
  const clues=reveal&&answer?q.choiceFeedbackEn?.clues:undefined;
  return `<article class="panel final-question" data-question-id="${q.id}"><div class="row"><span class="badge"><bdi dir="ltr">${formatChapterCode(q.chapter)}</bdi>، ${sourceLabel(q.sourceKind)}</span><span class="difficulty difficulty-${q.difficulty}">${{easy:"سهل",medium:"متوسط",hard:"صعب"}[q.difficulty]}</span>${q.sourceKind==='assessment'?'':button('bookmark',p.bookmarks.includes(q.id)?"★ محفوظ":"☆ احفظ",`data-id="${q.id}" aria-pressed="${p.bookmarks.includes(q.id)}"`)}</div><h2 class="en" lang="en" ${page==='training'||mode==='mock'?'tabindex="-1"':''}>${questionStem(q.stem,clues)}</h2><div class="final-options" dir="ltr">${order.map((oid,i)=>{const o=q.options.find(o=>o.id===oid);return `<button class="option ${answer===oid?'selected':''} ${reveal&&oid===q.correctAnswer?'correct':''} ${reveal&&answer===oid&&oid!==q.correctAnswer?'incorrect':''}" data-final="${mode==='mock'?'answer-mock':'answer-study'}" data-id="${q.id}" data-option="${oid}" ${reveal?'disabled':''} aria-pressed="${answer===oid}" lang="en"><span class="option-letter">${'ABCD'[i]}</span><span>${e(o.text)}</span>${reveal&&oid===q.correctAnswer?'<span lang="ar" aria-label="الإجابة الصحيحة">✓</span>':''}</button>`;}).join('')}</div>${reveal?evidence(q,answer):page==='training'&&mode==='study'?renderStudyHint(finalPracticeHints[q.id]):''}</article>`;}
 function home(){
  const progress=finalStats(p,qs);
  const session=p.session;
  return `<div class="study-home">
   <header class="study-home-heading final-home-heading"><h1>الاختبار النهائي</h1></header>
   <div class="study-home-overview">
    <section class="study-home-start" aria-label="أدوات الفاينل">
     <div class="study-home-actions">
      ${session?button('resume','كمّل الاختبار','class="primary"'):focusedSessionPending(p.focusedSession)?button('focus-resume','كمّل التدريب المركّز','class="primary"'):button('quick-exam','اختبار سريع (10 أسئلة)','class="primary"')}
      ${!session&&focusedSessionPending(p.focusedSession)?button('quick-exam','اختبار سريع (10 أسئلة)','class="study-text-button"'):''}
     </div>
     <div class="study-home-shortcuts" role="group" aria-label="اختصارات المذاكرة">
      ${button('nav','التدريب','data-page="training" class="study-text-button"')}
      ${button('nav','الملخصات','data-page="summaries" class="study-text-button"')}
      ${button('exam-tab','اختبارات سابقة','data-tab="past" class="study-text-button"')}
     </div>
     ${session?`<p class="study-home-session">حُلّ <bdi dir="ltr">${Object.keys(session.answers).length} / ${session.ids.length}</bdi> في الاختبار المحفوظ${session.deadline?'، المؤقت مستمر':''}</p>`:''}
    </section>
    <section class="study-home-progress metrics" aria-labelledby="study-progress-title">
     <div class="study-progress-heading">
      <h2 id="study-progress-title">تقدّمك</h2>
      <span><bdi dir="ltr">${progress.seen} / ${qs.length}</bdi> سؤالًا محلولًا</span>
     </div>
     <progress value="${progress.seen}" max="${qs.length}" aria-label="الأسئلة المحلولة في الفاينل"></progress>
     ${progress.seen?`<div class="study-progress-detail"><span>الدقة <bdi dir="ltr">${progress.accuracy}%</bdi></span>${progress.wrong?button('train-mistakes',`راجع الأخطاء (<bdi>${progress.wrong}</bdi>)`,'class="study-text-button"'):''}</div>`:''}
    </section>
   </div>
   <section class="study-home-index" aria-labelledby="study-index-title">
    <header class="study-index-heading">
     <h2 id="study-index-title">المحاضرات</h2>
     ${button('nav','مسار المذاكرة','data-page="roadmap" class="study-text-button"')}
    </header>
    <ol class="study-index-list final-home-lectures" role="list">${scope.lecturesMetadata.map((lecture,index)=>{
     const chapter=lecture.lecture;
     const bank=qs.filter(q=>q.chapter===chapter);
     const {seen}=finalStats(p,bank);
     return `<li class="study-index-row">
      <bdi class="study-index-code">${formatChapterCode(chapter)}</bdi>
      <div class="study-index-topic">
       <h3 lang="en" dir="ltr">${lectureName(chapter)}</h3>
      </div>
      <p class="study-index-count">${seen?`<bdi dir="ltr">${seen} / ${bank.length}</bdi> سؤالًا محلولًا`:`<bdi>${bank.length}</bdi> سؤال`}</p>
      <div class="study-index-actions">
       <a href="${summaryPdf(kit.summaries[index])}" target="_blank" rel="noopener">ملخص</a>
       <a href="${lecture.pdf}" target="_blank" rel="noopener">السلايدات</a>
       ${button('chapter','التدريب',`data-chapter="${chapter}"`)}
      </div>
     </li>`;
    }).join('')}</ol>
   </section>
  </div>`;
 }
 function roadmap(){return '<section id="course-roadmap"></section>';}
 function mountFinalCourseMap(){
  finalCourseMap.mount(document.getElementById('course-roadmap'),{
   questions:qs,progress:p.roadmapProgress,attempted:id=>Boolean(p.attempts[id]?.total),save,
   next:focusedSessionPending(p.focusedSession)?{resume:{title:p.focusedSession.title,button:button('focus-resume','كمّل التدريب المركّز','class="primary"')}}:{group:p.nextStudyTopic},
   resources:chapter=>({
    pdf:scope.lecturesMetadata.find(lecture=>lecture.lecture===chapter).pdf,
    summary:summaryPdf(kit.summaries.find(summary=>summary.chapter===chapter))
   }),
   practice:(chapter,topic)=>openTraining({chapter:String(chapter),mapTopic:{title:topic.title,ids:new Set(topic.questions.map(q=>q.id))}}),
   chapterTools:chapter=>{
    const chapterStats=finalStats(p,qs.filter(q=>q.chapter===chapter));
    return `${button('chapter','تدرّب على المحاضرة',`data-chapter="${chapter}"`)}
     ${button('chapter-cards','بطاقات المذاكرة',`data-chapter="${chapter}"`)}
     ${chapterStats.wrong?button('train-mistakes',`أعد حل أخطائك (${chapterStats.wrong})`,`data-chapter="${chapter}"`):''}
     <label class="reading-check"><input type="checkbox" data-final-read="${chapter}" ${p.read.includes(chapter)?'checked':''}> قرأت الملخص</label>`;
   },
   footer:`<section class="course-map-review"><h2>المراجعة النهائية</h2><div class="row">
    ${p.session?button('resume','كمّل الاختبار'):''}
    ${button('exam-tab','جهّز اختبارًا تجريبيًا','data-tab="mock" class="primary"')}
    ${button('exam-tab','الاختبارات السابقة','data-tab="past"')}
   </div></section>`
  });
 }
 function resetStudy(){
  const pool=finalPool(qs,filter,p);
  const round=orderExamDrill(pool,filter.mapTopic)??finalShuffle(pool);
  ids=round.map(q=>q.id);
  orders=finalOrders(round);
  index=filter.mapTopic?.ordered?Math.min(p.focusedSession?.index||0,Math.max(0,round.length-1)):0;
  answers=filter.mapTopic?.ordered?{...p.focusedSession?.answers}:{};
 }
 function optionGroup(label,action,key,selected,items){
  return `<div class="final-view-options" role="group" aria-label="${label}">${items.map(([value,text])=>
   button(action,text,`type="button" data-${key}="${value}" aria-pressed="${value===selected}"`)
  ).join('')}</div>`;
 }
 function trainingView(){
  if(ids===null)resetStudy();
  const bankById=qmap();
  const q=bankById.get(ids[index]);
  const count=finalPool(qs,filter,p).length;
  const source=kit.documents.find(d=>d.pdf===filter.sourcePDF);
  const lecture=scope.lecturesMetadata.find(l=>String(l.lecture)===filter.chapter);
  const modes=[['all','الكل'],['wrong','الأخطاء'],['bookmarks','المحفوظة']];
  const filtered=filter.chapter||filter.kind||filter.search||filter.sourcePDF||filter.mapTopic;
  const guided=filter.mapTopic?.ordered;
  return `${heading(guided?'التدريب المركّز':'التدريب')}
   ${guided?renderDrillProgress(ids.map(id=>bankById.get(id)),id=>answers[id],filter.mapTopic,'data-final','training-reset'):''}
   <div class="study-workbench study-practice">${guided?'':`<aside class="study-workbench-tools"><details class="panel study-tools-panel" data-study-tools="practice" ${studyTools["practice"]??matchMedia("(min-width: 1025px)").matches?"open":""}><summary><span class="training-filter-summary"><span>تصفية الأسئلة</span><span class="study-tools-count"><bdi>${count}</bdi> سؤال</span></span></summary><section class="training-filters study-tools-content">
    ${optionGroup('نوع التدريب','training-mode','mode',filter.mode,modes)}
    <div class="final-controls training-scope">
     <label>${'المحاضرة'}<select id="final-chapter">${chapterOptions(filter.chapter)}</select></label>
    </div>
    <details id="final-training-advanced" class="training-advanced" ${trainingAdvanced?'open':''}>
     <summary>${'المصدر والبحث'}${filter.kind||filter.search?` <span class="badge">${'تصفية مفعّلة'}</span>`:''}</summary>
     <div class="final-controls">
      <label>${'مصدر الأسئلة'}<select id="final-kind">${kindOptions(filter.kind)}</select></label>
      <label>${'بحث'}<input id="final-search" type="search" value="${e(filter.search)}" placeholder="${'ابحث بكلمات إنجليزية'}" dir="ltr"></label>
     </div>
     ${lecture?`<a href="${lecture.pdf}" download>${'حمّل السلايدات'} ↓</a>`:''}
    </details>
    ${filter.mapTopic?`<div class="course-map-filter"><bdi dir="auto" lang="${filter.mapTopic.lang||'en'}">${e(filter.mapTopic.title)}</bdi>${button('training-reset','إلغاء تحديد الموضوع')}</div>`:''}
    ${source?`<div class="training-document"><span>${'الملف'} <bdi lang="en" dir="ltr">${e(source.title)}</bdi></span>${button('clear-document','ألغِ تصفية الملف')}</div>`:''}
    ${!filter.mapTopic&&finalReviewSeeds().length?`<div class="exam-guided-entry">${button('guided-review','تدرّب على نقاط ضعفك','class="primary"')}</div>`:''}
    <div class="training-controls">
     ${filtered?button('training-reset','ألغِ التصفية'):''}
     ${button('shuffle','غيّر الترتيب ↻',count>1?'':'disabled')}
    </div>
   </section></details></aside>`}
   <div class="study-workbench-body">${q?`${card(q,answers[q.id],orders[q.id],!!answers[q.id])}
   <nav class="final-study-navigation study-practice-nav" aria-label="التنقل بين أسئلة التدريب">
    ${button('previous','السابق',`type="button" ${index===0?'disabled':''}`)}
    <bdi dir="ltr">${index+1} / ${ids.length}</bdi>
    ${button('next','السؤال التالي ←',`type="button" class="primary" ${index>=ids.length-1?'disabled':''}`)}
   </nav>`:`<section class="panel">
    <h2>${filter.mode==='wrong'?'ما فيه أخطاء في الأسئلة المحددة':
      filter.mode==='bookmarks'?'ما فيه أسئلة محفوظة هنا':
      'ما فيه أسئلة تطابق التصفية'}</h2>
    <p>${filtered?'جرّب تغيّر التصفية أو تختار كل المحاضرات.':
      filter.mode==='wrong'?'تظهر هنا الأسئلة اللي جاوبت عليها غلط.':
      'اضغط «احفظ» على السؤال عشان يظهر هنا.'}</p>
   </section>`}</div></div>`;
 }
 function examsView(){
  const tabs=[['mock','اختبار تجريبي'],['past','الاختبارات السابقة']];
  return `${heading('الاختبارات','سوّ اختبار تجريبي أو افتح ملفات الاختبارات السابقة.')}
   <div class="exam-view-options">${optionGroup('أقسام الاختبارات','exam-tab','tab',examTab,tabs)}</div>
   ${examTab==='past'?pastView():mockSetup()}`;
 }
 function mockSetup(){
  const pool=finalPool(finalMockQuestions,setup,p);
  return `${p.session?`<section class="panel exam-saved"><h2>${'اختبار محفوظ'}</h2>
    <div class="row">${button('resume','كمّل الاختبار','class="primary"')}
    ${button('discard','احذف المحاولة المحفوظة')}</div></section>`:''}
   <form id="final-mock-form" class="panel">
    <h2>${'إعداد اختبار تجريبي'}</h2>
    <p>${'اختر المحاضرة وعدد الأسئلة. التصحيح يظهر بعد التسليم.'}</p>
    <div class="final-controls exam-scope">
     <label>${'المحاضرة'}<select id="final-setup-chapter">${chapterOptions(setup.chapter)}</select></label>
     <label>${'عدد الأسئلة'}<input id="final-setup-count" type="number" inputmode="numeric" min="1" max="${pool.length}" value="${e(setup.count)}" placeholder="${pool.length?`من 1 إلى ${pool.length}`:'—'}" ${pool.length?'required':'disabled'}></label>
     <label>${'المدة بالدقائق (اختياري)'}<input id="final-setup-minutes" type="number" inputmode="numeric" min="1" max="600" value="${e(setup.minutes)}" placeholder="${'بدون وقت محدد'}"></label>
    </div>
    <p>${pool.length?`${pool.length} سؤال متاح.`:'اختر محاضرة ثانية.'}</p>
    <button class="primary" type="submit" ${p.session||!pool.length?'disabled':''}>${'ابدأ الاختبار'}</button>
    <p id="final-setup-error" role="alert"></p>
   </form>`;
 }
 function mock(){const s=p.session;if(!s){page='exams';examTab='mock';return examsView();}const q=examMap().get(s.ids[s.index]);return `${heading("اختبار تجريبي")}${renderExamNavigator(s,'data-final',{timerId:'final-timer',expanded:examNavigationOpen})}${card(q,s.answers[q.id],s.order[q.id],false,'mock')}<div class="row">${button('mock-previous',"السابق",s.index===0?'disabled':'')}${button('mock-next',"التالي",s.index===s.ids.length-1?'disabled':'')}${button('finish',"سلّم الاختبار",'class="primary"')}${button('nav',"احفظ وارجع",'data-page="home"')}</div>`;}
 function results(){
  const result=p.lastResult;
  if(!result)return heading("ما فيه نتيجة محفوظة");
  const bankById=examMap();
  const getQuestion=id=>bankById.get(id);
  const correction=renderExamCorrection(result,getQuestion,"data-final",{
   feedback:(q,selected)=>evidence(q,selected,false),
   stem:(q,selected)=>questionStem(q.stem,selected?q.choiceFeedbackEn?.clues:undefined),
   meta:q=>q.sourceKind==="assessment"?"":button("bookmark",p.bookmarks.includes(q.id)?"★ محفوظ":"☆ احفظ",`data-id="${q.id}" aria-pressed="${p.bookmarks.includes(q.id)}"`)
  });
  const actions=`<div class="row">${button("exam-tab","اختبار جديد",'data-tab="mock"')}</div>`;
  return `${heading("نتيجة الاختبار",`<bdi dir="ltr">${result.correct} / ${result.total} (${Math.round(result.correct/result.total*100)}%)</bdi>`)}
   ${renderExamDebrief(examDebrief(result,getQuestion),"data-final",title,correction,actions)}`;
 }
 function progress(){const s=finalStats(p,qs);return `${heading("التقدّم","تقدّمك في الفاينل محفوظ على هذا الجهاز.")}<section class="panel"><p>${`حلّيت <bdi dir="ltr">${s.seen} / ${qs.length}</bdi> سؤال، الإجابات الصحيحة <bdi dir="ltr">${s.accuracy}%</bdi>، الأخطاء ${s.wrong}`}</p><progress value="${s.seen}" max="${qs.length}" aria-label="${"التقدّم في الفاينل"}"></progress><p>${`قرأت <bdi dir="ltr">${p.read.length} / 7</bdi> ملخصات، أكملت ${p.history.length} اختبار`}</p><p>${`أتقنت <bdi dir="ltr">${Object.values(p.cardMarks).filter(v=>v==='known').length} / ${kit.flashcards.length}</bdi> بطاقة`}</p></section><section class="panel"><h2>${"المحاولات السابقة"}</h2>${p.lastResult?button('last-result','شوف نتيجة آخر اختبار'):''}${p.history.length?`<div class="final-history"><table><thead><tr><th>${"التاريخ"}</th><th>${"النتيجة"}</th><th>${"النسبة"}</th></tr></thead><tbody>${[...p.history].reverse().map(h=>`<tr><td>${new Date(h.finished).toLocaleString('en-GB')}</td><td><bdi dir="ltr">${h.correct}/${h.total}</bdi></td><td><bdi dir="ltr">${Math.round(h.correct/h.total*100)}%</bdi></td></tr>`).join('')}</tbody></table></div>`:`<p>${'تظهر نتائجك هنا بعد ما تسلّم اختبار تجريبي.'}</p>`}</section>`;}
 function summaryLinks(summary){
  const href=summaryPdf(summary);
  return `<div class="row"><a class="source" href="${href}" target="_blank" rel="noopener">${'افتح الملف ↗'}</a><a class="source" href="${href}" download>${'حمّل الملف ↓'}</a></div>`;
 }
 function summariesView(){
  return `${heading('ملخصات المحاضرات','المحاضرات <bdi dir="ltr">CH05–CH11</bdi>')}
   <section class="panel"><h2>${'ملخص الفاينل الكامل'}</h2>
    <p>أربع صفحات لكل محاضرة مع مراجع السلايدات.</p>
     ${summaryLinks(kit.combinedSummary)}</section>
   <div class="chapters">${kit.summaries.map(s=>`<article class="panel"><span class="badge inline-en">${formatChapterCode(s.chapter)}</span><h2>${lectureName(s.chapter)}</h2>${summaryLinks(s)}</article>`).join('')}</div>`;
 }
 function formulaView(){
  return `${heading('القوانين','قوانين الفاينل مع طريقة الحساب.')}
   <div class="law-grid">${kit.formulas.map(f=>{
    return `<article class="panel law-card"><span class="badge"><bdi dir="ltr">${formatChapterCode(f.chapter)}</bdi> (صفحة ${f.source.page})</span>
     <h2 class="en" lang="en" dir="ltr">${e(f.title)}</h2><div class="law-expression en" dir="ltr">${e(f.formula)}</div><p class="en" lang="en" dir="ltr">${e(f.condition)}</p>
     <form data-final-law="${f.id}"><div class="final-controls">${f.inputs.map(i=>`<label><bdi dir="ltr">${e(i.key)}</bdi><small lang="en" dir="ltr">${e(i.label)}</small><input name="${i.key}" type="number" step="${i.integer?'1':'any'}" min="${i.min}" max="${i.max}" inputmode="decimal" required value="${e(lawValues[f.id]?.[i.key]??'')}"></label>`).join('')}</div>
     <button type="submit" class="primary">${'احسب'}</button><output class="law-result" dir="ltr" aria-live="polite"><bdi dir="auto">${e(lawResults[f.id]??'')}</bdi></output></form>
     <details><summary>${'المرجع من السلايدات'}</summary>${slideExcerpt(f.source,f.title,f.condition)}<a href="${f.source.pdf}#page=${f.source.page}" target="_blank" rel="noopener"><bdi dir="ltr">${formatChapterCode(f.chapter)}</bdi> (صفحة ${f.source.page}) ↗</a></details>
    </article>`;
   }).join('')}</div>`;
 }
 function resetFinalCards(){cardIds=finalShuffle(finalCardPool(kit.flashcards,cardChapter,cardMode,p.cardMarks).map(c=>c.id));cardIndex=0;cardFlipped=false;}
 function flashcardsView(){
  if(cardIds===null)resetFinalCards();
  const available=kit.flashcards.filter(c=>!cardChapter||c.chapter===Number(cardChapter));
  const known=available.filter(c=>p.cardMarks[c.id]==='known').length;
  const review=available.filter(c=>p.cardMarks[c.id]==='review').length;
  const modes=[['all','كل البطاقات'],['new','جديدة'],['review','تحتاج تدريب'],['known','أتقنتها']];
  const controls=`<aside class="study-workbench-tools"><details class="panel study-tools-panel" data-study-tools="flashcards" ${studyTools["flashcards"]??matchMedia("(min-width: 1025px)").matches?"open":""}><summary>إعدادات البطاقات</summary><div class="kit-filters">
   <label for="final-card-chapter">${'المحاضرة'}<select id="final-card-chapter">${chapterOptions(cardChapter)}</select></label>
   <label for="final-card-mode">${'البطاقات'}<select id="final-card-mode">${modes.map(([id,label])=>`<option value="${id}" ${cardMode===id?'selected':''}>${label}</option>`).join('')}</select></label>
   ${button('card-shuffle','غيّر الترتيب وابدأ من جديد ↻')}
  </div></details><section class="panel card-progress">
   <div class="row"><strong><bdi dir="ltr">${known} / ${available.length}</bdi> متقنة</strong><span>${review} ${'تحتاج تدريب'}</span><span>${available.length-known-review} جديدة</span></div>
   <progress max="${available.length||1}" value="${known}" aria-label="${'البطاقات المتقنة'}"></progress>
  </section></aside>`;
  const c=kit.flashcards.find(card=>card.id===cardIds[cardIndex]);
  let body;
  if(!cardIds.length){
   body=`<section class="panel empty"><h2>${'ما فيه بطاقات تطابق التصفية'}</h2><p>${'اختر كل البطاقات أو غيّر المحاضرة.'}</p></section>`;
  }else if(!c){
   body=`<section class="panel card-complete"><h2 tabindex="-1">${'أنهيت الجولة'}</h2><p>${`عدد بطاقات الجولة ${cardIds.length}`}</p><div class="row">
    ${button('card-review-round','تدرّب على البطاقات المحددة','class="primary"')}
    ${button('card-shuffle','جولة جديدة')}
    ${button('card-prev','آخر بطاقة')}
   </div></section>`;
  }else{
   const mark=p.cardMarks[c.id];
   body=`<section class="flashcard-wrap">
    <div class="quiz-meta"><span class="badge inline-en">${formatChapterCode(c.chapter)}</span><bdi dir="ltr">${cardIndex+1} / ${cardIds.length}</bdi><span class="pill">${mark==='known'?'✓ أتقنتها':mark==='review'?'↺ تحتاج تدريب':'بطاقة جديدة'}</span></div>
    <button class="flashcard ${cardFlipped?'is-flipped':''}" data-final="card-flip" data-card-id="${c.id}" aria-pressed="${cardFlipped}" aria-label="${cardFlipped?'اعرض السؤال':'اقلب البطاقة عشان تشوف الإجابة'}">
     <span class="card-face-label">${cardFlipped?'الإجابة':'السؤال'}</span>
     ${cardFlipped?`<span class="card-prompt en" lang="en">${e(c.front)}</span><span class="card-copy final-card-copy en" lang="en" dir="ltr">${c.answer.map(line=>`<span class="final-card-answer-line">${e(line)}</span>`).join('')}</span>`:`<span class="card-copy en" lang="en">${e(c.front)}</span>`}
     <span class="card-flip-hint">${cardFlipped?'الرجوع للسؤال':'اعرض الإجابة'}</span>
    </button>
    ${cardFlipped?`<div class="row card-mastery">${button('card-known','✓ عرفتها','class="primary"')}${button('card-review','↺ أحتاج أتدرّب عليها')}</div>
      <section data-final-card-answer class="panel final-card-answer final-answer-guide" lang="en" dir="ltr">
       <div class="final-answer-reason"><h3>Remember this</h3><p class="final-explanation" lang="en" dir="ltr">${e(c.explanationEn)}</p></div>
       ${slideReferences(c.sources,c.chapter,c.answer.join(' '),c.explanationEn)}
      </section>`:''}
    <div class="row card-navigation">${button('card-prev','السابق',cardIndex===0?'disabled':'')}${button('card-next',cardIndex===cardIds.length-1?'أنه الجولة':'التالي')}</div>
   </section>`;
  }
  return `${heading('بطاقات المذاكرة')}<div class="flashcards-page study-workbench">${controls}<div class="study-workbench-body">${body}</div></div>`;
 }
 function updateCardView(){
  render();
  const target=document.querySelector('#final-content .flashcard, #final-content .card-complete h2');
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'nearest'});
 }
 function pastView(){
  const documents=kit.documents.map(doc=>({
   doc,count:finalPool(qs,{chapter:archiveChapter,sourcePDF:doc.pdf}).length
  })).filter(item=>item.count>0);
  return `<section class="panel final-controls archive-scope">
   <label>${'المحاضرة'}<select id="final-archive-chapter">${chapterOptions(archiveChapter)}</select></label>
   <p>${'اختر المحاضرة لعرض الملفات والأسئلة المرتبطة بها.'}</p>
  </section>
  <div class="final-roadmap">${documents.map(({doc,count})=>`<article class="panel">
   <span class="badge">${`${count} سؤال تدريبي`}</span>
   <h2><bdi lang="en" dir="ltr">${e(formatAssessmentTitle(doc.title))}</bdi></h2>
   <div class="row">
    <a class="source" href="${doc.pdf}" target="_blank" rel="noopener">${'افتح الملف الأصلي ↗'}</a>
    <a class="source" href="${doc.pdf}" download>${'حمّل الملف ↓'}</a>
    ${button('document-practice','تدرّب على الأسئلة',`data-document="${doc.id}" class="primary"`)}
   </div>
  </article>`).join('')}</div>${documents.length?'':`<section class="panel"><h2>${'ما فيه اختبارات سابقة تطابق هذه المحاضرة'}</h2>
   ${button('chapter','تدرّب على أسئلة المحاضرة',`data-chapter="${archiveChapter}" class="primary"`)}</section>`}`;
 }
 function settingsView(){return `${heading("الإعدادات","إعدادات قسم الفاينل وتقدّمك فيه.")}<section class="panel"><h2>${"المظهر"}</h2>${button('theme',p.theme==='light'?"فعّل الوضع الداكن":"فعّل الوضع الفاتح")}</section><section class="panel"><h2>${"النسخة الاحتياطية"}</h2><p>${"احفظ نسخة من إجاباتك ومحاولاتك وتقدّمك في البطاقات والملخصات."}</p><div class="row">${button('export',"صدّر تقدّم الفاينل")}${button('import',"استورد تقدّم الفاينل")}</div><input id="final-import" type="file" accept="application/json,.json" hidden></section><section class="panel"><h2>${"إعادة ضبط التقدّم"}</h2><p>${"يحذف تقدّم الفاينل من هذا الجهاز بعد التأكيد."}</p>${button('reset',"احذف تقدّم الفاينل")}</section>`;}

 const views={home,roadmap,training:trainingView,exams:examsView,exam:mock,results,progress,summaries:summariesView,formulas:formulaView,flashcards:flashcardsView,settings:settingsView};
 function render(){if(!active)return;const pageChanged=app().querySelector('#final-content')?.dataset.studyPage!==page;clearInterval(timer);const currentNav=page==='exam'||page==='results'?'exams':page;document.documentElement.dataset.theme=p.theme;app().innerHTML=`<div class="layout final-layout" lang="ar" dir="rtl"><aside class="sidebar"><div class="sidebar-head"><div class="brand"><img src="icon.svg" alt=""><strong>IS351<small>${"الاختبار النهائي"}</small></strong></div>${button('menu',"☰ القائمة",'class="mobile-menu-toggle" aria-expanded="false" aria-controls="final-navigation"')}</div><nav id="final-navigation" aria-label="${"قائمة الفاينل"}">${nav.map(([id,icon,label])=>button('nav',`<span aria-hidden="true">${icon}</span><span>${label}</span>`,`data-page="${id}" class="nav ${currentNav===id?'active':''}" ${currentNav===id?'aria-current="page"':''}`)).join('')}<a class="nav" href="challenge.html?exam=final"><span aria-hidden="true">◈</span><span>تحدي الأصدقاء</span></a></nav><div class="side-note"><a href="#exams">${"غيّر الاختبار"}</a><br><a href="#midterm">${"اختبار الميد ↗"}</a></div></aside><main id="main" tabindex="-1"><header class="topbar"><div><div class="eyebrow">الاختبار النهائي (<bdi dir="ltr">IS351</bdi>)</div><small>المحاضرات <bdi dir="ltr">CH05–CH11</bdi></small></div><div class="top-actions"><a href="#exams">${"غيّر الاختبار"}</a><span class="pill">${"محفوظ على هذا الجهاز"}</span></div></header>${saveError?`<p role="alert">${'تعذّر الحفظ على هذا الجهاز. تقدر تصدّر نسخة احتياطية من الإعدادات.'}</p>`:''}<div id="final-content">${views[page]()}</div><footer><span>راجعه <bdi lang="en" dir="ltr">Fares Albukairi</bdi></span></footer></main></div>`;
 const content=app().querySelector('#final-content');
 content.dataset.studyPage=page;
 updateStudyPageMotion(content,pageChanged);
 if(page==='roadmap')mountFinalCourseMap();
 if(page==='exam'&&p.session?.deadline){const update=()=>{if(!active||!p.session)return;const seconds=Math.max(0,Math.ceil((p.session.deadline-Date.now())/1000));const el=document.getElementById('final-timer');if(el)el.textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;if(!seconds)finish(false);};update();if(p.session)timer=setInterval(update,500);}}
 function go(dest){page=dest;render();document.getElementById('main')?.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
 function finalReviewSeeds(){
  const wrong=new Set(p.wrong);
  return repeatedExamSeeds(qs,id=>{
   const entry=p.attempts[id];
   return {wrong:wrong.has(id),misses:entry?entry.total-entry.correct:1};
  });
 }
 function startFinalReview(seeds,topic='',exclude=[]){
  const drill=buildExamDrill(qs,seeds,topic,exclude);
  if(!drill.ids.length){message('ما فيه أسئلة متاحة لهذه الجلسة.');return;}
  p.focusedSession={ids:drill.ids,title:drill.title,lang:topic?'en':'ar',index:0,answers:{}};
  return resumeFinalReview();
 }
 function resumeFinalReview(){
  const session=restoreFocusedSession(p.focusedSession,qs);
  if(!session)return;
  p.focusedSession=session;save();
  return openTraining({mapTopic:{title:session.title,ordered:true,lang:session.lang,ids:new Set(session.ids)}});
 }
 function beginQuickFinal(){
  if(p.session)return go('exam');
  if(!finalMockQuestions.length)return;
  p.session=finalNewSession(finalMockQuestions,Math.min(10,finalMockQuestions.length));examNavigationOpen=false;
  save();return go('exam');
 }

 function openTraining(values){filter=trainingFilter(values);resetStudy();return go('training');}
 function updateControl(selector){render();document.querySelector(selector)?.focus({preventScroll:true});}
 function updateStudyControl(selector){resetStudy();updateControl(selector);}
 function finish(ask=true){if(!p.session)return;if(ask&&!confirm(`تسلّم الاختبار؟ عدد الأسئلة بدون إجابة ${p.session.ids.length-Object.keys(p.session.answers).length}. الأسئلة المعلّمة للمراجعة ${p.session.marked?.length||0}.`))return;finalFinish(p,[...qs,...finalMockQuestions]);const bankById=examMap();p.nextStudyTopic=examWeakGroups(examDebrief(p.lastResult,id=>bankById.get(id)).missed)[0]?.id||null;if(filter.mode==='wrong')ids=null;save();go('results');}
 document.addEventListener('toggle',event=>{
  const target=event.target;
  if(!active||!target.isConnected)return;
  if(target.id==='final-training-advanced')trainingAdvanced=target.open;
  if(target.matches?.('details[data-study-tools]'))studyTools[target.dataset.studyTools]=target.open;
 },true);
 document.addEventListener('click',ev=>{if(!active)return;const b=ev.target.closest('[data-final]');if(!b)return;const a=b.dataset.final;
  if(a==='nav')return go(b.dataset.page);
  if(a==='train-mistakes')return openTraining({chapter:b.dataset.chapter||'',mode:'wrong'});
  if(a==='quick-exam')return beginQuickFinal();
  if(a==='focus-resume')return resumeFinalReview();
  if(a==='result-filter')return filterExamCorrection(b);
  if(a==='exam-toggle'&&page==='exam'){examNavigationOpen=!examNavigationOpen;return updateControl('[data-final="exam-toggle"]');}
  if(a==='exam-tab'){
   examTab=b.dataset.tab==='past'?'past':'mock';
   page='exams';
   return updateControl(`.exam-view-options [data-tab="${examTab}"]`);
  }
  if(a==='training-mode'){
   if(b.dataset.mode===filter.mode)return;
   filter.mode=b.dataset.mode;
   return updateStudyControl(`[data-final=training-mode][data-mode="${filter.mode}"]`);
  }
  if(a==='training-reset'){
   filter=trainingFilter({mode:filter.mode});
   return updateStudyControl('#final-chapter');
  }
  if(a==='chapter-cards'){cardChapter=b.dataset.chapter;cardMode='all';cardIds=null;page='flashcards';return render();}
  if(a==='document-practice'){const d=kit.documents.find(d=>d.id===b.dataset.document);if(!d)return;return openTraining({chapter:archiveChapter,kind:'past',sourcePDF:d.pdf});}
  if(a==='clear-document'){filter.sourcePDF='';return updateStudyControl('#final-chapter');}
  if(a==='card-flip'){cardFlipped=!cardFlipped;return updateCardView();}
  if(a==='card-shuffle'||a==='card-review-round'){if(a==='card-review-round')cardMode='review';resetFinalCards();return updateCardView();}
  if(a==='card-next'||a==='card-prev'){cardIndex=Math.max(0,Math.min(cardIds.length,cardIndex+(a==='card-next'?1:-1)));cardFlipped=false;return updateCardView();}
  if((a==='card-known'||a==='card-review')&&cardFlipped&&cardIds[cardIndex]){p.cardMarks[cardIds[cardIndex]]=a==='card-known'?'known':'review';save();cardIndex++;cardFlipped=false;return updateCardView();}
  if(a==='menu'){const nav=document.getElementById('final-navigation'),open=nav.classList.toggle('is-open');b.setAttribute('aria-expanded',String(open));return;}
  if(a==='bookmark'){
   const id=b.dataset.id,marked=!p.bookmarks.includes(id);
   p.bookmarks=marked?[...p.bookmarks,id]:p.bookmarks.filter(bookmark=>bookmark!==id);
   if(filter.mode==='bookmarks')ids=null;
   save();
   if(page==='results'){
    b.setAttribute('aria-pressed',String(marked));
    b.textContent=marked?'★ محفوظ':'☆ احفظ';
    return;
   }
   return render();
  }
  if(a==='chapter')return openTraining({chapter:b.dataset.chapter});
  if(a==='shuffle'){resetStudy();return render();}
  if(a==='previous'||a==='next'){
   index=Math.max(0,Math.min(ids.length-1,index+(a==='next'?1:-1)));
   if(filter.mapTopic?.ordered&&p.focusedSession){p.focusedSession.index=index;save();}
   render();
   scrollStudyTarget(document.querySelector('#final-content .final-question > h2'),{align:'start'});
   return;
  }
  if(a==='answer-study'){if(answers[b.dataset.id])return;const q=qmap().get(b.dataset.id);answers[q.id]=b.dataset.option;if(filter.mapTopic?.ordered&&p.focusedSession)p.focusedSession.answers[q.id]=b.dataset.option;finalRecord(p,q,b.dataset.option);save();render();
   scrollStudyTarget(document.querySelector('[data-final-feedback]'),{reveal:true});
   return;
  }
  if(a==='exam-mark'&&page==='exam'&&p.session){
   toggleExamMark(p.session);save();return updateControl('[data-final="exam-mark"]');
  }
  if(a==='exam-jump'&&page==='exam'&&p.session){
   const next=Number(b.dataset.index);
   if(!Number.isInteger(next)||next<0||next>=p.session.ids.length)return;
   p.session.index=next;examNavigationOpen=false;save();render();
   const question=document.querySelector('.final-question h2');
   scrollStudyTarget(question,{align:'start'});return;
  }
  if(a==='result-map'&&page==='results'&&finalCourseMap.selectGroup(b.dataset.topic)){page='roadmap';return render();}
  if(a==='result-focus'&&page==='results'&&p.lastResult){const bankById=examMap();return startFinalReview(examDebrief(p.lastResult,id=>bankById.get(id)).missed,b.dataset.topic,p.lastResult.ids);}
  if(a==='guided-review'&&page==='training')return startFinalReview(finalReviewSeeds(),'',Object.keys(p.attempts));
  if(a==='answer-mock'){if(!p.session)return;finalChoose(p.session,examMap().get(b.dataset.id),b.dataset.option);save();return render();}
  if(a==='resume'){examNavigationOpen=false;return go('exam');}
  if(a==='mock-previous'||a==='mock-next'){p.session.index=Math.max(0,Math.min(p.session.ids.length-1,p.session.index+(a==='mock-next'?1:-1)));save();return render();}
  if(a==='finish')return finish();
  if(a==='discard'){if(confirm("تحذف هذه المحاولة غير المكتملة؟ نتائجك السابقة تبقى محفوظة.")){p.session=null;save();render();}return;}
  if(a==='last-result')return go('results');
  if(a==='theme'){p.theme=p.theme==='light'?'dark':'light';save();return render();}
  if(a==='export'){const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='IS351-Final-Progress.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
  if(a==='import')return document.getElementById('final-import').click();
  if(a==='reset'&&confirm("تحذف تقدّم الفاينل من هذا الجهاز؟ تقدر تصدّر نسخة احتياطية أول.")){p=finalEmpty();ids=null;cardIds=null;save();render();}
 });
 document.addEventListener('change',async ev=>{if(!active)return;const el=ev.target,id=el.id;if(el.dataset.finalRead){const c=Number(el.dataset.finalRead);p.read=el.checked?[...new Set([...p.read,c])]:p.read.filter(n=>n!==c);save();render();document.querySelector(`[data-final-read="${c}"]`)?.focus({preventScroll:true});return;}
  if(id==='final-card-chapter'||id==='final-card-mode'){if(id==='final-card-chapter')cardChapter=el.value;else cardMode=el.value;resetFinalCards();return render();}
  if(id==='final-chapter'||id==='final-kind'){
   if(id==='final-chapter')delete filter.mapTopic;
    filter[id.slice(6)]=el.value;
   if(id==='final-kind'){
    trainingAdvanced=true;
    if(el.value==='generated')filter.sourcePDF='';
   }
   return updateStudyControl(`#${id}`);
  }
  if(id==='final-archive-chapter'){archiveChapter=el.value;return updateControl('#final-archive-chapter');}
  if(id==='final-search'){trainingAdvanced=true;filter.search=el.value;return updateStudyControl('#final-search');}
  if(id==='final-setup-chapter'){
   setup[id.slice(12)]=el.value;
   if(Number(setup.count)>finalPool(finalMockQuestions,setup,p).length)setup.count='';
   return updateControl(`#${id}`);
  }
  if(id==='final-import'){try{const f=el.files[0];if(!f||f.size>2e6)throw Error();const raw=JSON.parse(await f.text());if(raw.exam!=='final'||raw.version!==1)throw Error();const restored=finalRestore(raw,qs,kit.flashcards,finalMockQuestions);if(raw.session&&!restored.session)throw Error();if(confirm("تستبدل تقدّم الفاينل بالنسخة الاحتياطية؟")){p=restored;ids=null;cardIds=null;save();render();}}catch{message("ملف النسخة الاحتياطية غير صالح. تقدّمك محفوظ.");}return;}
 });
 document.addEventListener('input',ev=>{if(!active)return;if(ev.target.id==='final-setup-count')setup.count=ev.target.value;if(ev.target.id==='final-setup-minutes')setup.minutes=ev.target.value;});
 document.addEventListener('submit',ev=>{if(!active)return;if(ev.target.dataset.finalLaw){ev.preventDefault();const id=ev.target.dataset.finalLaw;lawValues[id]=Object.fromEntries(new FormData(ev.target));try{lawResults[id]=String(finalCalculate(id,lawValues[id]));}catch{lawResults[id]="أدخل قيمًا صحيحة. لازم تكون N عددًا صحيحًا موجبًا وP بين 0 و1.";}render();return;}if(ev.target.id!=='final-mock-form')return;ev.preventDefault();try{if(p.session)throw Error('كمّل محاولتك المحفوظة أول.');p.session=finalNewSession(finalPool(finalMockQuestions,setup,p),Number(setup.count),setup.minutes===''?null:Number(setup.minutes));examNavigationOpen=false;save();go('exam');}catch(err){document.getElementById('final-setup-error').textContent='اختر عدد أسئلة متاحًا. إذا حددت مدة، لازم تكون بين دقيقة و600 دقيقة.';}});
 return {async enter(){active=true;try{await load();if(!active)return;render();}catch{if(active)app().innerHTML='<main class="panel" lang="ar" dir="rtl"><h1>تعذّر تحميل قسم الفاينل.</h1><a href="#exams">اختر اختبارك</a></main>';}},leave(){active=false;updateStudyPageMotion(null);clearInterval(timer);}};
}
