import {playStudyEntrance,scrollStudyTarget,updateStudyPageMotion} from './study-motion.js';
import {formatAssessmentTitle,readStudyResource,renderStudyHint} from './assessment-content.js';
import {examMarkIds, toggleExamMark, renderExamNavigator, examDebrief, repeatedExamSeeds, buildExamDrill, orderExamDrill, renderExamDebrief, renderExamCorrection, filterExamCorrection, renderDrillProgress, restoreFocusedSession, focusedSessionPending, examWeakGroups} from './exam-review.js';
import {createCourseRoadmap,renderChooserFeatures} from './course-roadmap.js';
import {createFinalApp} from './final-app.js';
import {gradeUploadedMarks,midtermUploadedCatalogue,validateUploadedQuizzes,emptyUploadedProgress,restoreUploadedProgress,gradeUploadedSession} from './uploaded-quizzes.js';
import {validateStudyKit,calculateLaw,flashcardPool,validCardMarks} from './study-kit.js';
import {KEY,emptyProgress,shuffle,sourceLink,eligible,recordAnswer,validateProgress,stats,selectQuestions,studyRoadmap,retirePastProgress} from './core.js';
import {LEVELS,questionLevel} from './question-levels.js';
const titles=['Project Management Framework','Project Scope Management','Project Schedule Management','Project Cost Management'];
const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let examNavigationOpen=false;
let questions=[], midtermMockQuestions=[], practiceHints={}, p=emptyProgress(),view='home',filters={chapter:'',type:'',topic:'',mode:'all',search:''},pageIndex=0,result=null;
let setup={chapter:'',type:'',mode:'all',count:10,timed:false,minutes:10,bankKind:'original'}, selected=null, timerHandle, noticeHandle;
let mobileMenuOpen=false;
let bankKind='original';try{const saved=localStorage.getItem(KEY+'-bank-kind');if(['original','modified'].includes(saved))bankKind=saved;}catch{}
function bankClass(q){return q.candidateSource?'original':'modified';}
const bankNames={original:'أسئلة منقولة من بنك الأسئلة',modified:'أسئلة معدّلة'};
const formulaIcon='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 6h8v4H8zM8 14h1m6 0h1M8 18h1m6 0h1"/></svg>';
function bankBadge(q){if(q.sourceKind==="assessment")return '<span class="bank-kind">أسئلة التقييم</span>';return `<span class="bank-kind bank-kind-${bankClass(q)}">${bankNames[bankClass(q)]}</span>${q.optionRevision?'<span class="badge option-revised">خيارات منقّحة</span>':''}`;}
function bankChoices(value,action){return `<div class="bank-sections" role="group" aria-label="قسم الأسئلة">${['original','modified'].map(kind=>`<button class="${kind===value?'is-selected':''}" data-action="${action}" data-kind="${kind}" aria-pressed="${kind===value}"><strong>${bankNames[kind]}</strong><span>${questions.filter(q=>bankClass(q)===kind).length} سؤال</span></button>`).join('')}</div>`;}
let summaries=[];
const known=new Map();
let pastAssessments=[];
let historicalQuestions=[];const historicalIds=new Set();
const WORDING_BACKUP_KEY=KEY+'-before-bank-size-150';
let restorationNotice='';
const allQuestions=()=>[...questions,...historicalQuestions,...midtermMockQuestions];
const assessmentTitle=id=>formatAssessmentTitle(pastAssessments.find(x=>x.id===id)?.title);
function studyPool(){return questions.filter(q=>(view!=='library'||(filters.mapTopic?filters.mapTopic.ids.has(q.id):bankClass(q)===bankKind))&&(!filters.difficulty||questionLevel(q).id===filters.difficulty));}
let bankStatsReady=false,statsConnection='checking',statsConnecting=false;
function bankStatsNotice(mode='bank',compact=false){
 const localStudy=compact&&statsConnection==='local';
 const connection=bankStatsReady?'':statsConnection==='local'?'تجميع الإحصاءات متاح على الموقع المنشور.':statsConnection==='unavailable'?'تعذّر الاتصال بالإحصائيات. إجاباتك وتقدمك محفوظة على جهازك.':'جارٍ الاتصال بخدمة الإحصائيات…';
 const notice=localStudy?'تُجمع إحصاءات الإجابات دون أسماء على الموقع المنشور.':'تُجمع إحصاءات الإجابات تلقائيًا دون أسماء لتحسين الأسئلة.';
 const practice=mode==='practice'?' تُرسل إجابات الاختبار بعد إنهائه فقط.':'';
 const policy=compact?'':' التجميع جزء من الخدمة ولا يوجد خيار لتعطيله.';
 return `<aside class="panel bank-stats-note"><p class="muted">${notice}${practice}${policy}</p>
  ${connection&&!localStudy?`<p class="muted" role="status">${connection}</p>`:''}
  ${statsConnection==='unavailable'?'<button data-action="stats-reconnect">إعادة الاتصال</button>':''}</aside>`;
}
function refreshStatsNotice(){
 const slot=$('#bank-stats-slot');
 if(!slot)return;
 const mode=['quiz','setup','uploaded-quiz','uploaded-setup'].includes(view)?'practice':'bank';
 slot.innerHTML=bankStatsNotice(mode,['library','wrong','bookmarks'].includes(view));
}
async function initBankStats(){if(statsConnecting)return;if(location.protocol!=='https:'||!(location.hostname==='is351-vercel.vercel.app'||location.hostname.endsWith('-fares-32a5.vercel.app'))){statsConnection='local';refreshStatsNotice();return;}statsConnecting=true;statsConnection='checking';refreshStatsNotice();try{for(let attempt=0;attempt<3;attempt++){try{const response=await fetch('/api/answer-stats/status',{credentials:'omit',signal:AbortSignal.timeout(8000)});bankStatsReady=response.ok&&(await response.json()).enabled===true;if(bankStatsReady)break;}catch{}if(attempt<2)await new Promise(resolve=>setTimeout(resolve,2000));}statsConnection=bankStatsReady?'ready':'unavailable';}finally{statsConnecting=false;refreshStatsNotice();}}
function shareBankAnswer(q,option){if(!bankStatsReady)return;try{fetch('/api/answer-stats/event',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:crypto.randomUUID(),questionId:q.id,optionId:option}),keepalive:true}).catch(()=>{});}catch{}}

function sharePracticeAnswers(session){if(!bankStatsReady)return;const answers=session.ids.filter(id=>session.answers[id]).map(id=>({questionId:id,optionId:session.answers[id]}));if(!answers.length)return;try{fetch('/api/answer-stats/quiz',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:session.statsEventId||crypto.randomUUID(),answers}),keepalive:true}).catch(()=>{});}catch{}}
let studyIds=null,studyIndex=0;const studyState=new Map();
// Position schedules are balanced in shuffled blocks; option IDs remain unchanged.
function optionOrders(items,previous={}){
 const groups=new Map(),orders={};
 for(const q of items){const n=q.options.length;let g=groups.get(n);if(!g){g={bag:[],last:[]};groups.set(n,g);}if(!g.bag.length)g.bag=shuffle(Array.from({length:n},(_,i)=>i));
  const old=previous[q.id]?.indexOf(q.correctAnswer),noRun=g.bag.filter(i=>g.last.length<2||g.last[0]!==i||g.last[1]!==i),fresh=noRun.filter(i=>i!==old),slot=shuffle(fresh.length?fresh:noRun)[0];
  g.bag.splice(g.bag.indexOf(slot),1);g.last=[g.last.at(-1),slot];const ids=shuffle(q.options.filter(o=>o.id!==q.correctAnswer).map(o=>o.id));ids.splice(slot,0,q.correctAnswer);orders[q.id]=ids;
 }return orders;
}
let lastQuizIds=[];
function randomOrder(items,previous=[]){const mixed=shuffle(items);if(mixed.length>1&&mixed.every((q,i)=>(q.id??q)===(previous[i]?.id??previous[i])))mixed.push(mixed.shift());return mixed;}
function difficultyBadge(q){const level=questionLevel(q);return `<span class="difficulty difficulty-${level.id}" aria-label="مستوى السؤال: ${level.label}">${level.label}</span>`;}
function difficultyOptions(value){return `<option value="">كل المستويات</option>`+Object.values(LEVELS).map(level=>`<option value="${level.id}" ${value===level.id?'selected':''}>${level.label}</option>`).join('');}
const studyOrders=new Map();
function resetStudy(){studyIds=null;studyIndex=0;}
function notify(text){$('#notice').textContent=text;clearTimeout(noticeHandle);noticeHandle=setTimeout(()=>$('#notice').textContent='',5000);}
function save(){try{localStorage.setItem(KEY,JSON.stringify(p));}catch{notify('تعذر حفظ التقدم. صدّر نسخة احتياطية من الإعدادات.');}}
function applyTheme(){document.documentElement.dataset.theme=p.theme;}
function count(c){return questions.filter(q=>q.chapter===c).length;}
function chapterOptions(value,all='كل الفصول'){return `<option value="">${all}</option>`+[1,2,3,4].map(c=>`<option value="${c}" ${String(value)===String(c)?'selected':''}>CH0${c}, ${esc(titles[c-1])}</option>`).join('');}
function typeOptions(value){return `<option value="">كل الأنواع</option><option value="mcq" ${value==='mcq'?'selected':''}>اختيار متعدد</option><option value="true_false" ${value==='true_false'?'selected':''}>صح أو خطأ</option>`;}
function modeOptions(value){return [['all','كل الأسئلة'],['wrong','الأخطاء الحالية'],['bookmarks','المحفوظات']].map(([v,t])=>`<option value="${v}" ${value===v?'selected':''}>${t}</option>`).join('');}
function source(q){return q.sources.map(s=>`<a class="source" dir="ltr" href="${sourceLink(s)}" target="_blank" rel="noopener">CH0${q.chapter} (Slide ${s.page}) ↗</a>`).join('');}
function evidence(q,compact=false){const quoted=q.explanation.startsWith('The slide states:');const original=q.originalSource;const doc=original?pastAssessments.find(a=>a.id===q.assessmentId):null;const references=q.sources.map(s=>`<section class="evidence-section"><blockquote class="evidence en" lang="en">${esc(s.quoteOrVisualEvidence)}</blockquote><a class="source" dir="ltr" href="${sourceLink(s)}" target="_blank" rel="noopener">${esc(s.pdf.split('/')[1])} (PDF page ${s.page}) ↗</a></section>`).join('');
 const cited=compact&&references?`<details class="exam-correction-references" lang="en" dir="ltr"><summary>Slide references</summary>${references}</details>`:references;
 return `<div class="source-evidence">${quoted&&!compact?'':`<p class="en" lang="en">${esc(q.explanation)}</p>`}${cited}${doc?`<p class="original-question"><a href="${esc(doc.preview||doc.file)}${original.page?'#page='+original.page:''}" target="_blank" rel="noopener">السؤال الأصلي ↗</a>، <bdi>${esc(q.originalLabel)}</bdi>${q.adaptation&&q.adaptation!=='none'?`<span class="badge">${q.revisionTemplate?'نسخة تدريبية معدّلة':'صياغة تفاعلية لجزء من سؤال أصلي'}</span>`:''}</p>`:''}</div>`;}
function markButton(q){const marked=p.bookmarks.includes(q.id);return `<button data-action="bookmark" data-id="${q.id}" aria-pressed="${marked}" aria-label="${marked?'إزالة من المحفوظات':'حفظ السؤال'}">${marked?'★ محفوظ':'☆ حفظ'}</button>`;}
function questionContext(q){return q.questionContext?`<aside class="question-context en" lang="en">${esc(q.questionContext).replaceAll('\n','<br>')}</aside>`:'';}
function questionFigure(q){const f=q.questionFigure;if(!f||!/^assets\/[\w.-]+\.png$/.test(f.src))return '';return `<figure class="question-figure"><img src="${esc(f.src)}" alt="${esc(f.alt)}" style="display:block;max-width:100%;height:auto;background:white;margin:1rem auto" width="680"></figure>`;}
function shell(){
 if(!midtermActive)return;
 const pageChanged=$('#content')?.dataset.studyPage!==view;
 mobileMenuOpen=false;
 const nav=[['home','◫','لوحة المذاكرة'],['roadmap','◎','خطة المذاكرة'],['summaries','≡','ملخص الفصول'],['formulas',formulaIcon,'القوانين'],['flashcards','▱','فلاش كارد'],['setup','◷','اختبار تدريبي'],['library','▤','بنك الأسئلة'],['past','▣','ميدات وكويزات سابقة'],['wrong','↺','الأخطاء'],['bookmarks','☆','المحفوظات'],['settings','⚙','الإعدادات']];
 $('#app').innerHTML=`<div class="layout"><aside class="sidebar"><div class="sidebar-head"><div class="brand"><img src="icon.svg" alt=""><strong><bdi>IS351</bdi><small>مساحة المذاكرة</small></strong></div><button class="mobile-menu-toggle" data-action="mobile-menu" aria-expanded="false" aria-controls="app-navigation"><span aria-hidden="true">☰</span> القائمة</button></div><nav id="app-navigation" aria-label="التنقل الرئيسي">${nav.map(([id,icon,label])=>`<button class="nav ${(view===id||(id==='past'&&(view.startsWith('past-')||view.startsWith('uploaded-'))))?'active':''}" data-action="nav" data-view="${id}" ${(view===id||(id==='past'&&(view.startsWith('past-')||view.startsWith('uploaded-'))))?'aria-current="page"':''}><span aria-hidden="true">${icon}</span><span>${label}</span></button>`).join('')}<a class="nav" href="challenge.html?exam=midterm"><span aria-hidden="true">◈</span><span>تحدي الأصدقاء</span></a></nav><div class="side-note"><strong>الميد (<bdi dir="ltr">IS351</bdi>)</strong><bdi>CH01 — CH04</bdi></div></aside><main id="main" tabindex="-1"><header class="topbar"><div><div class="eyebrow inline-en">IS351 / MIDTERM STUDY</div><small>${view==='home'?'الفصول <bdi dir="ltr">CH01–CH04</bdi>':'مراجعة الميد'}</small></div><div class="top-actions"><a href="#exams">تغيير الاختبار</a><span class="pill">● محفوظ على هذا الجهاز</span><button data-action="theme" aria-label="${p.theme==='light'?'تفعيل المظهر الداكن':'تفعيل المظهر الفاتح'}">${p.theme==='light'?'◐':'☀'}</button></div></header><div id="content"></div><footer><span>راجعه <bdi lang="en" dir="ltr">Fares Albukairi</bdi></span></footer></main></div>`;
 $('#content').innerHTML=view==='home'?home():view==='roadmap'?roadmapPage():view==='summaries'?summariesPage():view==='formulas'?formulasPage():view==='flashcards'?flashcardsPage():view==='setup'?setupPage():view==='quiz'?quizPage():view==='result'?resultPage():view==='settings'?settingsPage():view==='past'?pastAssessmentsPage():view==='uploaded-setup'?uploadedSetupPage():view==='uploaded-quiz'?uploadedQuizPage():view==='uploaded-result'?uploadedResultPage():libraryPage();
 const content=$('#content');
 content.dataset.studyPage=view;
 if(view==='roadmap')mountMidtermCourseMap();
 updateStudyPageMotion(content,pageChanged);
}
function intro(title,sub='',tag=''){return `<div class="intro"><div><h1>${title}</h1>${sub?`<p class="muted">${sub}</p>`:''}</div></div>`;}
function summariesPage(){return `${intro('ملخص الفصول','ملفات PDF للحفظ والطباعة.')}<section class="panel summary-pdf-main"><div><span class="badge inline-en">PDF (31 pages)</span><h2>ملخص الفصول الأربعة</h2><p class="muted">الملخصات تساعدك في المراجعة، وسلايدات الدكتور هي المرجع الأساسي للمذاكرة</p></div><div class="row"><a class="primary pdf-open" href="summaries/IS351-Chapters-1-4-Summary.pdf" target="_blank" rel="noopener">افتح الملخص ↗</a><a class="pdf-download" href="summaries/IS351-Chapters-1-4-Summary.pdf" download>تنزيل PDF ↓</a></div></section><div class="section-title"><h2>كل شابتر لحاله</h2></div><section class="chapters summary-pdf-chapters">${summaries.map(c=>`<article class="chapter"><span class="chapter-no inline-en">CH0${c.chapter} / PDF</span><h3 class="en" lang="en" dir="ltr">${esc(c.title)}</h3><p class="muted">${c.pdfPages} صفحات، ملخص موسّع</p><div class="card-actions"><a class="pdf-open" href="summaries/IS351-CH0${c.chapter}-Summary.pdf" target="_blank" rel="noopener">فتح الملخص ↗</a><a class="pdf-download" href="summaries/IS351-CH0${c.chapter}-Summary.pdf" download>تنزيل ↓</a></div><button data-action="roadmap-bank-quiz" data-chapter="${c.chapter}">اختبار الفصل ←</button></article>`).join('')}</section>`;}
function adaptationNotice(q){if(!q.adaptation||q.adaptation==='none')return '';return q.revisionTemplate?`<div class="adapted-note"><strong>نسخة تدريبية معدّلة</strong><details class="revision-note"><summary>ما الذي تغيّر عن الأصل؟</summary><p>${esc(q.adaptationNote)}</p><p class="en" lang="en">${esc(q.originalSource.text)}</p></details></div>`:'<p class="adapted-note">صياغة تفاعلية لجزء من السؤال الأصلي</p>';}
let studyKit={formulas:[],flashcards:[]},kitError=false,cardMarks={},cardChapter='',cardMode='all',cardIds=null,cardIndex=0,cardFlipped=false;
let formulaChapter='',formulaSearch='';const lawInputs={};
const CARD_KEY=KEY+'-flashcards-v1';
async function loadStudyKit(){try{const embed=document.getElementById('is351-study-kit');studyKit=validateStudyKit(embed?JSON.parse(embed.textContent):await(await fetch('content/study_kit.json')).json());try{cardMarks=validCardMarks(JSON.parse(localStorage.getItem(CARD_KEY)),studyKit.flashcards);}catch{cardMarks={};}}catch{kitError=true;}}
function kitEvidence(item){return `<details class="kit-evidence"><summary>الدليل من السلايدات</summary>${[item.source,...(item.additionalSources||[])].map(s=>`<section><a class="source" dir="ltr" href="${sourceLink(s)}" target="_blank" rel="noopener">${esc(s.pdf.split('/').pop())} (PDF page ${s.page}) ↗</a><blockquote class="en" lang="en">${esc(s.quote)}</blockquote></section>`).join('')}</details>`;}
function kitUnavailable(){return '<section class="panel"><h2>تعذر تحميل أدوات المذاكرة</h2><p>حدّث الصفحة وتأكد من وجود ملف content/study_kit.json.</p></section>';}
function formulasPage(){
 if(kitError)return kitUnavailable();const list=studyKit.formulas.filter(f=>(!formulaChapter||f.chapter===Number(formulaChapter))&&`${f.title} ${f.formula} ${f.condition}`.toLowerCase().includes(formulaSearch.toLowerCase()));
 return `${intro('القوانين','القانون، متى تستخدمه، وحاسبة للتطبيق.')}<section class="panel kit-filters"><label for="law-chapter">الفصل<select id="law-chapter"><option value="">كل قوانين السلايدات</option>${[3,4].map(c=>`<option value="${c}" ${formulaChapter===String(c)?'selected':''}>CH0${c}, ${titles[c-1]}</option>`).join('')}</select></label><label for="law-search">ابحث عن قانون<input type="search" id="law-search" value="${esc(formulaSearch)}" placeholder="EAC, float, cost…" dir="ltr"></label><span class="pill">${list.length} قانون</span></section><div class="law-grid">${list.map(f=>`<article class="panel law-card" data-law="${f.id}"><div class="row"><span class="badge inline-en">CH0${f.chapter}</span><span class="muted inline-en">PDF p. ${f.source.page}</span></div><h2 class="${f.titleLanguage==='ar'?'':'en'}" lang="${f.titleLanguage||'en'}" dir="${f.titleLanguage==='ar'?'rtl':'ltr'}">${esc(f.title)}</h2><div class="law-expression en" dir="ltr">${esc(f.formula)}</div><p class="en" lang="en">${esc(f.condition)}</p>${f.note?`<p class="kit-derived en" lang="en">${esc(f.note)}</p>`:''}<details class="law-calculator"><summary>طبّق القانون</summary><form data-law-form="${f.id}" novalidate><div class="law-inputs">${f.inputs.map(i=>`<label dir="ltr">${esc(i.key)}<small>${esc(i.label)}</small><input aria-label="${esc(i.label)}" name="${esc(i.key)}" type="number" step="any" inputmode="decimal" value="${esc(lawInputs[f.id]?.[i.key]??'')}" required></label>`).join('')}</div><button class="primary" type="submit">احسب</button><output class="law-result" aria-live="polite"></output><p class="muted">النتيجة مقربة إلى ٤ منازل عشرية عند الحاجة.</p></form></details>${kitEvidence(f)}</article>`).join('')}</div>${!list.length?'<p class="panel empty">لا توجد قوانين تطابق البحث.</p>':''}`;
}
function resetCards(){cardIds=shuffle(flashcardPool(studyKit.flashcards,cardChapter,cardMode,cardMarks).map(c=>c.id));cardIndex=0;cardFlipped=false;}
function flashcardsPage(){
 if(kitError)return kitUnavailable();if(cardIds===null)resetCards();const availableCards=studyKit.flashcards.filter(c=>!cardChapter||c.chapter===Number(cardChapter)),mastered=availableCards.filter(c=>cardMarks[c.id]==='known').length,review=availableCards.filter(c=>cardMarks[c.id]==='review').length;
 const controls=`<aside class="study-workbench-tools"><details class="panel study-tools-panel" data-study-tools="flashcards" ${studyTools["flashcards"]??matchMedia("(min-width: 1025px)").matches?"open":""}><summary>إعدادات البطاقات</summary><div class="kit-filters"><label for="card-chapter">الفصل<select id="card-chapter">${chapterOptions(cardChapter)}</select></label><label for="card-mode">البطاقات<select id="card-mode">${[['all','كل البطاقات'],['new','لم أراجعها'],['review','أحتاج أراجعها'],['known','عرفتها']].map(([id,label])=>`<option value="${id}" ${cardMode===id?'selected':''}>${label}</option>`).join('')}</select></label><button data-action="card-shuffle">خلط وبدء جولة جديدة ↻</button></div></details><section class="card-progress panel"><div class="row"><strong><bdi dir="ltr">${mastered} / ${availableCards.length}</bdi> عرفتها</strong><span>${review} تحتاج مراجعة</span><span>${availableCards.length-mastered-review} جديدة</span></div><progress max="${availableCards.length||1}" value="${mastered}" aria-label="البطاقات التي عرفتها"></progress></section></aside>`;
 let body;if(!cardIds.length)body='<section class="panel empty"><h2>لا توجد بطاقات بهذه الخيارات</h2><p>اختر «كل البطاقات» أو غيّر الفصل.</p></section>';
 else if(cardIndex>=cardIds.length)body=`<section class="panel card-complete"><span class="badge">✓ انتهت الجولة</span><h2>راجعت ${cardIds.length} بطاقة</h2><p>تقدر ترجع لبطاقات المراجعة أو تبدأ جولة جديدة.</p><div class="row"><button class="primary" data-action="card-review-round">راجع اللي تحتاجها</button><button data-action="card-shuffle">جولة جديدة</button><button data-action="card-prev">آخر بطاقة</button></div></section>`;
 else{const c=studyKit.flashcards.find(c=>c.id===cardIds[cardIndex]);body=`<section class="flashcard-wrap"><div class="quiz-meta"><span class="badge inline-en">CH0${c.chapter}</span><span><bdi dir="ltr">${cardIndex+1} / ${cardIds.length}</bdi></span><span class="pill">${cardMarks[c.id]==='known'?'✓ عرفتها':cardMarks[c.id]==='review'?'↺ أراجعها':'بطاقة جديدة'}</span></div><button class="flashcard ${cardFlipped?'is-flipped':''}" data-action="card-flip" aria-label="${cardFlipped?'عرض السؤال':'قلب البطاقة لعرض الإجابة'}" aria-pressed="${cardFlipped}" data-card-id="${c.id}"><span class="card-face-label">${cardFlipped?'الإجابة':'السؤال'}</span>${cardFlipped?`<span class="card-prompt en" lang="en">${esc(c.front)}</span>`:''}<span class="card-copy en" lang="en">${esc(cardFlipped?c.back:c.front)}</span><span class="card-flip-hint">${cardFlipped?'الرجوع للسؤال':'اعرض الإجابة'}</span></button>${cardFlipped?`<div class="card-mastery row"><button class="primary" data-action="card-mark" data-mark="known">✓ عرفتها</button><button data-action="card-mark" data-mark="review">↺ أحتاج أراجعها</button></div>${kitEvidence(c)}`:''}<div class="row card-navigation"><button data-action="card-prev" ${cardIndex===0?'disabled':''}>→ السابقة</button><button data-action="card-next">${cardIndex===cardIds.length-1?'إنهاء الجولة':'التالية ←'}</button></div></section>`;}
 return `${intro('فلاش كارد')}<div class="flashcards-page study-workbench">${controls}<div class="study-workbench-body">${body}</div></div>`;
}
function kitClick(a,b){
 if(!a.startsWith('card-'))return false;
 if(a==='card-flip')cardFlipped=!cardFlipped;
 if(a==='card-shuffle')resetCards();
 if(a==='card-review-round'){cardMode='review';resetCards();}
 if(a==='card-next'){cardIndex=Math.min(cardIndex+1,cardIds.length);cardFlipped=false;}
 if(a==='card-prev'){cardIndex=Math.max(0,cardIndex-1);cardFlipped=false;}
 if(a==='card-mark'&&cardFlipped&&cardIds[cardIndex]&&['known','review'].includes(b.dataset.mark)){cardMarks[cardIds[cardIndex]]=b.dataset.mark;try{localStorage.setItem(CARD_KEY,JSON.stringify(cardMarks));}catch{notify('تعذر حفظ تقدم البطاقات على هذا الجهاز.');}cardIndex++;cardFlipped=false;}
 shell();
 const target=$('#content .flashcard, #content .card-complete h2');
 target?.focus({preventScroll:true});
 if(a==='card-flip'||a==='card-mark'||a==='card-next'||a==='card-prev')target?.scrollIntoView({block:'nearest'});
 return true;
}
const studyTools={};
document.addEventListener("toggle",({target})=>{
 if(midtermActive&&target.matches?.("details[data-study-tools]")&&target.isConnected)studyTools[target.dataset.studyTools]=target.open;
},true);
document.addEventListener('change',e=>{if(e.target.id==='card-chapter'){cardChapter=e.target.value;resetCards();shell();}if(e.target.id==='card-mode'){cardMode=e.target.value;resetCards();shell();}if(e.target.id==='law-chapter'){formulaChapter=e.target.value;shell();}});
document.addEventListener('input',e=>{if(e.target.id==='law-search'){const pos=e.target.selectionStart;formulaSearch=e.target.value;shell();$('#law-search').focus();$('#law-search').setSelectionRange(pos,pos);}const form=e.target.closest('[data-law-form]');if(form){lawInputs[form.dataset.lawForm]??={};lawInputs[form.dataset.lawForm][e.target.name]=e.target.value;}});
document.addEventListener('submit',e=>{const form=e.target.closest('[data-law-form]');if(!form)return;e.preventDefault();const law=studyKit.formulas.find(f=>f.id===form.dataset.lawForm),output=form.querySelector('output');try{const value=calculateLaw(law,Object.fromEntries(new FormData(form)));output.classList.remove('is-error');output.dir='ltr';output.textContent='= '+new Intl.NumberFormat('en-US',{maximumFractionDigits:4}).format(value);}catch(err){output.classList.add('is-error');output.dir='rtl';output.textContent=err.message;}});

function home(){
 const progress=stats(questions,p);
 const session=p.session;
 return `<div class="study-home">
  <header class="study-home-heading"><h1>الاختبار النصفي</h1></header>
  <div class="study-home-overview">
   <section class="study-home-start" aria-label="أدوات الميد">
    <div class="study-home-actions">
     ${session?'<button class="primary" data-action="resume">كمّل الاختبار</button>':focusedSessionPending(p.focusedSession)?'<button class="primary" data-action="focus-resume">كمّل التدريب المركّز</button>':'<button class="primary" data-action="quick-exam">اختبار سريع (10 أسئلة)</button>'}
     ${!session&&focusedSessionPending(p.focusedSession)?'<button class="study-text-button" data-action="quick-exam">اختبار سريع (10 أسئلة)</button>':''}
    </div>
    <div class="study-home-shortcuts" role="group" aria-label="اختصارات المذاكرة">
     <button class="study-text-button" data-action="setup" data-chapter="">إعداد اختبار</button>
     <button class="study-text-button" data-action="nav" data-view="summaries">الملخصات</button>
     <button class="study-text-button" data-action="nav" data-view="past">اختبارات سابقة</button>
    </div>
    ${session?`<p class="study-home-session">حُلّ <bdi dir="ltr">${Object.keys(session.answers).length} / ${session.ids.length}</bdi> في الاختبار المحفوظ${session.deadline?'، المؤقت مستمر':''}</p>`:''}
   </section>
   <section class="study-home-progress metrics" aria-labelledby="study-progress-title">
    <div class="study-progress-heading">
     <h2 id="study-progress-title">تقدّمك</h2>
     <span><bdi dir="ltr">${progress.seen} / ${questions.length}</bdi> سؤالًا محلولًا</span>
    </div>
    <progress value="${progress.seen}" max="${questions.length}" aria-label="الأسئلة المحلولة في الميد"></progress>
    ${progress.seen?`<div class="study-progress-detail"><span>الدقة <bdi dir="ltr">${progress.accuracy}%</bdi></span>${progress.wrong?`<button class="study-text-button" data-action="nav" data-view="wrong">راجع الأخطاء (<bdi>${progress.wrong}</bdi>)</button>`:''}</div>`:''}
   </section>
  </div>
  <section class="study-home-index" aria-labelledby="study-index-title">
   <header class="study-index-heading">
    <h2 id="study-index-title">الفصول</h2>
    <button class="study-text-button" data-action="nav" data-view="roadmap">خطة المذاكرة</button>
   </header>
   <ol class="study-index-list" role="list">${summaries.map(({chapter,title})=>{
    const bank=questions.filter(q=>q.chapter===chapter);
    const {seen}=stats(bank,p);
    return `<li class="study-index-row chapter">
     <bdi class="study-index-code">CH0${chapter}</bdi>
     <div class="study-index-topic">
      <h3 dir="ltr"><bdi lang="en">${esc(title)}</bdi></h3>
     </div>
     <p class="study-index-count">${seen?`<bdi dir="ltr">${seen} / ${bank.length}</bdi> سؤالًا محلولًا`:`<bdi>${bank.length}</bdi> سؤال`}</p>
     <div class="study-index-actions">
      <a href="summaries/IS351-CH0${chapter}-Summary.pdf" target="_blank" rel="noopener">ملخص</a>
      <a href="slides/CH0${chapter}.pdf" target="_blank" rel="noopener">السلايدات</a>
      <button data-action="setup" data-chapter="${chapter}" ${bank.length?'':'disabled'}>اختبار الفصل</button>
     </div>
    </li>`;
   }).join('')}</ol>
  </section>
 </div>`;
}
function roadmapPage(){return '<section id="course-roadmap"></section>';}
const midtermCourseMap=createCourseRoadmap('midterm');
function mountMidtermCourseMap(){
 const plan=studyRoadmap(questions,[],p), mistakes=stats(questions,p).wrong;
 const papers=[...pastAssessments].sort(compareAssessmentPriority);
 midtermCourseMap.mount(document.getElementById('course-roadmap'),{
  questions,progress:p.roadmapProgress,attempted:id=>Boolean(p.answers[id]),save,
  next:focusedSessionPending(p.focusedSession)?{resume:{title:p.focusedSession.title,button:'<button class="primary" data-action="focus-resume">كمّل التدريب المركّز</button>'}}:{group:p.nextStudyTopic},
  resources:chapter=>({pdf:'slides/CH0'+chapter+'.pdf',summary:'summaries/IS351-CH0'+chapter+'-Summary.pdf'}),
  practice(chapter,topic){
   resetStudy();
   pageIndex=0;
   filters={chapter:String(chapter),type:'',topic:'',mode:'all',search:'',mapTopic:{title:topic.title,ids:new Set(topic.questions.map(q=>q.id))}};
   view='library';shell();focusContent();
  },
  chapterTools:chapter=>`<button data-action="roadmap-bank" data-chapter="${chapter}">مراجعة الفصل</button>
   <button data-action="roadmap-bank-quiz" data-chapter="${chapter}">اختبار الفصل</button>
   <label class="reading-check"><input type="checkbox" data-reading-chapter="${chapter}" ${p.readChapters.includes(chapter)?'checked':''}> قرأت المحاضرة</label>`,
  footer:`<section class="course-map-review" aria-labelledby="map-midterm-review"><h2 id="map-midterm-review">المراجعة النهائية</h2>
   <p>${plan.final.practicePassed?'اجتزت الاختبار التدريبي الشامل':'اجتز الاختبار الشامل بـ 80% أو أكثر في 20 سؤالًا على الأقل'}</p>
   <div class="row">${p.session?'<button data-action="resume">كمّل الاختبار</button>':''}
    <button data-action="roadmap-final-bank">ابدأ الاختبار الشامل</button>
    <button data-action="nav" data-view="wrong">راجع الأخطاء (${mistakes})</button>
    <button data-action="nav" data-view="bookmarks">المحفوظات</button>
    <button data-action="nav" data-view="past">الميدات والكويزات السابقة</button>
   </div>
   <details><summary>ملفات الاختبارات السابقة</summary><ul>${papers.map(paper=>`<li><a href="${esc(paper.pdf)}" target="_blank" rel="noopener">${esc(formatAssessmentTitle(paper.title))}</a></li>`).join('')}</ul></details>
  </section>`
 });
}
function available(){return eligible(setupBasePool(),setup,p);}
function setupBasePool(){return midtermMockQuestions.filter(q=>!setup.difficulty||questionLevel(q).id===setup.difficulty);}
function setupPage(){
 const pool=setupBasePool(),n=available().length;const sizes=[...new Set([...([5,10,20].filter(x=>x<=n)),...(n?[n]:[])])];if(!sizes.includes(Number(setup.count)))setup.count=sizes.includes(10)?10:sizes[0]||0;
 const context='أسئلة التقييم';
 const baseForChapter=eligible(pool,{...setup,chapter:''},p);
 return `${intro('إعداد الاختبار')}<p class="bank-section-note">أسئلة خاصة بالاختبار التجريبي.</p><div class="quiz-setup"><div class="setup-controls"><section class="panel setup-panel"><div class="setup-section-heading"><span>١</span><h2>اختر الفصل</h2></div><fieldset class="chapter-choice-grid"><legend class="sr-only">الفصل</legend>${['',1,2,3,4].map(c=>{const size=c?baseForChapter.filter(q=>q.chapter===c).length:baseForChapter.length,active=String(setup.chapter)===String(c);return `<button type="button" class="chapter-choice ${c?'':'all-chapters'} ${active?'is-selected':''}" data-action="setup-chapter" data-value="${c}" aria-pressed="${active}" ${size?'':'disabled'}><div><span class="choice-code inline-en">${c?'CH0'+c:'CH01 — CH04'}</span><strong dir="${c?'ltr':'rtl'}" class="${c?'en':''}">${c?titles[c-1]:'كل الفصول'}</strong></div><span class="choice-amount">${size} سؤال${active?' ✓':''}</span></button>`;}).join('')}</fieldset></section>
 <section class="panel setup-panel"><div class="setup-section-heading"><span>٢</span><h2>نوع الأسئلة</h2></div><div class="segmented-options" role="group" aria-label="نوع الأسئلة">${[['','الكل'],['mcq','اختيار متعدد'],['true_false','صح / خطأ']].map(([value,label])=>`<button class="choice-chip ${setup.type===value?'is-selected':''}" data-action="setup-type" data-value="${value}" aria-pressed="${setup.type===value}">${label}</button>`).join('')}</div><label class="setup-subheading" for="setup-difficulty">مستوى الأسئلة</label><select id="setup-difficulty">${difficultyOptions(setup.difficulty)}</select><div class="setup-subheading">مجموعة الأسئلة</div><div class="segmented-options" role="group" aria-label="مجموعة الأسئلة">${[['all','كل الأسئلة'],['wrong','أخطائي'],['bookmarks','المحفوظات']].map(([value,label])=>`<button class="choice-chip ${setup.mode===value?'is-selected':''}" data-action="setup-mode" data-value="${value}" aria-pressed="${setup.mode===value}">${label}</button>`).join('')}</div></section>
 <section class="panel setup-panel"><div class="setup-section-heading"><span>٣</span><h2>عدد الأسئلة</h2></div><div class="count-options" role="group" aria-label="عدد الأسئلة">${sizes.map(size=>`<button class="count-choice ${Number(setup.count)===size?'is-selected':''}" data-action="setup-count" data-count="${size}" aria-pressed="${Number(setup.count)===size}"><strong>${size}</strong><span>${size===n?'كل المتاح':'أسئلة'}</span></button>`).join('')}</div>${!n?'<p class="empty setup-empty">لا توجد أسئلة بهذه الخيارات. غيّر الفصل أو مجموعة الأسئلة.</p>':''}</section></div>
 <aside class="panel setup-summary" aria-label="ملخص الاختبار"><div id="bank-stats-slot">${bankStatsNotice('practice')}</div><span class="setup-summary-label">ملخص الاختبار</span><h2 class="setup-context">${esc(context)}</h2><dl><div><dt>الفصل</dt><dd>${setup.chapter?titles[Number(setup.chapter)-1]:'كل الفصول'}</dd></div><div><dt>عدد الأسئلة</dt><dd id="setup-selected-count">${setup.count}</dd></div><div><dt>المتاح</dt><dd>${n} سؤال</dd></div></dl><div class="timer-choice"><label class="check"><input id="setup-timed" type="checkbox" ${setup.timed?'checked':''}>اختبار بوقت</label><label class="timer-minutes ${setup.timed?'':'timer-off'}">المدة بالدقائق<input id="setup-minutes" type="number" min="1" max="180" value="${setup.minutes}" ${setup.timed?'':'disabled'}></label>${setup.timed?'':'<p class="muted">بدون مؤقت</p>'}</div><button class="primary setup-start" data-action="start" ${n?'':'disabled'}>ابدأ الاختبار ←</button><p class="setup-save-note">إجاباتك وتقدمك تنحفظ تلقائيًا.</p></aside></div>`;
}
function start(quick=false){
 if(quick&&p.session){view='quiz';examNavigationOpen=false;shell();focusContent();return;}
 const pool=quick?midtermMockQuestions:available();
 const n=quick?Math.min(10,pool.length):Number(setup.count),timed=!quick&&setup.timed;
 const minutes=timed?Number($('#setup-minutes').value):0;
 if(!n||n>pool.length)return notify('اختر عددًا متاحًا من الأسئلة.');
 if(timed&&(!Number.isInteger(minutes)||minutes<1||minutes>180))return notify('أدخل مدة بين ١ و١٨٠ دقيقة.');
 if(p.session&&!confirm('بدء محاولة جديدة سيستبدل الاختبار الجاري. هل تريد المتابعة؟'))return;
 const picked=randomOrder(selectQuestions(pool,n),p.session?.ids||lastQuizIds);lastQuizIds=picked.map(q=>q.id);p.session={statsEventId:crypto.randomUUID(),gradingMode:'on_finish',sourcePool:quick?'bank':setup.pool||'bank',assessmentId:quick?null:setup.assessmentId||null,ids:picked.map(q=>q.id),order:optionOrders(picked),answers:{},marked:[],index:0,chapter:quick?0:Number(setup.chapter)||0,deadline:timed?Date.now()+minutes*60000:null};selected=null;examNavigationOpen=false;save();view='quiz';shell();focusContent();}
function midtermReviewSeeds(){
 return repeatedExamSeeds(questions,id=>{
  const entry=p.answers[id];
  return entry&&{wrong:!entry.lastCorrect,misses:entry.attempts-entry.correct};
 });
}
function startMidtermReview(seeds,topic='',exclude=[]){
 const drill=buildExamDrill(questions,seeds,topic,exclude);
 if(!drill.ids.length){notify('ما فيه أسئلة متاحة لهذه الجلسة.');return;}
 for(const id of drill.ids)studyOrders.delete(id);
 p.focusedSession={ids:drill.ids,title:drill.title,lang:topic?'en':'ar',index:0,answers:{}};
 return resumeMidtermReview();
}
function resumeMidtermReview(){
 const session=restoreFocusedSession(p.focusedSession,questions);
 if(!session)return;
 p.focusedSession=session;
 for(const id of session.ids){
  studyState.delete(id);
  if(session.answers[id])studyState.set(id,{answer:session.answers[id],revealed:true});
 }
 filters={chapter:'',type:'',topic:'',mode:'all',search:'',mapTopic:{title:session.title,ordered:true,lang:session.lang,ids:new Set(session.ids)}};
 studyIds=[...session.ids];studyIndex=session.index;
 view='library';save();shell();focusContent();
}
function saveMidtermReviewIndex(){
 if(filters.mapTopic?.ordered&&p.focusedSession){
  const next=p.focusedSession.ids.indexOf(studyIds?.[studyIndex]);
  if(next>=0){p.focusedSession.index=next;save();}
 }
}

function quizPage(){const s=p.session;if(!s)return '<p>لا يوجد اختبار جارٍ.</p>';const q=known.get(s.ids[s.index]),answer=s.answers[q.id];const opts=s.order[q.id].map(id=>q.options.find(o=>o.id===id));
 return `<div class="quiz-wrap"><div id="bank-stats-slot">${bankStatsNotice('practice')}</div>${renderExamNavigator(s,'data-action',{timerId:'timer',expanded:examNavigationOpen})}<section class="panel question"><div class="quiz-meta"><span class="pill inline-en">CH0${q.chapter}, ${q.type==='mcq'?'MCQ':'True / False'}</span><span class="muted inline-en" lang="en">${esc(q.topic)}${q.originalLabel?', '+esc(q.originalLabel):''}</span>${bankBadge(q)}${difficultyBadge(q)}${markButton(q)}</div>${adaptationNotice(q)}${questionContext(q)}<h2 class="en" lang="en" tabindex="-1">${esc(q.stem)}</h2>${questionFigure(q)}<div class="options en" lang="en" role="group" aria-label="Answer choices">${opts.map((o,i)=>`<button class="option ${answer===o.id?'selected':''}" data-action="choose" data-option="${o.id}" aria-pressed="${answer===o.id}"><span class="letter" aria-hidden="true">${String.fromCharCode(65+i)}</span><span>${esc(o.text)}</span></button>`).join('')}</div>${answer?'<p class="muted quiz-answer-saved" role="status">تم حفظ إجابتك.</p>':''}<div class="quiz-footer"><div class="row">${s.index>0?'<button data-action="prev-question">→ السابق</button>':''}${answer||s.index<s.ids.length-1?`<button class="primary" data-action="next">${s.index===s.ids.length-1?'عرض النتيجة':'السؤال التالي ←'}</button>`:''}</div><button data-action="finish" class="muted">إنهاء الاختبار</button></div></section></div>`;
}
function finish(timedOut=false){const s=p.session;if(!s)return;sharePracticeAnswers(s);if(s.gradingMode==='on_finish'){const recorded=new Set(s.previouslyGradedIds||[]);for(const id of s.ids){if(s.answers[id]&&!recorded.has(id))recordAnswer(p,known.get(id),s.answers[id]);}}const score=s.ids.filter(id=>s.answers[id]===known.get(id).correctAnswer).length;result={...s,score,timedOut};p.nextStudyTopic=examWeakGroups(examDebrief(result,id=>known.get(id)).missed)[0]?.id||null;p.history.unshift({date:Date.now(),chapter:s.chapter,score,total:s.ids.length,...(s.sourcePool?{sourcePool:s.sourcePool}:{}),...(s.assessmentId?{assessmentId:s.assessmentId}:{})});p.history=p.history.slice(0,1000);p.session=null;save();view='result';shell();focusContent();}
function resultPage(){
 if(!result)return '<p>لا توجد نتيجة حالية.</p>';
 const getQuestion=id=>known.get(id);
 const correction=renderExamCorrection(result,getQuestion,"data-action",{
  context:questionContext,figure:questionFigure,feedback:q=>evidence(q,true)
 });
 const actions=`<div class="row"><button data-action="reattempt">إعادة المحاولة بترتيب جديد ↺</button><button data-action="nav" data-view="home">لوحة المذاكرة</button></div>`;
 return `${intro("النتيجة",result.assessmentId?esc(assessmentTitle(result.assessmentId)):"")}
  <section class="panel"><div class="score"><span class="badge">${result.timedOut?"انتهى الوقت":"اكتملت المحاولة"}</span>
  <strong class="inline-en">${result.score} / ${result.ids.length}</strong><p>${Math.round(result.score/result.ids.length*100)}%</p></div>
  ${renderExamDebrief(examDebrief(result,getQuestion),"data-action",chapter=>titles[chapter-1],correction,actions)}</section>`;
}
function setupTimer(){clearInterval(timerHandle);if(view!=='quiz'||!p.session?.deadline)return;const update=()=>{if(!p.session)return;const sec=Math.max(0,Math.ceil((p.session.deadline-Date.now())/1000));if($('#timer'))$('#timer').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;if(!sec)finish(true);};update();if(view==='quiz')timerHandle=setInterval(update,500);}
function studyList(){
 if(studyIds===null){const mode=view==='wrong'?'wrong':view==='bookmarks'?'bookmarks':filters.mode;const pool=eligible(studyPool(),{...filters,mode},p);studyIds=(orderExamDrill(pool,filters.mapTopic)??randomOrder(pool)).map(q=>q.id);}
 return studyIds.map(id=>known.get(id));
}
function libraryPage(){
 const list=studyList();if(list.some(q=>!studyOrders.has(q.id))){for(const [id,order] of Object.entries(optionOrders(list.filter(q=>!studyOrders.has(q.id)))))studyOrders.set(id,order);}studyIndex=Math.max(0,Math.min(studyIndex,list.length-1));
 const topics=[...new Set(studyPool().filter(q=>!filters.chapter||q.chapter===Number(filters.chapter)).map(q=>q.topic))];
 const title=view==='wrong'?'الأخطاء':view==='bookmarks'?'المحفوظات':'بنك الأسئلة';
 const q=list[studyIndex];const state=q?studyState.get(q.id)||{}:{};
 const shown=!!state.revealed;const answer=state.answer;
 const guided=filters.mapTopic?.ordered;
 const tools=guided?"":`<aside class="study-workbench-tools"><details class="panel study-tools-panel" data-study-tools="practice" ${studyTools["practice"]??matchMedia("(min-width: 1025px)").matches?"open":""}>
  <summary>تصفية الأسئلة <bdi class="study-tools-count">${list.length}</bdi></summary><div class="study-tools-content">
  ${!filters.mapTopic&&['library','wrong'].includes(view)&&midtermReviewSeeds().length?'<div class="exam-guided-entry"><button class="primary" data-action="guided-review">تدرّب على نقاط ضعفك</button></div>':''}${guided?'':filters.mapTopic?`<div class="course-map-filter"><bdi lang="${filters.mapTopic.lang||'en'}" dir="auto">${esc(filters.mapTopic.title)}</bdi><button data-action="clear-filters">إلغاء تحديد الموضوع</button></div>`:view==='library'?bankChoices(bankKind,'bank-kind')+`<p class="bank-section-note">${bankKind==='original'?'نصوص الأسئلة من البنوك الأصلية المرفقة. نُقّحت بعض الخيارات لتقتصر على مفاهيم الفصول 1–4.':'أسئلة تدريبية بصياغة معدّلة، وليست نسخًا حرفية من البنوك الأصلية.'}</p>`:''}
  <section class="study-filters"><div class="filter-grid"><label>الفصل<select id="filter-chapter">${chapterOptions(filters.chapter)}</select></label><label>النوع<select id="filter-type">${typeOptions(filters.type)}</select></label><label>المستوى<select id="filter-difficulty">${difficultyOptions(filters.difficulty)}</select></label><label>الموضوع<select id="filter-topic"><option value="">الكل</option>${topics.map(t=>`<option ${t===filters.topic?'selected':''} value="${esc(t)}">${esc(t)}</option>`).join('')}</select></label><label>بحث<input id="filter-search" type="search" placeholder="Search…" dir="ltr" value="${esc(filters.search)}"></label></div><div class="study-toolbar"><span class="muted">${list.length} سؤال</span><div class="row">${view==='library'?`<select id="filter-mode" aria-label="المجموعة">${modeOptions(filters.mode)}</select>`:''}<button data-action="clear-filters">مسح التصفية</button>${filters.mapTopic?.ordered?'':`<button data-action="study-shuffle" ${q?'':'disabled'}>⇄ خلط</button>`}${filters.mapTopic?'':`<button class="primary" data-action="practice-filter" ${q?'':'disabled'}>اختبار</button>`}</div></div></section>
  </div></details></aside>`;
 return `${intro(guided?'التدريب المركّز':title)}${guided?renderDrillProgress(list,id=>{const state=studyState.get(id);return state?.peeked?null:state?.answer;},filters.mapTopic,'data-action','clear-filters'):''}<div id="bank-stats-slot" class="study-bank-stats">${bankStatsNotice('bank',true)}</div><div class="study-workbench study-practice">${tools}<div class="study-workbench-body">
 ${q?`<section class="panel question study-card review-item" data-question-id="${q.id}"><div class="quiz-meta"><span class="badge inline-en">CH0${q.chapter}, ${q.type==='mcq'?'MCQ':'True / False'}${q.originalLabel?', '+esc(q.originalLabel):''}</span><span class="muted study-counter">${studyIndex+1} / ${list.length}</span>${bankBadge(q)}${difficultyBadge(q)}${markButton(q)}</div><progress max="${list.length}" value="${studyIndex+1}" aria-label="السؤال الحالي"></progress>${adaptationNotice(q)}${questionContext(q)}<h2 class="en" lang="en" tabindex="-1">${esc(q.stem)}</h2>${questionFigure(q)}<div class="options en" lang="en" role="group" aria-label="Answer choices">${studyOrders.get(q.id).map(id=>q.options.find(o=>o.id===id)).map((o,i)=>`<button class="option ${answer===o.id?'selected':''} ${shown&&o.id===q.correctAnswer?'correct':''} ${answer===o.id&&o.id!==q.correctAnswer?'incorrect':''}" data-action="study-answer" data-id="${q.id}" data-option="${o.id}" aria-pressed="${answer===o.id}" ${shown||answer?'disabled':''}><span class="letter" aria-hidden="true">${String.fromCharCode(65+i)}</span><span>${esc(o.text)}${shown&&o.id===q.correctAnswer?' <strong>✓</strong>':''}${answer===o.id&&answer!==q.correctAnswer?' <strong>✕</strong>':''}</span></button>`).join('')}</div>
 ${!shown&&!answer?renderStudyHint(practiceHints[q.id]):""}<div class="study-answer-actions"><button data-action="study-reveal" data-id="${q.id}" aria-expanded="${shown}" aria-controls="study-evidence">${shown?'إخفاء الشرح':'عرض الإجابة والدليل'}</button>${shown?`<button data-action="study-retry" data-id="${q.id}">إعادة السؤال ↺</button>`:''}</div>
 <div id="study-evidence" class="feedback ${answer&&answer!==q.correctAnswer?'bad':''}" ${shown?'':'hidden'} role="status" tabindex="-1">${shown?`<strong>${answer?(answer===q.correctAnswer?'✓ إجابة صحيحة':'✕ إجابة غير صحيحة'):'الإجابة الصحيحة'}</strong><p class="en answer-key" lang="en">${esc(q.options.find(o=>o.id===q.correctAnswer).text)}</p>${evidence(q)}`:''}</div>
 <div class="quiz-footer study-navigation study-practice-nav"><button data-action="study-prev" ${studyIndex===0?'disabled':''}>→ السابق</button><label class="study-jump">السؤال<select id="study-jump" aria-label="انتقل إلى السؤال">${list.map((x,i)=>`<option value="${i}" ${i===studyIndex?'selected':''}>${i+1}</option>`).join('')}</select></label><button class="primary" data-action="study-next" ${studyIndex===list.length-1?'disabled':''}>التالي ←</button></div></section>`:`<section class="panel empty"><strong>لا توجد أسئلة</strong><p>${view==='wrong'?'لا توجد أخطاء في هذه المجموعة.':view==='bookmarks'?'احفظ الأسئلة بعلامة النجمة.':'غيّر التصفية أو عبارة البحث.'}</p></section>`}</div></div>`;
}
const UPLOADED_PROGRESS_KEY=KEY+'-uploaded-quizzes-v1';
let uploadedData={documents:[],forms:[],questions:[]},uploadedProgress=emptyUploadedProgress(),uploadedError=false,uploadedDocumentId='',uploadedSelected=null,uploadedResult=null;
async function loadUploadedQuizzes(){try{const embedded=document.getElementById('is351-uploaded-quizzes');uploadedData=midtermUploadedCatalogue(validateUploadedQuizzes(embedded?JSON.parse(embedded.textContent):await(await fetch('content/uploaded_quizzes.json')).json()));try{const raw=localStorage.getItem(UPLOADED_PROGRESS_KEY);uploadedProgress=restoreUploadedProgress(raw?JSON.parse(raw):null,uploadedData);if(raw&&JSON.stringify(JSON.parse(raw))!==JSON.stringify(uploadedProgress)){try{if(!localStorage.getItem(UPLOADED_PROGRESS_KEY+'-before-midterm-scope'))localStorage.setItem(UPLOADED_PROGRESS_KEY+'-before-midterm-scope',raw);saveUploaded();}catch{}}}catch{uploadedProgress=emptyUploadedProgress();}}catch{uploadedError=true;}}
function saveUploaded(){try{localStorage.setItem(UPLOADED_PROGRESS_KEY,JSON.stringify(uploadedProgress));}catch{notify('تعذر حفظ محاولة النموذج على هذا الجهاز.');}}
function uploadedEvidence(q){return `<div class="source-evidence"><span class="badge">${q.answerBasis==='slides'?'الإجابة مدعومة بالسلايدات':'الإجابة حسب الحل المحدد في PDF'}</span><p class="en" lang="en">${esc(q.explanation)}</p>${q.sources.map(s=>`<section class="evidence-section"><blockquote class="evidence en" lang="en">${esc(s.quoteOrVisualEvidence)}</blockquote><a class="source" dir="ltr" href="${sourceLink(s)}" target="_blank" rel="noopener">${esc(s.pdf.split('/').pop())} (PDF page ${s.page}) ↗</a></section>`).join('')}${(q.scopeSources||[]).length?`<p class="muted">الفكرة ضمن منهج الميد؛ الإجابة أعلاه حسب الحل المحدد في PDF.</p>${q.scopeSources.map(x=>`<section class="evidence-section"><blockquote class="evidence en" lang="en">${esc(x.quoteOrVisualEvidence)}</blockquote><a class="source" dir="ltr" href="${sourceLink(x)}" target="_blank" rel="noopener">${esc(x.pdf.split('/').pop())} (PDF page ${x.page}) ↗</a></section>`).join('')}`:''}<div class="uploaded-original-links"><a href="${sourceLink(q.originalSource)}" target="_blank" rel="noopener">السؤال الأصلي (صفحة ${q.originalSource.page}) ↗</a><a href="${sourceLink(q.keyReference)}" target="_blank" rel="noopener">الحل المحدد (صفحة ${q.keyReference.page}) ↗</a></div><p class="muted en" dir="ltr">${esc(q.keyReference.quoteOrVisualEvidence)}</p></div>`;}
const assessmentPriorityLevels=[{id:'very-important',label:'مهم جدًا'},{id:'important',label:'مهم'},{id:'extra',label:'إضافي'}];
function assessmentPriority(id){return ['uploaded-q1','uploaded-similar-midterm','is351-midterm-model'].includes(id)?assessmentPriorityLevels[0]:id==='uploaded-othaim-assignment'?assessmentPriorityLevels[1]:assessmentPriorityLevels[2];}
function assessmentPriorityBadge(id){const level=assessmentPriority(id);return `<span class="assessment-priority priority-${level.id}"><span class="priority-symbol" aria-hidden="true">${level.id==='very-important'?'!':level.id==='important'?'●':'+'}</span>${level.label}</span>`;}
function compareAssessmentPriority(a,b){const rank=id=>['uploaded-q1','uploaded-similar-midterm','is351-midterm-model','uploaded-othaim-assignment'].indexOf(id);return (rank(a.id)<0?4:rank(a.id))-(rank(b.id)<0?4:rank(b.id));}
function uploadedScopeNote(doc){const note=doc.notice?`<aside class="uploaded-scope-note" role="note"><p>${esc(doc.notice.replaceAll('بعد التسليم','بعد اختيار الإجابة'))}</p></aside>`:'';if(!doc.coveredChapters?.length||!doc.midtermChapters?.length)return note;const all=doc.coveredChapters.length===doc.midtermChapters.length;return note+`<aside class="uploaded-scope-note"><p>يشمل الملف: <bdi dir="ltr" lang="en">Chapters ${doc.coveredChapters.join(', ')}</bdi></p><p><strong>${all?'جميع هذه الفصول داخلة في الميد.':`المشمول في الميد من هذا الملف: <bdi dir="ltr" lang="en">Chapter ${doc.midtermChapters.join(', ')}</bdi> فقط.`}</strong></p></aside>`;}
function uploadedSetupPage(){
 const doc=uploadedData.documents.find(d=>d.id===uploadedDocumentId);if(uploadedError||!doc)return `${intro('النموذج التفاعلي')}<section class="panel"><p>تعذر تحميل هذا النموذج. تقدر تفتح ملف PDF من قسم الميدات والكويزات.</p><button data-action="nav" data-view="past">رجوع</button></section>`;
 const forms=uploadedData.forms.filter(f=>f.documentId===doc.id);return `${intro('النموذج التفاعلي',esc(formatAssessmentTitle(doc.title)))}<section class="panel">${assessmentPriorityBadge(doc.id)}<div class="row"><a href="${esc(doc.pdf)}" target="_blank" rel="noopener">فتح PDF ↗</a><a href="${esc(doc.pdf)}" download>تنزيل PDF ↓</a><button data-action="nav" data-view="past">العودة إلى الميدات والكويزات</button></div>${uploadedScopeNote(doc)}<p>اختر إجابتك ليظهر التصحيح والدليل مباشرة. تُحفظ الإجابة تلقائيًا، ويمكنك تغييرها بالضغط على خيار آخر.</p><p class="muted">التصحيح يستند إلى السلايدات عند توفر الدليل، وإلى مفتاح الحل أو العلامات المحددة في PDF للأسئلة الأخرى. مصدر كل إجابة موضّح بعد اختيارها، وكذلك أي تصحيح لعلامة تخالف السلايدات.</p></section>${uploadedProgress.session?`<section class="resume"><span>عندك نموذج قيد التقدم: <bdi>${esc(uploadedData.forms.find(f=>f.id===uploadedProgress.session.formId).title)}</bdi></span><button data-action="uq-resume">متابعة النموذج</button></section>`:''}<div class="chapters uploaded-forms">${forms.map(f=>{const last=uploadedProgress.history.find(h=>h.formId===f.id);return `<article class="panel"><span class="badge">${f.questionCount} سؤالًا${f.maxMarks?`، ${f.maxMarks} درجة`:''}</span><h2 class="${f.titleLanguage==='ar'?'':'en'}" lang="${f.titleLanguage||'en'}" dir="${f.titleLanguage==='ar'?'rtl':'ltr'}">${esc(formatAssessmentTitle(f.title))}</h2>${last?`<p class="muted">آخر نتيجة: <bdi>${last.score} / ${last.total}</bdi></p>`:''}<button class="primary" data-action="uq-start" data-form="${f.id}">ابدأ النموذج ←</button></article>`;}).join('')}</div>`;
}
function uploadedQuizPage(){
 const s=uploadedProgress.session;if(!s)return '<section class="panel">لا توجد محاولة قيد التقدم.</section>';const q=uploadedData.questions.find(q=>q.id===s.ids[s.index]),answer=s.answers[q.id];
 return `<div class="quiz-wrap"><div id="bank-stats-slot">${bankStatsNotice('practice')}</div><div class="quiz-meta"><span class="pill" dir="auto">${esc(formatAssessmentTitle(q.formTitle))}</span><span dir="ltr">${s.index+1} / ${s.ids.length}</span><span class="badge">نموذج تفاعلي</span></div><progress max="${s.ids.length}" value="${Object.keys(s.answers).length}" aria-label="الأسئلة المجاب عنها"></progress><label class="study-jump uploaded-jump">انتقل إلى السؤال<select id="uploaded-jump" aria-label="انتقل إلى سؤال النموذج">${s.ids.map((id,i)=>`<option value="${i}" ${i===s.index?'selected':''}>${i+1}، السؤال الأصلي ${uploadedData.questions.find(q=>q.id===id).originalQuestionNumber}${s.answers[id]?'، تمت الإجابة':''}</option>`).join('')}</select></label><section class="panel question"><p class="muted en" lang="en">Original question ${q.originalQuestionNumber}</p><h2 class="en" lang="en">${esc(q.stem)}</h2><div class="options en" lang="en" role="group" aria-label="Answer choices">${s.order[q.id].map((id,i)=>{const o=q.options.find(o=>o.id===id);return `<button class="option ${answer===id?'selected':''} ${answer?(id===q.correctAnswer?'correct':id===answer?'incorrect':''):''}" data-action="uq-choose" data-option="${id}" aria-pressed="${answer===id}"><span class="letter" aria-hidden="true">${String.fromCharCode(65+i)}</span><span>${esc(o.text)}</span></button>`;}).join('')}</div>${answer?`<div class="uploaded-feedback"><p role="status">${answer===q.correctAnswer?'✓ إجابة صحيحة':'✕ إجابة غير صحيحة'}، وتم حفظ إجابتك</p><p class="en" lang="en"><strong>Correct answer: ${esc(q.options.find(o=>o.id===q.correctAnswer).text)}</strong></p>${uploadedEvidence(q)}</div>`:''}<div class="quiz-footer"><div class="row"><button data-action="uq-prev" ${s.index===0?'disabled':''}>→ السابق</button><button class="primary" data-action="uq-next">${s.index===s.ids.length-1?'عرض النتيجة':'التالي ←'}</button></div><button class="muted" data-action="uq-finish">إنهاء النموذج</button></div></section><p class="muted">اختيار الإجابة يحفظها ويعرض التصحيح والدليل مباشرة. لتعديلها، اختر إجابة أخرى.</p></div>`;
}
function finishUploaded(){const s=uploadedProgress.session;if(!s)return;const score=gradeUploadedSession(s,uploadedData);uploadedResult={...s,score};sharePracticeAnswers(s);uploadedProgress.history.unshift({formId:s.formId,date:Date.now(),score,total:s.ids.length});uploadedProgress.history=uploadedProgress.history.slice(0,1000);uploadedProgress.session=null;uploadedSelected=null;saveUploaded();view='uploaded-result';shell();focusContent();}
function uploadedResultPage(){
 if(!uploadedResult)return '<section class="panel">لا توجد نتيجة حالية.</section>';const s=uploadedResult,form=uploadedData.forms.find(f=>f.id===s.formId),answered=Object.keys(s.answers).length,marks=gradeUploadedMarks(s,uploadedData);
 return `${intro('النتيجة',esc(form.title))}<section class="panel"><div class="score"><strong class="inline-en">${s.score} / ${s.ids.length}</strong><p>${form.maxMarks?`الدرجة: <bdi>${marks.earned} / ${marks.total}</bdi>`:s.ids.length===10?`الدرجة: <bdi>${(s.score*.5).toFixed(1)} / 5</bdi>`:`النسبة: <bdi>${Math.round(s.score/s.ids.length*100)}%</bdi>`}، ${s.ids.length-answered} بدون إجابة</p></div><div class="row"><button class="primary" data-action="uq-reattempt">إعادة المحاولة بترتيب جديد</button><button data-action="uq-document" data-document="${form.documentId}">نماذج الملف</button><button data-action="nav" data-view="past">الميدات والكويزات</button></div><p class="muted">الخيارات هنا بترتيبها الأصلي في PDF لتسهيل المراجعة.</p>${s.ids.map(id=>{const q=uploadedData.questions.find(q=>q.id===id),a=s.answers[id];return `<details class="result-row uploaded-result-row" data-question="${q.id}"><summary><bdi>${esc(formatAssessmentTitle(q.formTitle))} (Q${q.originalQuestionNumber})</bdi>، ${!a?'بدون إجابة':a===q.correctAnswer?'✓ صحيحة':'✕ تحتاج مراجعة'}</summary><h3 class="en" lang="en">${esc(q.stem)}</h3><div class="en" lang="en"><p>Your answer: ${esc(q.options.find(o=>o.id===a)?.text||'Unanswered')}</p><p><strong>Correct answer: ${q.correctAnswer.toUpperCase()}. ${esc(q.options.find(o=>o.id===q.correctAnswer).text)}</strong></p><ol class="uploaded-result-options">${q.options.map(o=>`<li class="${o.id===q.correctAnswer?'uploaded-key-answer':''}"><bdi>${o.id.toUpperCase()}.</bdi> ${esc(o.text)} ${o.id===q.correctAnswer?'✓':''}</li>`).join('')}</ol></div>${uploadedEvidence(q)}</details>`;}).join('')}</section>`;
}
function beginUploaded(formId,previousOrders={}){const f=uploadedData.forms.find(f=>f.id===formId);if(!f)return;if(uploadedProgress.session&&!confirm('بدء نموذج جديد يستبدل محاولة النموذج الجاري. هل تتابع؟'))return;const picked=randomOrder(f.questionIds.map(id=>uploadedData.questions.find(q=>q.id===id)),uploadedResult?.ids||[]);uploadedProgress.session={formId:f.id,assessmentId:f.documentId,gradingMode:'on_finish',ids:picked.map(q=>q.id),order:optionOrders(picked,previousOrders),answers:{},index:0,statsEventId:crypto.randomUUID()};uploadedSelected=null;saveUploaded();view='uploaded-quiz';shell();focusContent();}
function uploadedClick(action,b){
 if(!action.startsWith('uq-'))return false;
 if(action==='uq-document'){uploadedDocumentId=b.dataset.document;view='uploaded-setup';shell();focusContent();return true;}
 if(action==='uq-start'){beginUploaded(b.dataset.form);return true;}
 if(action==='uq-resume'){if(uploadedProgress.session){uploadedSelected=null;view='uploaded-quiz';shell();focusContent();}return true;}
 if(action==='uq-reattempt'){if(uploadedResult)beginUploaded(uploadedResult.formId,uploadedResult.order);return true;}
 const s=uploadedProgress.session;if(!s)return true;const q=uploadedData.questions.find(q=>q.id===s.ids[s.index]);
 if(action==='uq-choose'){const option=b.dataset.option;if(q.options.some(o=>o.id===option)){s.answers[q.id]=option;uploadedSelected=null;saveUploaded();}}
 if(action==='uq-prev'){s.index=Math.max(0,s.index-1);uploadedSelected=null;saveUploaded();}
 if(action==='uq-next'){if(s.index===s.ids.length-1){if(Object.keys(s.answers).length<s.ids.length&&!confirm('باقي أسئلة بدون إجابة. تبغى تنهي الكويز؟'))return true;finishUploaded();return true;}s.index++;uploadedSelected=null;saveUploaded();}
 if(action==='uq-finish'){if(Object.keys(s.answers).length<s.ids.length&&!confirm('باقي أسئلة بدون إجابة. تبغى تنهي الكويز؟'))return true;finishUploaded();return true;}
 shell();return true;
}

function pastAssessmentsPage(){const displayed=pastAssessments.map(a=>uploadedData.documents.find(d=>d.id===a.id)||a).sort(compareAssessmentPriority);return `${intro('ميدات وكويزات سابقة','ملفات الاختبارات كاملة بصيغة PDF.')} ${uploadedProgress.session?`<section class="resume"><span>عندك نموذج قيد التقدم.</span><button data-action="uq-resume">متابعة النموذج</button></section>`:''}<div class="past-assessments past-priority-groups">${assessmentPriorityLevels.map(level=>{const list=displayed.filter(a=>assessmentPriority(a.id).id===level.id);return `<section class="panel priority-group" data-priority-group="${level.id}"><div class="section-title"><h2 class="priority-group-title">${assessmentPriorityBadge(list[0]?.id)}</h2><span class="badge">${list.length} ملفات PDF</span></div>${list.map(a=>`<article class="past-file priority-card-${level.id}" data-paper="${esc(a.id)}"><div class="past-file-labels">${assessmentPriorityBadge(a.id)}<span class="muted">${a.kind==='quiz'?'كويز':a.kind==='assignment'?'واجب':'ميد / نموذج'}</span></div><h3 class="${a.titleLanguage==='ar'?'':'en'}" lang="${a.titleLanguage||'en'}" dir="${a.titleLanguage==='ar'?'rtl':'ltr'}">${esc(formatAssessmentTitle(a.title))}</h3><p class="muted inline-en">PDF (${a.pdfPages||''} pages)</p>${uploadedScopeNote(a)}<div class="row"><a class="past-open pdf-open" href="${esc(a.pdf)}" target="_blank" rel="noopener">فتح PDF ↗</a><a class="pdf-download" href="${esc(a.pdf)}" download>تنزيل PDF ↓</a>${a.displayMode==='pdf_and_interactive'?`<button class="primary" data-action="uq-document" data-document="${esc(a.id)}" ${uploadedError?'disabled':''}>${a.kind==='assignment'?'حل الواجب تفاعليًا':a.kind==='midterm'?'ابدأ الميد التفاعلي':'ابدأ الكويز التفاعلي'} ←</button>`:''}</div></article>`).join('')}</section>`;}).join('')}</div>`;}
function settingsPage(){return `${intro('الإعدادات')}${localStorage.getItem(WORDING_BACKUP_KEY)?'<section class="panel"><h2>محاولتك السابقة</h2><p class="muted">حُفظت قبل تحديث الأسئلة. يمكنك تنزيل نسخة منها هنا.</p><button data-action="download-wording-backup">تنزيل النسخة السابقة</button></section>':''}<section class="panel"><h2>إحصاءات الإجابات</h2><p class="muted">تُجمع إحصاءات الإجابات تلقائيًا دون أسماء لتحسين الأسئلة، ولا يوجد خيار لتعطيل التجميع. يُرسل رقم السؤال والخيار ونوع المحاولة فقط، دون سجل تقدمك. تُرسل إجابات الاختبار بعد إنهائه.</p></section><section class="panel"><h2>نسخة احتياطية للتقدم</h2><p class="muted">يشمل التصدير الإجابات والمحفوظات وسجل النتائج والمظهر. لا يتضمن اختبارًا جاريًا.</p><div class="row"><button class="primary" data-action="export">تصدير التقدم ↓</button><button data-action="import">استيراد التقدم ↑</button><input id="import-file" type="file" accept="application/json,.json" class="hidden" aria-label="ملف التقدم"></div></section><section class="panel"><h2>آخر المحاولات</h2>${p.history.length?`<table><thead><tr><th>التاريخ</th><th>الفصل</th><th>النتيجة</th></tr></thead><tbody>${p.history.slice(0,15).map(h=>`<tr><td>${esc(new Date(h.date).toLocaleString('ar-SA'))}</td><td>${h.assessmentId?esc(assessmentTitle(h.assessmentId)):h.sourcePool==='past-all'?'اختبارات سابقة':h.chapter?`CH0${h.chapter}`:'شامل'}</td><td><bdi>${h.score} / ${h.total}</bdi></td></tr>`).join('')}</tbody></table>`:'<p class="muted">لا توجد محاولات بعد.</p>'}</section><section class="panel"><h2>عن التطبيق</h2><p>راجعه <bdi lang="en" dir="ltr">Fares Albukairi</bdi></p><p>${questions.length} سؤال من المحاضرات ١–٤.</p><div class="row"><a href="reports/QUESTION_AUDIT.csv" download>تقرير التدقيق CSV ↓</a><a href="reports/SLIDE_COVERAGE.md" target="_blank" rel="noopener">تغطية السلايدات ↗</a></div></section><section class="panel"><h2>إعادة تعيين التقدم</h2><p class="muted">يحذف الإجابات والمحفوظات وسجل المحاولات والاختبار الجاري من هذا المتصفح.</p><button class="danger" data-action="reset">مسح التقدم</button></section>`;}
function focusContent(){const main=$('#main');main.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;const a=b.dataset.action;
 if(uploadedClick(a,b))return;
 if(kitClick(a,b))return;
 if(a==='download-wording-backup'){const raw=localStorage.getItem(WORDING_BACKUP_KEY);if(!raw)return;const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='IS351-before-original-wording.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
 if(a==='bank-kind'){bankKind=b.dataset.kind;if(!['original','modified'].includes(bankKind))return;try{localStorage.setItem(KEY+'-bank-kind',bankKind);}catch{}resetStudy();filters={chapter:'',type:'',topic:'',mode:'all',search:''};shell();return;}
 if(a==='stats-reconnect'){void initBankStats();return;}
 if(a==='mobile-menu'){mobileMenuOpen=!mobileMenuOpen;$('#app-navigation').classList.toggle('is-open',mobileMenuOpen);b.setAttribute('aria-expanded',String(mobileMenuOpen));return;}
 if(a==='theme'){p.theme=p.theme==='light'?'dark':'light';save();shell();return;}
 if(a==='nav'){view=b.dataset.view;if(view==='setup'){setup.assessmentId='';setup.pool='bank';}resetStudy();pageIndex=0;filters={chapter:'',type:'',topic:'',mode:'all',search:''};shell();focusContent();return;}
 if(a==='setup'){setup={...setup,assessmentId:'',pool:'bank',chapter:b.dataset.chapter,type:'',mode:'all',topic:'',search:''};view='setup';shell();focusContent();return;}
 if(['setup-chapter','setup-type','setup-mode','setup-count'].includes(a)){const key=a.slice(6),value=key==='count'?b.dataset.count:b.dataset.value;setup[key]=key==='count'?Number(value):value;shell();document.querySelector(`[data-action="${a}"][${key==='count'?'data-count':'data-value'}="${value}"]`)?.focus({preventScroll:true});return;}
 if(a==='roadmap-bank'){filters={chapter:b.dataset.chapter,type:'',topic:'',mode:'all',search:''};view='library';resetStudy();const list=studyList(),next=list.findIndex(q=>p.answers[q.id]?.lastCorrect!==true);studyIndex=next<0?0:next;shell();focusContent();return;}
 if(a==='roadmap-bank-quiz'||a==='roadmap-final-bank'){setup={...setup,assessmentId:'',pool:'bank',chapter:b.dataset.chapter||'',type:'',mode:'all',topic:'',search:'',count:a==='roadmap-final-bank'?20:10,timed:false};view='setup';shell();focusContent();return;}
 if(a==='quick-exam')return start(true);
 if(a==='focus-resume')return resumeMidtermReview();
 if(a==='result-filter')return filterExamCorrection(b);
 if(a==='exam-toggle'&&view==='quiz'){examNavigationOpen=!examNavigationOpen;shell();$('[data-action="exam-toggle"]')?.focus({preventScroll:true});return;}
 if(a==='exam-mark'&&view==='quiz'&&p.session){
  toggleExamMark(p.session);save();shell();$('[data-action="exam-mark"]')?.focus({preventScroll:true});return;
 }
 if(a==='exam-jump'&&view==='quiz'&&p.session){
  const index=Number(b.dataset.index);
  if(!Number.isInteger(index)||index<0||index>=p.session.ids.length)return;
  p.session.index=index;selected=null;examNavigationOpen=false;save();shell();
  scrollStudyTarget($('.quiz-wrap .question h2'),{align:'start'});return;
 }
 if(a==='result-map'&&view==='result'&&midtermCourseMap.selectGroup(b.dataset.topic)){view='roadmap';shell();return;}
 if(a==='result-focus'&&view==='result'&&result)return startMidtermReview(examDebrief(result,id=>known.get(id)).missed,b.dataset.topic,result.ids);
 if(a==='guided-review'&&['library','wrong'].includes(view)){
  return startMidtermReview(midtermReviewSeeds(),'',Object.keys(p.answers));
 }
 if(a==='start')return start();
 if(a==='resume'){view='quiz';selected=null;shell();focusContent();return;}
 if(a==='bookmark'){if(view==='bookmarks')resetStudy();const id=b.dataset.id;p.bookmarks=p.bookmarks.includes(id)?p.bookmarks.filter(x=>x!==id):[...p.bookmarks,id];save();if(view==='quiz'){b.setAttribute('aria-pressed',p.bookmarks.includes(id));b.textContent=p.bookmarks.includes(id)?'★ محفوظ':'☆ حفظ';b.setAttribute('aria-label',p.bookmarks.includes(id)?'إزالة من المحفوظات':'حفظ السؤال');}else shell();return;}
 if(a==='study-answer'){const q=known.get(b.dataset.id),old=studyState.get(q.id)||{};if(old.revealed||old.answer)return;const option=b.dataset.option;if(!old.peeked){recordAnswer(p,q,option);shareBankAnswer(q,option);}if(!old.peeked&&filters.mapTopic?.ordered&&p.focusedSession)p.focusedSession.answers[q.id]=option;studyState.set(q.id,{...old,answer:option,revealed:true});save();shell();scrollStudyTarget($('#study-evidence'),{reveal:true});return;}
 if(a==='study-reveal'){const id=b.dataset.id,old=studyState.get(id)||{};studyState.set(id,{...old,peeked:true,revealed:!old.revealed});shell();$('[data-action="study-reveal"]')?.focus({preventScroll:true});if(!old.revealed)scrollStudyTarget($('#study-evidence'),{focus:null,reveal:true});return;}
 if(a==='study-retry'){const id=b.dataset.id;if(filters.mapTopic?.ordered&&p.focusedSession){delete p.focusedSession.answers[id];save();}studyState.delete(id);studyOrders.set(id,optionOrders([known.get(id)],{[id]:studyOrders.get(id)})[id]);shell();return;}
 if(a==='study-next'||a==='study-prev'){studyIndex+=a==='study-next'?1:-1;saveMidtermReviewIndex();shell();scrollStudyTarget($('.study-card > h2'),{align:'start'});return;}
 if(a==='study-shuffle'){studyIds=randomOrder(studyList().map(q=>q.id),studyIds);for(const [id,order] of Object.entries(optionOrders(studyIds.map(id=>known.get(id)),Object.fromEntries(studyOrders))))studyOrders.set(id,order);studyIndex=0;shell();return;}
 if(a==='prev-question'){if(p.session.index>0)p.session.index--;selected=null;save();shell();focusContent();return;}
 if(a==='choose'){const s=p.session;if(!s)return;const q=known.get(s.ids[s.index]),option=b.dataset.option;if(!q.options.some(o=>o.id===option))return;if(s.gradingMode!=='on_finish'){s.previouslyGradedIds=Object.keys(s.answers);s.gradingMode='on_finish';}s.answers[q.id]=option;selected=null;save();shell();$('.option.selected')?.focus({preventScroll:true});return;}
 if(a==='next'){if(p.session.index===p.session.ids.length-1){const skipped=p.session.ids.length-Object.keys(p.session.answers).length;if(!skipped||confirm(`تسلّم الاختبار؟ بقي ${skipped} سؤال بدون إجابة.`))finish();return;}p.session.index++;selected=null;save();shell();focusContent();return;}
 if(a==='finish'){if(confirm('إنهاء الاختبار الآن؟ الأسئلة غير المجاب عنها تُحسب ضمن العدد الكلي.'))finish();return;}
 if(a==='reattempt'){const old=result;const mockIds=new Set(midtermMockQuestions.map(q=>q.id));const pool=midtermMockQuestions.filter(q=>!old.chapter||q.chapter===old.chapter);const baseIds=old.ids.every(id=>mockIds.has(id))?old.ids:selectQuestions(pool,Math.min(pool.length,old.ids.length)).map(q=>q.id);const ids=randomOrder(baseIds,old.ids);p.session={statsEventId:crypto.randomUUID(),gradingMode:'on_finish',sourcePool:old.sourcePool||'bank',assessmentId:old.assessmentId||null,ids,order:optionOrders(ids.map(id=>known.get(id)),old.order),answers:{},marked:[],index:0,chapter:old.chapter,deadline:null};selected=null;save();view='quiz';shell();focusContent();return;}
 if(a==='page-prev'||a==='page-next'){pageIndex+=a==='page-next'?1:-1;shell();focusContent();return;}
 if(a==='clear-filters'){resetStudy();filters={chapter:'',type:'',topic:'',mode:'all',search:''};pageIndex=0;shell();return;}
 if(a==='practice-filter'){setup={...setup,chapter:filters.chapter,type:filters.type,difficulty:filters.difficulty,topic:'',search:'',assessmentId:'',pool:'bank',mode:'all'};view='setup';shell();focusContent();return;}
 if(a==='export'){document.querySelector('#export-dialog')?.remove();const dialog=document.createElement('dialog');dialog.id='export-dialog';dialog.setAttribute('aria-labelledby','export-title');dialog.innerHTML='<h2 id="export-title">نسخة تقدمك</h2><p>نزّل الملف أو انسخ النص واحفظه بامتداد .json لاستيراده لاحقًا.</p><label for="export-json">بيانات التقدم</label><textarea id="export-json" readonly spellcheck="false"></textarea><div class="row"><button class="primary" data-action="download-json">تنزيل JSON ↓</button><button data-action="copy-json">نسخ البيانات</button><button data-action="close-export">إغلاق</button></div>';document.body.append(dialog);$('#export-json').value=JSON.stringify({...p,session:null},null,2);dialog.showModal();return;}
 if(a==='download-json'){const url=URL.createObjectURL(new Blob([$('#export-json').value],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='IS351-progress.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return;}
 if(a==='copy-json'){try{navigator.clipboard.writeText($('#export-json').value).then(()=>notify('تم نسخ التقدم. احفظه في ملف JSON.'),()=>{$('#export-json').select();notify('حدد النص وانسخه لحفظ نسخة من التقدم.');});}catch{$('#export-json').select();}return;}
 if(a==='close-export'){$('#export-dialog').close();$('#export-dialog').remove();return;}
 if(a==='import'){$('#import-file').click();return;}
 if(a==='reset'){if(confirm('حذف كل التقدم المحلي؟ صدّر نسخة احتياطية أولًا إذا احتجتها.')){p=emptyProgress();result=null;selected=null;resetStudy();studyState.clear();save();shell();notify('تمت إعادة تعيين التقدم.');}return;}
});
document.addEventListener('change',async e=>{const id=e.target.id;
 if(id==='uploaded-jump'&&uploadedProgress.session){const index=Number(e.target.value);if(Number.isInteger(index)&&index>=0&&index<uploadedProgress.session.ids.length){uploadedProgress.session.index=index;uploadedSelected=null;saveUploaded();shell();}return;}
 if(e.target.dataset.readingChapter){const c=Number(e.target.dataset.readingChapter);p.readChapters=e.target.checked?[...new Set([...(p.readChapters||[]),c])]:(p.readChapters||[]).filter(x=>x!==c);save();shell();document.querySelector(`[data-reading-chapter="${c}"]`)?.focus({preventScroll:true});return;}
 if(id.startsWith('setup-')){const key=id.slice(6);setup[key]=key==='timed'?e.target.checked:e.target.value;shell();return;}
 if(id==='study-jump'){studyIndex=Number(e.target.value);saveMidtermReviewIndex();shell();$('#study-jump')?.focus({preventScroll:true});return;}
 if(id.startsWith('filter-')&&id!=='filter-search'){resetStudy();filters[id.slice(7)]=e.target.value;if(id==='filter-chapter')filters.topic='';pageIndex=0;shell();return;}
 if(id==='import-file'){const file=e.target.files[0];if(!file)return;try{if(file.size>2e6)throw Error('File too large');const imported=validateProgress(retirePastProgress(JSON.parse(await file.text())),allQuestions());if(confirm('استبدال تقدمك الحالي بالملف المستورد؟')){p=imported;result=null;resetStudy();studyState.clear();save();shell();notify('تم استيراد التقدم بنجاح.');}}catch{notify('الملف غير صالح أو يحتوي بيانات غير معروفة. لم يتغير تقدمك.');}e.target.value='';}
});
document.addEventListener('input',e=>{if(e.target.id==='filter-search'){const pos=e.target.selectionStart;filters.search=e.target.value;resetStudy();pageIndex=0;shell();const input=$('#filter-search');input.focus();input.setSelectionRange(pos,pos);}});
function restoreSession(s){
 if(s?.ids?.some(id=>historicalIds.has(id)))return null;
 if(s?.gradingMode!==undefined&&s.gradingMode!=='on_finish')return null;
 if(s?.previouslyGradedIds!==undefined&&(!Array.isArray(s.previouslyGradedIds)||new Set(s.previouslyGradedIds).size!==s.previouslyGradedIds.length||s.previouslyGradedIds.some(id=>!s.ids?.includes(id)||!s.answers?.[id])))return null;
 if(!s||!Array.isArray(s.ids)||!s.ids.length||s.ids.length>allQuestions().length||new Set(s.ids).size!==s.ids.length||!s.ids.every(id=>known.has(id))||!Number.isInteger(s.index)||s.index<0||s.index>=s.ids.length||![0,1,2,3,4].includes(s.chapter)||!(s.deadline===null||Number.isFinite(s.deadline))||!s.answers||!s.order)return null;
 if(s.assessmentId||['past','past-all','all'].includes(s.sourcePool))return null;
 for(const id of s.ids){const q=known.get(id),order=s.order[id];if(!Array.isArray(order)||order.length!==q.options.length||new Set(order).size!==order.length||!order.every(oid=>q.options.some(o=>o.id===oid)))return null;}
 for(const [id,a] of Object.entries(s.answers)){if(!s.ids.includes(id)||!known.get(id).options.some(o=>o.id===a))return null;}return {...s,marked:examMarkIds(s)};
}
async function init(){try{
 const readJsonResource=async(id,file,{optional=false}={})=>{const embedded=document.getElementById(id);if(embedded)return JSON.parse(embedded.textContent);const response=await fetch(file);if(!response.ok){if(optional)return [];throw Error('Missing study resource '+file);}return response.json();};
 const [,,summaryValue,archiveValue,questionValue,assessments,hints,historyValue]=await Promise.all([
  loadStudyKit(),
  loadUploadedQuizzes(),
  readJsonResource('is351-summaries','content/chapter_summaries.json'),
  readJsonResource('is351-past','content/past_assessments.json',{optional:true}),
  readJsonResource('is351-data','content/questions_verified.json'),
  readStudyResource('is351-mock-data','content/mock_questions.json'),
  readStudyResource('is351-hint-data','content/practice_hints.json'),
  readJsonResource('is351-history-only','content/questions_history_only.json')
 ]);
 summaries=summaryValue;
 if(!Array.isArray(summaries)||summaries.length!==4||summaries.some((c,i)=>c.chapter!==i+1||!c.sections?.length||c.sections.some(t=>!t.points?.length||!t.sources?.length||t.sources.some(src=>src.pdf!==`slides/CH0${c.chapter}.pdf`||!Number.isInteger(src.page)||src.page<1||src.page>[58,59,47,30][i]||!src.quoteOrVisualEvidence))))throw Error('Invalid chapter summaries');
 pastAssessments=archiveValue;
 if(!Array.isArray(pastAssessments)||pastAssessments.some(x=>!['midterm','quiz','assignment'].includes(x.kind)||typeof x.title!=='string'||typeof x.file!=='string'||!/^past-assessments\/[\w./-]+$/.test(x.file)||x.file.includes('..')))throw Error('Invalid past assessments');
 questions=questionValue;
 if(!Array.isArray(questions)||!questions.length||questions.some(q=>q.verificationStatus!=='accepted_slide_verified'||![1,2,3,4].includes(q.chapter)||!q.sources?.length||q.sources.some(s=>!/^slides\/CH0[1-4]\.pdf$/.test(s.pdf)||!Number.isInteger(s.page)||s.page<1||s.page>[58,59,47,30][Number(s.pdf.match(/CH0([1-4])/)[1])-1]||!s.quoteOrVisualEvidence)||!q.options.some(o=>o.id===q.correctAnswer)))throw Error('Invalid dataset');
 midtermMockQuestions=assessments.midterm;practiceHints=hints;
 historicalQuestions=historyValue;
 if(!Array.isArray(historicalQuestions)||historicalQuestions.some(q=>!q.id||questions.some(x=>x.id===q.id)||!q.options.some(o=>o.id===q.correctAnswer)))throw Error('Invalid historical catalogue');
 historicalQuestions.forEach(q=>historicalIds.add(q.id));
 allQuestions().forEach(q=>{if(known.has(q.id))throw Error('Duplicate question id');known.set(q.id,q);});
 try{const raw=JSON.parse(localStorage.getItem(KEY));if(raw){const current=retirePastProgress(raw);if(current.session?.ids?.some(id=>historicalIds.has(id))){if(!localStorage.getItem(WORDING_BACKUP_KEY))localStorage.setItem(WORDING_BACKUP_KEY,JSON.stringify(raw));restorationNotice='حُفظت محاولتك السابقة في نسخة احتياطية بعد تحديث الأسئلة. تقدمك السابق محفوظ؛ ابدأ اختبارًا جديدًا.';}if(JSON.stringify(current)!==JSON.stringify(raw)&&!localStorage.getItem(KEY+'-before-pdf-archive'))localStorage.setItem(KEY+'-before-pdf-archive',JSON.stringify(raw));p=validateProgress(current,allQuestions());p.session=restoreSession(current.session);save();}}catch{notify('تعذر قراءة التقدم المحفوظ. يمكنك استيراد نسخة احتياطية من الإعدادات.');}
 if(['#formulas','#flashcards'].includes(location.hash))view=location.hash.slice(1);
 if(location.hash==='#roadmap')view='roadmap';
 if(location.hash==='#summaries')view='summaries';
 if(location.hash==='#past')view='past';
 shell();if(restorationNotice)notify(restorationNotice);void initBankStats();
 }catch{$('#app').innerHTML='<main class="panel"><h1>تعذر تحميل الأسئلة الموثقة.</h1><p>شغّل التطبيق باستخدام Start.cmd أو npm start، وتأكد من وجود content/questions_verified.json. لن تُستخدم أي أسئلة بديلة.</p><a href="./">إعادة المحاولة</a></main>';}}

let midtermActive=false,midtermInitialization=null;
const finalApplication=createFinalApp();
async function examRoute(){
 const hash=location.hash;
 if(hash.startsWith('#final')){midtermActive=false;updateStudyPageMotion(null);clearInterval(timerHandle);document.getElementById('app').innerHTML='<main class="panel" lang="ar" dir="rtl"><p role="status">جارٍ تحميل قسم الفاينل…</p></main>';await finalApplication.enter();return;}
 finalApplication.leave();
 if(!hash||hash==='#exams'){
  midtermActive=false;updateStudyPageMotion(null);clearInterval(timerHandle);
  document.getElementById('app').innerHTML=`
   <main id="main" class="exam-chooser" tabindex="-1">
    <header class="exam-masthead">
     <div class="brand">
      <img src="icon.svg" alt="">
      <strong lang="en" dir="ltr">IS351<small>Project Management</small></strong>
     </div>
    </header>
    <div class="exam-opening">
     <div class="exam-intro">
      <h1>اختر قسم المذاكرة</h1>
     </div>
     <nav class="exam-index" aria-labelledby="exam-index-title">
      <h2 id="exam-index-title">نطاق الاختبارات</h2>
      <div class="exam-index-scale" aria-hidden="true">
       ${Array.from({length:11},(_,index)=>`<span>${String(index+1).padStart(2,'0')}</span>`).join('')}
      </div>
      <a class="exam-entry exam-entry-midterm" href="#midterm">
       <span class="exam-entry-heading">
        <span class="exam-entry-name">الميد</span>
        <span class="exam-entry-scope">الفصول <bdi dir="ltr">CH01–CH04</bdi></span>
        <span class="exam-entry-arrow" aria-hidden="true">←</span>
       </span>
       <span class="exam-entry-track" aria-hidden="true"><span class="exam-entry-range"></span></span>
      </a>
      <a class="exam-entry exam-entry-final" href="#final">
       <span class="exam-entry-heading">
        <span class="exam-entry-name">الفاينل</span>
        <span class="exam-entry-scope">المحاضرات <bdi dir="ltr">CH05–CH11</bdi></span>
        <span class="exam-entry-arrow" aria-hidden="true">←</span>
       </span>
       <span class="exam-entry-track" aria-hidden="true"><span class="exam-entry-range"></span></span>
      </a>
    </nav>
   </div>
   ${renderChooserFeatures()}
   </main>`;if(!entryLoader?.isConnected||entryLoader.classList.contains('is-leaving'))animateExamChooser();return;
 }
 midtermActive=true;
 if(!midtermInitialization){
  midtermInitialization=init();
  await midtermInitialization;
 }else{
  await midtermInitialization;
  if(midtermActive)shell();
 }
}
const entryLoader=document.getElementById('entry-loader');
const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
let routeRevision=0, entryTimer;
function animateExamChooser(){
 const chooser=$('.exam-chooser');
 playStudyEntrance(chooser?.querySelector('.exam-intro'),{duration:260});
}
async function loadExamRoute(fromNavigation=false){
 const revision=++routeRevision;
 try{await examRoute();}
 catch{
  if(revision===routeRevision)document.getElementById('app').innerHTML='<main class="panel" id="main"><h1>تعذر تحميل الموقع.</h1><p><a href="./#exams">العودة لاختيار الاختبار</a></p></main>';
 }
 if(revision!==routeRevision)return;
 if(fromNavigation)requestAnimationFrame(()=>{
  if(revision===routeRevision&&$('#main'))focusContent();
 });
 if(!entryLoader?.isConnected||entryLoader.classList.contains('is-leaving'))return;
 clearTimeout(entryTimer);
 // Give the entry animation a brief moment on fast loads. Slow routes already wait for their data.
 const remaining=motionPreference.matches?0:Math.max(0,1500-performance.now());
 entryTimer=setTimeout(()=>{
  if(revision!==routeRevision)return;
  const appRoot=document.getElementById('app');
  appRoot.inert=false;
  appRoot.removeAttribute('aria-busy');
  if(motionPreference.matches){entryLoader.remove();animateExamChooser();return;}
  entryLoader.classList.add('is-leaving');
  entryLoader.setAttribute('aria-hidden','true');
  animateExamChooser();
  setTimeout(()=>entryLoader.remove(),200);
 },remaining);
}
$('.skip').addEventListener('click',event=>{
 const main=$('#main');
 if(!main)return;
 event.preventDefault();
 scrollStudyTarget(main,{align:'start'});
});
window.addEventListener('hashchange',()=>void loadExamRoute(true));
void loadExamRoute();
