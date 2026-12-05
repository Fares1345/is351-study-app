import {courseRoadmap} from './roadmap-content.js';

const courseMapStates = {todo:'لم يبدأ', doing:'قيد الدراسة', done:'مكتمل'};
const courseMapLinks = {
 CH01: {'Project Management Business Document': ['CH02','Project Charter Contents']},
 CH02: {'Create Work Breakdown Structure (WBS)': ['CH03','Define Activities']},
 CH03: {'Control Schedule': ['CH04','Control Cost']},
 L05: {'Manage Quality Process': ['L11','Perform Integrated Change Control']},
 L06: {'Develop Team Process': ['L07','Manage Communications Process']},
 L07: {'Plan Communications Management Process': ['L10','Plan Stakeholder Engagement']},
 L08: {'Implement Risk Responses': ['L11','Monitor and Control Project Work']},
 L09: {'Control Procurements Process': ['L11','Close Project or Phase']},
 L10: {'Monitor Stakeholder Engagement Process': ['L07','Monitor Communications Process']},
 L11: {'Develop Project Management Plan': ['L08','Plan Risk Management Process']}
};
const mapEscape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const mapWordKey = title => title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const mapPageBounds = value => Array.isArray(value) ? value : [value,value];
const mapPercent = (done,total) => total ? Math.round(1000*done/total)/10 : 0;
const mapEnglish = value => '<bdi lang="en" dir="ltr">'+mapEscape(value)+'</bdi>';
const mapStateLabel = state => '<span class="course-map-state state-'+state+'"><span aria-hidden="true"></span>'+courseMapStates[state]+'</span>';

export function formatChapterCode(chapter){
 const number=String(chapter).replace(/^(?:CH|L)/,'');
 return 'CH'+number.padStart(2,'0');
}

export function mapChapterEntries(code){
 const {groups}=courseRoadmap[code];
 return groups.map(([title,pages,items])=>{
  const id=code+':'+mapWordKey(title);
  const topics=items.map(([name,source])=>({id:id+':'+mapWordKey(name),title:name,pages:source}));
  return {id,title,pages,topics};
 });
}

export function normalizeMapProgress(value,exam){
 const codes=Object.keys(courseRoadmap).filter(code=>exam==='midterm'?code.startsWith('CH'):code.startsWith('L'));
 const keys=new Set(codes.flatMap(code=>mapChapterEntries(code).flatMap(g=>g.topics.map(t=>t.id))));
 return Object.fromEntries(Object.entries(value||{}).filter(([key,state])=>keys.has(key)&&typeof state==='string'&&Object.hasOwn(courseMapStates,state)));
}

export function mapQuestionMatches(questions,chapter,pages,sheet,title){
 const [first,last]=mapPageBounds(pages);
 const onSlide=questions.filter(question=>question.chapter===chapter&&question.sources.some(
  source=>source.pdf===sheet&&source.page>=first&&source.page<=last
 ));
 const phrase=mapWordKey(title);
 const exact=onSlide.filter(question=>[question.topic,question.stem].some(text=>text&&mapWordKey(text).includes(phrase)));
 return {questions:exact.length?exact:onSlide, direct:exact.length>0};
}

export function createCourseRoadmap(exam){
 const codes=Object.keys(courseRoadmap).filter(code=>exam==='midterm'?code.startsWith('CH'):code.startsWith('L'));
 const groupsByCode=Object.fromEntries(codes.map(code=>[code,mapChapterEntries(code)]));
 const expanded=new Set([codes[0]]);
 let requestedGroup=null;

 function mount(root, options){
  if(!root)return;
  const {questions,progress,attempted,resources,save,practice,chapterTools,footer,next}=options;
  const chapters=codes.map(code=>{
   const number=Number(code.match(/\d+$/)[0]);
   const links=resources(number);
   const groups=groupsByCode[code].map(group=>({
    ...group,
    questions:questions.filter(question=>question.chapter===number&&question.sources.some(source=>
     source.pdf===links.pdf&&source.page>=group.pages[0]&&source.page<=group.pages[1]
    )),
    topics:group.topics.map(topic=>({...topic,...mapQuestionMatches(questions,number,topic.pages,links.pdf,topic.title)}))
   }));
   return {code,title:courseRoadmap[code].title,number,links,groups};
  });
  const byId=new Map(chapters.flatMap(chapter=>chapter.groups.flatMap(group=>[
   [group.id,{chapter,group,topic:{...group,aggregate:true}}],
   ...group.topics.map(topic=>[topic.id,{chapter,group,topic}])
  ])));
  const status=topic=>progress[topic.id]??(topic.questions.some(question=>attempted(question.id))?'doing':'todo');
  function tally(topics){
   const done=topics.filter(topic=>status(topic)==='done').length;
   return {done,total:topics.length,percent:mapPercent(done,topics.length),
    state:done===topics.length?'done':topics.some(topic=>status(topic)!=='todo')?'doing':'todo'};
  }
  const chaptersTopics=chapter=>chapter.groups.flatMap(group=>group.topics);
  const title=exam==='midterm'?'خريطة الميد':'خريطة الفاينل';
  let selected=null;
  let returnTarget=null;

  function progressMarkup(){
   const result=tally(chapters.flatMap(chaptersTopics));
   const peer=exam==='midterm'?'final':'midterm';
   const peerKey=peer==='final'?'is351-final-v1':'is351-study-v1';
   let peerDone=0;
   try{
    const saved=JSON.parse(localStorage.getItem(peerKey));
    peerDone=Object.values(normalizeMapProgress(saved?.roadmapProgress,peer)).filter(state=>state==='done').length;
   }catch{}
   const courseTotal=Object.values(courseRoadmap).reduce((count,chapter)=>count+chapter.groups.reduce((sum,group)=>sum+group[2].length,0),0);
   const breakdown=[['تقدّم القسم',result.done,result.total],['تقدّم المادة',result.done+peerDone,courseTotal]];
   return breakdown.map(([label,done,total])=>'<div class="course-map-total"><strong dir="ltr">'+mapPercent(done,total)
    +'%</strong><div><span>'+label+'، <bdi dir="ltr">'+done+' / '+total
    +'</bdi></span><progress max="'+total+'" value="'+done+'" aria-label="'+label+'"></progress></div></div>').join('');
  }

  function groupMarkup(group){
   const result=tally(group.topics);
   return '<details class="course-map-group" data-map-branch="'+group.id+'"'+(expanded.has(group.id)?' open':'')+'><summary>'
    +mapEnglish(group.title)+'<span class="course-map-count" dir="ltr">'+result.done+' / '+result.total+'</span></summary>'
    +'<ul class="course-map-topics">'+group.topics.map(topic=>'<li><button type="button" class="course-map-topic" data-map-topic="'+topic.id+'">'
     +mapEnglish(topic.title)+mapStateLabel(status(topic))+'</button></li>').join('')+'</ul>'
    +'<button class="course-map-group-action" type="button" data-map-topic="'+group.id+'">مصادر وأسئلة الموضوع الرئيسي</button></details>';
  }

  function chapterMarkup(chapter){
   const result=tally(chaptersTopics(chapter));
   return '<li class="course-map-stop" id="map-'+chapter.code+'"><span class="course-map-stop-code" lang="en" dir="ltr">'+formatChapterCode(chapter.code)+'</span>'
    +'<details class="course-map-chapter" data-map-branch="'+chapter.code+'"'+(expanded.has(chapter.code)?' open':'')+'><summary>'
    +'<span class="course-map-chapter-name">'+mapEnglish(chapter.title)+'</span><span class="course-map-chapter-progress">'
    +mapStateLabel(result.state)+'<strong dir="ltr">'+result.percent+'%</strong></span></summary>'
    +'<div class="course-map-branch">'+chapter.groups.map(groupMarkup).join('')
    +'<div class="course-map-resources"><a href="'+mapEscape(chapter.links.pdf)+'" target="_blank" rel="noopener">السلايدات</a>'
    +'<a href="'+mapEscape(chapter.links.summary)+'" target="_blank" rel="noopener">ملخص المحاضرة</a>'+chapterTools(chapter.number)+'</div></div></details></li>';
  }

  function draw(target=null){
   const suggested=byId.get(next?.group)?.group
    ??chapters.flatMap(chapter=>chapter.groups).find(group=>group.topics.some(topic=>status(topic)!=='done'));
   const nextMarkup=next?.resume
    ?'<section class="course-map-next"><div><h2>الخطوة التالية</h2><p>'
     +mapEscape(next.resume.title)+'</p></div>'+next.resume.button+'</section>'
    :suggested?'<section class="course-map-next"><div><h2>الخطوة التالية</h2><p>'+mapEnglish(suggested.title)
     +'</p></div><button type="button" class="primary" data-map-next-group="'+suggested.id+'">افتح الموضوع</button></section>':'';
   root.innerHTML='<header class="course-map-header"><div><h1>'+title+'</h1><p class="course-map-legend">'
    +Object.keys(courseMapStates).map(mapStateLabel).join('')+'</p></div><div id="course-map-progress">'+progressMarkup()+'</div></header>'
    +nextMarkup
    +'<nav class="course-map-jumps" aria-label="التنقل في الخريطة">'+codes.map(code=>'<button type="button" data-map-chapter="'+code+'" dir="ltr">'+formatChapterCode(code)+'</button>').join('')
    +'<button type="button" class="course-map-collapse" data-map-collapse>طي الكل</button></nav>'
    +'<ol class="course-map-spine" aria-label="'+title+'">'+chapters.map(chapterMarkup).join('')+'</ol>'
    +footer+'<dialog class="course-map-dialog" aria-labelledby="course-map-topic-title"></dialog>';
   root.querySelector('dialog').addEventListener('close',()=>{
    if(returnTarget?.isConnected)returnTarget.focus({preventScroll:true});
   });
   if(target){
    const control=root.querySelector('[data-map-topic="'+target+'"]');
    openTopic(target,control,true);
   }
  }

  function openTopic(id,control,focusStatus=false){
   const item=byId.get(id);
   if(!item)return;
   selected=item;
   returnTarget=control;
   const {chapter,group,topic}=item;
   const [first,last]=mapPageBounds(topic.pages);
   const linked=courseMapLinks[chapter.code]?.[group.title];
   const state=topic.aggregate?null:status(topic);
   const dialog=root.querySelector('dialog');
   dialog.innerHTML='<div class="course-map-dialog-top"><span>'+mapEnglish(formatChapterCode(chapter.code))+', '+mapEnglish(group.title)+'</span>'
    +'<button type="button" data-map-close aria-label="إغلاق">×</button></div>'
    +'<h2 id="course-map-topic-title">'+mapEnglish(topic.title)+'</h2>'
    +(topic.aggregate?'<p class="muted">يُحسب التقدّم من حالة المفاهيم الفرعية.</p>':'<label class="course-map-status-control">حالة المذاكرة <select data-map-status>'
    +Object.entries(courseMapStates).map(([key,label])=>'<option value="'+key+'"'+(key===state?' selected':'')+'>'+label+'</option>').join('')
    +'</select></label>')+'<div class="course-map-dialog-actions">'
    +'<a class="primary" data-map-read href="'+mapEscape(chapter.links.pdf)+'#page='+first+'" target="_blank" rel="noopener">افتح السلايدات، <bdi dir="ltr">'+first+(first===last?'':'–'+last)+'</bdi></a>'
    +(topic.questions.length?'<button type="button" data-map-practice>'+ (topic.direct?'أسئلة الموضوع':'أسئلة السلايدات')+' (<bdi>'+topic.questions.length+'</bdi>)</button>':'<span class="muted">لا توجد أسئلة مرتبطة بهذه الصفحات</span>')+'</div>'
    +(linked?'<div class="course-map-related"><span>مرتبط بـ</span><button type="button" data-map-related data-map-chapter="'+linked[0]+'">'+mapEnglish(linked[1])+' <bdi dir="ltr">'+formatChapterCode(linked[0])+'</bdi></button></div>':'');
   dialog.showModal();
   dialog.querySelector(focusStatus&&!topic.aggregate?'select':'[data-map-close]').focus();
  }

  function jump(code,groupName){
   const chapter=root.querySelector('#map-'+code+' > details');
   if(!chapter)return;
   chapter.open=true;
   expanded.add(code);
   const group=groupName&&groupsByCode[code].find(item=>item.title===groupName);
   if(group){
    const branch=root.querySelector('[data-map-branch="'+group.id+'"]');
    branch.open=true;
    expanded.add(group.id);
    branch.querySelector('summary').focus();
    branch.scrollIntoView({block:'center'});
   }else{
    chapter.querySelector('summary').focus();
    chapter.scrollIntoView({block:'start'});
   }
  }

  function setStatus(topic,state){
   progress[topic.id]=state;
   save();
  }

  root.addEventListener('toggle',event=>{
   const branch=event.target.dataset.mapBranch;
   if(!branch)return;
   if(event.target.open)expanded.add(branch);
   else expanded.delete(branch);
  },true);
  root.addEventListener('click',event=>{
   const control=event.target.closest('[data-map-topic], [data-map-chapter], [data-map-close], [data-map-read], [data-map-practice], [data-map-collapse], [data-map-next-group]');
   if(!control)return;
   if(control.dataset.mapNextGroup){
    const item=byId.get(control.dataset.mapNextGroup);
    if(item)jump(item.chapter.code,item.group.title);
    return;
   }
   if(control.hasAttribute('data-map-collapse')){
    expanded.clear();
    for(const branch of root.querySelectorAll('details[data-map-branch][open]'))branch.open=false;
    return;
   }
   if(control.dataset.mapTopic)return openTopic(control.dataset.mapTopic,control);
   if(control.hasAttribute('data-map-close'))return root.querySelector('dialog').close();
   if(control.dataset.mapChapter){
    const group=control.hasAttribute('data-map-related')?courseMapLinks[selected.chapter.code]?.[selected.group.title][1]:undefined;
    returnTarget=null;
    root.querySelector('dialog').close();
    return jump(control.dataset.mapChapter,group);
   }
   if(!selected)return;
   const {topic,chapter}=selected;
   if(!topic.aggregate&&status(topic)==='todo')setStatus(topic,'doing');
   if(control.hasAttribute('data-map-practice'))return practice(chapter.number,topic);
   if(topic.aggregate)return;
   // Opening a source changes the map immediately while retaining the dialog.
   root.querySelector('#course-map-progress').innerHTML=progressMarkup();
   root.querySelector('[data-map-topic="'+topic.id+'"] .course-map-state').outerHTML=mapStateLabel(status(topic));
   const chapterProgress=root.querySelector('#map-'+chapter.code+' .course-map-chapter-progress .course-map-state');
   chapterProgress.outerHTML=mapStateLabel(tally(chaptersTopics(chapter)).state);
   root.querySelector('[data-map-status]').value=status(topic);
  });
  root.addEventListener('change',event=>{
   if(event.target.hasAttribute('data-map-status')&&selected&&Object.hasOwn(courseMapStates,event.target.value)){
    setStatus(selected.topic,event.target.value);
    draw(selected.topic.id);
   }
  });
  draw();
  if(requestedGroup){
   const {code,title}=requestedGroup;
   requestedGroup=null;
   jump(code,title);
  }
 }
 function selectGroup(id){
  const code=id.split(':')[0];
  if(!codes.includes(code))return false;
  const group=groupsByCode[code]?.find(item=>item.id===id);
  if(group)requestedGroup={code,title:group.title};
  return Boolean(group);
 }
 return {mount,selectGroup};
}

const sectionFeatures = [
 ['ملخصات المحاضرات', 'summaries'],
 ['التدريب', 'training'],
 ['اختبار تجريبي', 'mock'],
 ['مراجعة الأخطاء', 'review']
];

export function renderChooserFeatures() {
 const features = sectionFeatures.map(([label, kind]) =>
  `<li class="chooser-feature chooser-feature-${kind}"><span class="chooser-feature-dot" aria-hidden="true"></span>${label}</li>`
 ).join('');
 return `<section class="chooser-features" aria-labelledby="chooser-features-title">
  <h2 id="chooser-features-title">داخل كل قسم</h2>
  <ul role="list">${features}</ul>
 </section>`;
}
