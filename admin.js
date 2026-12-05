const $=selector=>document.querySelector(selector);
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const number=new Intl.NumberFormat('en-US');
const chapters=[1,2,3,4];
const pageSize=25;
let data=null;
let visibleLimit=pageSize;
let refreshSequence=0;

const text=(id,value)=>{$('#'+id).textContent=value;};
const status=message=>text('admin-status',message);
const chapterName=chapter=>chapter?'CH'+String(chapter).padStart(2,'0'):'كويزات غير مصنّفة';
const rate=(wrong,attempts)=>attempts?Math.round(wrong/attempts*1000)/10:0;
const rateLabel=(wrong,attempts)=>attempts?rate(wrong,attempts)+'%':'—';

async function api(path,body){
 const response=await fetch('/api/answer-stats/'+path,{
  method:body?'POST':'GET',
  headers:body?{'Content-Type':'application/json'}:{},
  credentials:'same-origin',
  ...(body?{body:JSON.stringify(body)}:{})
 });
 if(!response.ok){
  const detail=await response.json().catch(()=>({}));
  const messages={
   not_configured:'خدمة الإحصاءات تحتاج إعداد الخادم.',
   temporarily_unavailable:'تعذّر تحميل الإحصاءات من قاعدة البيانات. جرّب مرة ثانية.'
  };
  const message=response.status===401?'كلمة المرور غير صحيحة أو انتهت جلسة الدخول.':
   response.status===429?'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.':
   messages[detail.error]??'تعذّر الاتصال بخدمة الإحصاءات.';
  const error=new Error(message);
  error.code=response.status;
  throw error;
 }
 return response.json();
}

function selectedStats(){
 const source=$('#admin-source').value;
 return source==='all'?data:data?.bySource?.[source];
}

function matchesChapter(question,selection){
 return selection===''||(selection==='other'?!chapters.includes(question.chapter):question.chapter===Number(selection));
}

function scopedQuestions(){
 const chapter=$('#admin-chapter').value;
 return (selectedStats()?.questions??[]).filter(question=>matchesChapter(question,chapter));
}

function overview(questions){
 let attempts=0,wrong=0,measured=0;
 for(const question of questions){
  attempts+=question.attempts;
  wrong+=question.wrong;
  if(question.attempts>0)measured++;
 }
 return {attempts,wrong,measured};
}

function minimumAttempts(){
 return Math.max(0,Math.floor(Number($('#admin-minimum').value)||0));
}

function visibleQuestions(scoped=scopedQuestions()){
 const search=$('#admin-search').value.toLowerCase().trim();
 const minimum=minimumAttempts();
 const selected=$('#admin-sort').value;
 const sort=['wrong','errorRate','attempts'].includes(selected)?selected:'wrong';
 return scoped.filter(q=>q.attempts>=minimum&&(!search||(q.id+' '+q.stem).toLowerCase().includes(search)))
  .sort((a,b)=>b[sort]-a[sort]||b.attempts-a.attempts||a.id.localeCompare(b.id));
}

function renderChapters(){
 const source=selectedStats()?.questions??[];
 const groups=source.some(q=>!chapters.includes(q.chapter))?[...chapters,0]:chapters;
 const chapter=$('#admin-chapter').value;
 $('#admin-breakdown').innerHTML=groups.map(code=>{
  const value=code?String(code):'other';
  const {attempts,wrong}=overview(source.filter(q=>matchesChapter(q,value)));
  const percent=rate(wrong,attempts);
  return `<li>
   <button type="button" class="admin-chapter-action" data-select-chapter="${value}" aria-pressed="${value===chapter}">
    <bdi ${code?'lang="en" dir="ltr"':''}>${chapterName(code)}</bdi>
    <meter class="admin-chapter-track" aria-hidden="true" min="0" max="100" value="${percent}"></meter>
    <span class="admin-chapter-rate"><bdi>${rateLabel(wrong,attempts)}</bdi><small>${number.format(attempts)} محاولة</small></span>
   </button>
  </li>`;
 }).join('');
}

function renderPriority(questions){
 const minimum=Math.max(1,minimumAttempts());
 text('admin-priority-rule','مرتبة بعدد الأخطاء. الحد الأدنى للمحاولات '+number.format(minimum)+'.');
 const priority=questions.filter(q=>q.wrong>0&&q.attempts>=minimum)
  .sort((a,b)=>b.wrong-a.wrong||b.attempts-a.attempts||a.id.localeCompare(b.id)).slice(0,4);
 $('#admin-review-queue').innerHTML=priority.length?priority.map(q=>`<li>
  <button class="admin-priority-action" type="button" data-review-question="${escape(q.id)}">
   <span class="en" lang="en" dir="ltr">${escape(q.stem)}</span>
   <small><bdi>${number.format(q.wrong)} / ${number.format(q.attempts)}</bdi> خاطئة، <bdi>${rateLabel(q.wrong,q.attempts)}</bdi></small>
  </button>
 </li>`).join(''):'<li class="muted admin-priority-empty">البيانات الحالية ما تكفي لترشيح سؤال.</li>';
}

function networkFigure(q){
 const figure=q.questionFigure;
 if(!figure||!/^assets\/[\w.-]+\.png$/.test(figure.src))return '';
 return `<figure class="insight-network"><img src="${escape(figure.src)}" alt="${escape(figure.alt)}" width="680" loading="lazy"></figure>`;
}

function sourceLinks(sources){
 return (sources??[]).filter(source=>/^(slides|past-assessments)\/[\w./-]+\.pdf$/.test(source.pdf)&&!source.pdf.includes('..')&&Number.isInteger(source.page)&&source.page>0)
  .map(source=>`<a href="${escape(source.pdf)}#page=${source.page}" target="_blank" rel="noopener"><bdi lang="en">${escape(source.pdf.split('/').at(-1))} (PDF page ${source.page})</bdi> ↗</a>`).join('');
}

function questionMarkup(q,openIds){
 const evidence=sourceLinks(q.sources);
 return `<details class="insight" data-insight-id="${escape(q.id)}" ${openIds.has(q.id)?'open':''}>
  <summary>
   <span class="insight-copy">
    <span class="insight-meta"><bdi>${chapterName(q.chapter)}</bdi>، <bdi>${escape(q.id)}</bdi>${q.archived?'، سجل سابق':''}</span>
    <strong class="en insight-question" lang="en" dir="ltr">${escape(q.stem)}</strong>
   </span>
   <span class="insight-total"><strong><bdi>${rateLabel(q.wrong,q.attempts)}</bdi></strong><small><bdi>${number.format(q.wrong)} / ${number.format(q.attempts)}</bdi> خاطئة</small></span>
  </summary>
  <div class="insight-body">
   ${networkFigure(q)}
   ${q.assessmentTitle?`<p class="muted">${escape(q.assessmentTitle)}</p>`:''}
   ${q.optionsRevised?'<p class="muted">الأرقام تشمل المحاولات قبل تنقيح الخيارات وبعده.</p>':''}
   ${q.topWrong?`<p class="insight-top-wrong"><strong>أكثر خيار خاطئ</strong><bdi lang="en">${escape(q.topWrong.text)}</bdi><span>${number.format(q.topWrong.count)} اختيار</span></p>`:''}
   <ul class="insight-list">${q.options.map(option=>{
    const correct=option.id===q.correctAnswer;
    return `<li class="${correct?'insight-correct':''}">
     <span class="en" lang="en" dir="ltr">${escape(option.text)}${option.previousText?`<small class="previous-option-text">Previous wording: ${escape(option.previousText)}</small>`:''}</span>
     <span class="insight-choice-count">${correct?'الإجابة الصحيحة، ':''}${number.format(option.count)} اختيار</span>
     <progress value="${option.count}" max="${q.attempts||1}" aria-label="عدد اختيار هذه الإجابة"></progress>
    </li>`;
   }).join('')}</ul>
   ${evidence?`<div class="insight-sources"><strong>مراجع الإجابة</strong>${evidence}</div>`:''}
  </div>
 </details>`;
}

function render(){
 if(!data)return;
 const questions=scopedQuestions();
 const {attempts,wrong,measured}=overview(questions);
 text('total-attempts',number.format(attempts));
 text('total-wrong',number.format(wrong));
 text('total-rate',rateLabel(wrong,attempts));
 text('measured-questions',number.format(measured));
 renderChapters();
 renderPriority(questions);
 const filtered=visibleQuestions(questions);
 const list=$('#question-insights');
 const openIds=new Set([...list.querySelectorAll('details[open]')].map(el=>el.dataset.insightId));
 list.innerHTML=filtered.length?filtered.slice(0,visibleLimit).map(q=>questionMarkup(q,openIds)).join(''):
  '<p class="panel empty">ما فيه أسئلة تطابق التصفية الحالية.</p>';
 text('admin-results-count',number.format(filtered.length)+' سؤال');
 const more=$('#more-questions');
 more.hidden=visibleLimit>=filtered.length;
 $('#export-csv').disabled=!filtered.length;
}

function clearDashboard(){
 data=null;
 $('#dashboard').hidden=true;
 $('#admin-login').hidden=false;
 for(const id of ['admin-breakdown','admin-review-queue','question-insights'])$('#'+id).replaceChildren();
 for(const metric of ['total-attempts','total-wrong','measured-questions','total-rate','admin-results-count','admin-priority-rule','updated'])text(metric,'');
}

async function load(){
 const current=++refreshSequence;
 status('جارٍ تحميل الإحصاءات…');
 $('#refresh').disabled=true;
 try{
  const snapshot=await api('admin');
  if(current!==refreshSequence)return;
  data=snapshot;
  $('#admin-login').hidden=true;
  $('#dashboard').hidden=false;
  for(const option of $('#admin-source').options)option.disabled=option.value!=='all'&&!data.bySource?.[option.value];
  if($('#admin-source').selectedOptions[0]?.disabled)$('#admin-source').value='all';
  text('updated','آخر تحديث '+new Date(data.updatedAt).toLocaleString('ar-SA'));
  render();
  status(data.attempts?'':'ما فيه محاولات مسجلة للحين.');
 }catch(error){
  if(current!==refreshSequence)return;
  if(error.code===401){
   clearDashboard();
   status('سجّل الدخول لعرض الإحصاءات.');
  }else{
   status(error.message);
  }
 }finally{
  if(current===refreshSequence)$('#refresh').disabled=false;
 }
}

$('#login-form').addEventListener('submit',async event=>{
 event.preventDefault();
 const button=event.submitter;
 button.disabled=true;
 try{
  const input=$('#admin-password');
  await api('login',{password:input.value});
  input.value='';
  await load();
  if(!$('#dashboard').hidden)$('#admin-source').focus();
 }catch(error){
  status(error.message);
 }finally{
  button.disabled=false;
 }
});
$('#refresh').addEventListener('click',load);
for(const id of ['admin-source','admin-chapter','admin-search','admin-sort','admin-minimum']){
 $('#'+id).addEventListener('input',()=>{
  visibleLimit=pageSize;
  render();
 });
}
$('#admin-breakdown').addEventListener('click',event=>{
 const button=event.target.closest('[data-select-chapter]');
 if(!button)return;
 const select=$('#admin-chapter');
 select.value=select.value===button.dataset.selectChapter?'':button.dataset.selectChapter;
 visibleLimit=pageSize;
 render();
 const current=[...$('#admin-breakdown').querySelectorAll('button')].find(item=>item.dataset.selectChapter===button.dataset.selectChapter);
 current?.focus({preventScroll:true});
});
$('#admin-review-queue').addEventListener('click',event=>{
 const button=event.target.closest('[data-review-question]');
 if(!button)return;
 $('#admin-search').value=button.dataset.reviewQuestion;
 visibleLimit=pageSize;
 render();
 const detail=[...$('#question-insights').querySelectorAll('details')].find(item=>item.dataset.insightId===button.dataset.reviewQuestion);
 if(detail){
  detail.open=true;
  detail.querySelector('summary').focus({preventScroll:true});
  detail.scrollIntoView({block:'start'});
 }
});
$('#more-questions').addEventListener('click',()=>{
 const previouslyVisible=visibleLimit;
 visibleLimit+=pageSize;
 render();
 $('#question-insights').querySelectorAll('summary')[previouslyVisible]?.focus();
});
$('#logout').addEventListener('click',async()=>{
 ++refreshSequence;
 const button=$('#logout');
 button.disabled=true;
 try{
  await api('logout',{});
  clearDashboard();
  status('تم تسجيل الخروج.');
  $('#admin-password').focus();
 }catch(error){
  status(error.message);
 }finally{
  button.disabled=false;
  $('#refresh').disabled=false;
 }
});
$('#export-csv').addEventListener('click',()=>{
 const quote=value=>{
  const cell=String(value??'');
  return '"'+(/^(?:\s*[=+@-]|[\t\r])/.test(cell)?"'":'')+cell.replaceAll('"','""')+'"';
 };
 const rows=[['Source','Question ID','Chapter','Question','Attempts','Wrong','Error %','Most selected wrong answer'],
  ...visibleQuestions().map(q=>[$('#admin-source').value,q.id,q.chapter,q.stem,q.attempts,q.wrong,q.errorRate,q.topWrong?.text])];
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;
 link.download='IS351-question-insights.csv';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
load();
