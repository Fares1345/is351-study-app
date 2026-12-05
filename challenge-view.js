const modename={live:'مباشر',open:'مفتوح'};
const examname={midterm:'الميد',final:'الفاينل'};
const filters={all:'كل الأسئلة',hard:'أكثر الأسئلة خطأً',mine:'أخطائي'};
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const num=new Intl.NumberFormat('ar-SA-u-nu-arab');
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const en=value=>'<bdi lang="en" dir="ltr">'+esc(value)+'</bdi>';
const ar=value=>num.format(value);
const button=(action,label,attrs='',style='')=>'<button type="button" class="'+style+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';

export function timerText(milliseconds){
 const seconds=Math.max(0,Math.ceil(milliseconds/1000));
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function exactTime(ms){
 if(ms===null)return 'لم يبدأ';
 const total=Math.floor(ms/1000);
 return en(Math.floor(total/60)+':'+String(total%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0'));
}
export function inviteAddress(code,exam){
 const url=new URL('challenge.html',location.href);
 url.searchParams.set('exam',exam);
 url.hash=code;
 return url.href;
}
function whatsapp(text,label){
 return '<a class="challenge-button" href="https://wa.me/?text='+encodeURIComponent(text)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
}
function chapters(catalog,exam,checked){
 return (catalog?.[exam]??[]).map(chapter=>'<label><input type="checkbox" name="chapter" value="'+chapter.id+'" '+(checked.includes(chapter.id)?'checked':'')+'>'+en(chapter.title)+'</label>').join('');
}
function creationForm({catalog,form,busy}){
 const {exam,checked,name,size,duration,mode}=form;
 const count=catalog?.[exam]?.filter(chapter=>checked.includes(chapter.id)).reduce((sum,chapter)=>sum+chapter.count,0)??0;
 return '<form id="challenge-create" class="panel challenge-form"><div><h2>أنشئ غرفة</h2><p class="challenge-meta">اضبط التحدي ثم أرسل الدعوة لأصحابك.</p></div>'+
 '<label>اسمك المستعار<input type="text" name="name" value="'+esc(name)+'" required minlength="2" maxlength="28" autocomplete="nickname"></label>'+
 '<label>نوع التحدي<select name="mode"><option value="live" '+(mode==='live'?'selected':'')+'>مباشر</option><option value="open" '+(mode==='open'?'selected':'')+'>مفتوح</option></select></label>'+
 '<p class="challenge-meta">'+(mode==='live'?'يبدأ تلقائيًا عند جاهزية الجميع.':'لكل مشارك مؤقته الخاص. تبقى الغرفة مفتوحة حتى ٢٤ ساعة.')+'</p>'+
 '<fieldset><legend>الفصول المشمولة</legend><div class="challenge-checks">'+chapters(catalog,exam,checked)+'</div></fieldset>'+
 '<div class="challenge-grid"><label>عدد الأسئلة<input type="number" name="size" value="'+size+'" required min="1" max="'+Math.max(1,Math.min(50,count))+'"></label>'+
 '<label>المدة بالدقائق<input type="number" name="duration" value="'+duration+'" required min="1" max="60"></label></div>'+
 '<button class="primary" '+(!catalog||busy||!count?'disabled':'')+'>أنشئ التحدي</button></form>';
}
export function homeView(model){
 const {catalog,form,invite,inviteInfo,inviteError,lastCode,busy,joinName,joinCode}=model;
 const resume=lastCode&&!invite?'<div class="challenge-actions"><a class="challenge-button" href="#'+lastCode+'">ارجع لآخر غرفة، '+en(lastCode)+'</a></div>':'';
 const intro='<header class="challenge-intro"><h1>تحدي الأصدقاء ('+examname[form.exam]+')</h1><p>نافس أصحابك في أسئلة '+examname[form.exam]+'. الإجابات الصحيحة الأسرع تكسب نقاط أكثر.</p>'+resume+'</header>';
 const joinInfo=inviteInfo?'دعوة لتحدي '+examname[inviteInfo.config.exam]+' '+modename[inviteInfo.config.mode]+'، '+ar(inviteInfo.config.size)+' سؤال':'ادخل رمز الغرفة واسمك المستعار.';
 const joinForm='<form id="challenge-join" class="panel challenge-form soft-panel"><div><h2>انضم إلى تحدٍّ</h2><p class="challenge-meta">'+joinInfo+'</p></div>'+
 (inviteError?'<p class="challenge-status" data-error="true">'+esc(inviteError)+'</p>':'')+
 '<label>رمز الغرفة<input type="text" name="code" dir="ltr" value="'+esc(joinCode||invite)+'" required pattern="[a-zA-Z2-9]{8}" maxlength="8" autocomplete="off" spellcheck="false" autocapitalize="characters"></label>'+
 '<label>اسمك المستعار<input type="text" name="name" value="'+esc(joinName)+'" required minlength="2" maxlength="28" autocomplete="nickname"></label>'+
 '<button class="primary" '+(busy?'disabled':'')+'>ادخل الغرفة</button></form>';
 return intro+'<div class="challenge-home">'+(invite?joinForm+creationForm({catalog,form,busy}):creationForm({catalog,form,busy})+joinForm)+'</div>';
}
function playerLine(player,room){
 const isMe=player.id===room.me.id,host=player.id===room.hostId;
 const phase=room.phase;
 let status;
 if(phase==='lobby')status=player.ready?'جاهز':'بانتظار التجهيز';
 else if(player.submitted)status='سلّم';
 else if(player.started)status=ar(player.answered)+' من '+ar(room.config.size)+' سؤال';
 else status='ما بدأ';
 return '<li><strong><bdi>'+esc(player.name)+'</bdi> '+(isMe?'<span class="chall-you">أنت</span> ':'')+(host?'<span class="chall-you">المضيف</span>':'')+'</strong>'+
 '<span class="player-state">'+status+(player.online?'':' (غير متصل)')+'</span></li>';
}
function players(room){
 return '<aside class="panel"><h2>المشاركون <bdi>'+ar(room.players.length)+'</bdi></h2><ul class="challenge-players">'+room.players.map(player=>playerLine(player,room)).join('')+'</ul></aside>';
}
function claim(room){return room.canClaim?button('claim','استلم إدارة الغرفة'):'';}
function onlineLine(model){
 const pending=Object.keys(model.record.pending).length;
 return '<p id="challenge-sync" class="challenge-status" data-error="'+(!model.online)+'">'+(model.online
  ?(pending?'جارٍ حفظ '+ar(pending)+' من الإجابات…':''):pending?'غير متصل. إجاباتك الجديدة محفوظة على هذا الجهاز وبانتظار المزامنة.':'الاتصال منقطع. المؤقت مستمر.')+'</p>';
}
function roomIntro(room){
 return '<header class="challenge-intro challenge-room-code"><div><h1>تحدي الأصدقاء</h1><p>'+examname[room.config.exam]+'، '+modename[room.config.mode]+'، '+ar(room.config.size)+' سؤال، '+ar(room.config.duration)+' دقيقة</p></div></header>';
}
function invitePanel(room){
 return '<div class="challenge-invite"><span class="challenge-meta">رمز الغرفة</span><bdi class="challenge-code" dir="ltr">'+room.code+'</bdi><div class="challenge-actions">'+
 button('copy','انسخ الرابط')+whatsapp('انضم لتحدي '+examname[room.config.exam]+' في IS351. رمز الغرفة '+room.code+'\n'+inviteAddress(room.code,room.config.exam),'مشاركة واتساب')+'</div></div>';
}
function lobby(room,model){
 const host=room.hostId===room.me.id,live=room.config.mode==='live';
 const ready=room.players.filter(player=>player.ready&&player.online).length;
 return roomIntro(room)+'<div class="challenge-room"><section class="panel">'+invitePanel(room)+'<h2>غرفة الانتظار</h2>'+
 '<p class="challenge-meta">'+(live
  ?(room.players.length<2?'يحتاج التحدي لاعبين على الأقل. ':'')+ar(ready)+' من '+ar(room.players.length)+' جاهزون. يبدأ التحدي لما الكل يجهز.'
  :host?'تقدر تفتح التحدي من هنا.':'بانتظار صاحب الغرفة يفتح التحدي.')+'</p>'+
 '<div class="challenge-actions">'+(host&&!live?button('start','افتح التحدي','','primary'):'')+
 (live?button('ready',room.me.ready?'جاهز (إلغاء)':'أنا جاهز','aria-pressed="'+room.me.ready+'"',room.me.ready?'':'primary'):'')+
 claim(room)+button('leave','غادر الغرفة')+'</div>'+onlineLine(model)+'</section>'+players(room)+'</div>';
}
function answerFeedback(value){
 if(!value)return '';
 return '<div class="challenge-feedback" data-feedback="'+(value.matched?'right':'wrong')+'" role="status"><strong>'+
 (value.matched?'إجابة صحيحة':'إجابة خاطئة')+'</strong><span>'+ar(value.points)+' نقطة، '+en((value.milliseconds/1000).toFixed(1))+' ث</span></div>';
}
function personalResult(room){
 const result=room.me.result;
 if(!result)return '';
 const speed=room.rules==='speed',finishedAll=room.me.questionIndex===room.config.size-1;
 return '<div class="challenge-personal">'+(speed&&finishedAll?answerFeedback(room.me.feedback):'')+
 '<div class="challenge-personal-stats">'+(speed?'<div><strong>'+ar(room.me.points)+'</strong><span>نقاطك</span></div>':'')+
 '<div><strong>'+ar(result.score)+' من '+ar(room.config.size)+'</strong><span>إجابات صحيحة</span></div>'+
 '<div><strong>'+exactTime(result.elapsed)+'</strong><span>الوقت المستغرق</span></div></div></div>';
}
function waitView(room,model){
 const countdown=room.phase==='countdown',finishedMyAttempt=room.me.submittedAt!==null,host=room.me.id===room.hostId;
 const open=room.config.mode==='open';
 const title=countdown?'يبدأ التحدي بعد':finishedMyAttempt?'سلّمت إجاباتك':open?'غرفة التحدي مفتوحة':'يتم تحميل أسئلة التحدي';
 const ended=new Intl.DateTimeFormat('ar-SA',{dateStyle:'medium',timeStyle:'short',calendar:'gregory'});
 const copy=countdown?'كل المشاركين يبدأون مع بعض.':finishedMyAttempt?'بتظهر النتائج والمراجعة الجماعية بعد ما ينتهي التحدي للجميع.':
   open?(room.canBegin?'مؤقتك يبدأ لما تضغط «ابدأ محاولتي».':'انتهى وقت بدء محاولات جديدة.'):'انتظر لحظة أثناء جلب الأسئلة.';
 return roomIntro(room)+'<div class="challenge-room"><section class="panel '+(countdown?'challenge-countdown challenge-entrance':'')+'">'+
 '<h2>'+title+'</h2>'+
 (countdown?'<strong dir="ltr" id="challenge-countdown">'+Math.max(0,Math.ceil((room.startsAt-model.time)/1000))+'</strong>':'')+
 (finishedMyAttempt?personalResult(room):'')+'<p class="challenge-meta">'+copy+'</p>'+
 (open?'<p class="challenge-meta">إغلاق التحدي '+esc(ended.format(room.endsAt))+'</p>':'')+'<div class="challenge-actions">'+
 (open&&room.canBegin?button('begin','ابدأ محاولتي','','primary'):'')+
 (open&&host&&!room.registrationClosed?button('close','أغلق الانضمام'):'')+claim(room)+'</div>'+
 (open&&!room.registrationClosed?invitePanel(room):'')+onlineLine(model)+'</section>'+players(room)+'</div>';
}
function figure(item){
 return item.figure?'<figure><img src="'+esc(item.figure.src)+'" alt="'+esc(item.figure.alt)+'" width="680"></figure>':'';
}
function speedPlay(room,model){
 const question=model.speedQuestion,me=room.me;
 const saved=me.answers[question.id],pending=model.record.pending[question.id];
 const selected=saved??pending,feedback=me.feedback;
 return roomIntro(room)+'<div class="challenge-playing"><section class="panel challenge-question"><div class="challenge-questionbar">'+
 '<span class="challenge-meta">السؤال '+ar(me.questionIndex+1)+' من '+ar(room.config.size)+'</span>'+
 '<span dir="ltr" class="challenge-timer" id="challenge-timer" data-urgent="false" aria-label="الوقت المتبقي">'+timerText(me.deadline-model.time)+'</span></div>'+
 '<div dir="ltr" lang="en">'+(question.context?'<aside class="challenge-context">'+esc(question.context)+'</aside>':'')+
 '<h2 tabindex="-1" id="challenge-question-title">'+esc(question.stem)+'</h2>'+figure(question)+
 '<div class="challenge-options" aria-label="Answer choices">'+question.options.map((option,i)=>{
 const picked=selected?.option===option.id;
 const outcome=picked&&feedback?(feedback.matched?'right':'wrong'):'';
 return button('answer','<span class="challenge-letter">'+letters[i]+'</span><span>'+esc(option.text)+'</span>',
 'data-option="'+option.id+'" aria-pressed="'+picked+'" data-outcome="'+outcome+'" '+(selected?'disabled':''),'challenge-option');
 }).join('')+'</div></div>'+
 answerFeedback(feedback)+onlineLine(model)+
 '<div class="challenge-actions">'+(feedback?button('next-speed','السؤال التالي','','primary'):'')+'</div></section>'+
 '<div><aside class="panel"><div class="challenge-points"><strong>'+ar(me.points)+'</strong><span>نقاطك</span></div>'+
 '<p class="challenge-meta">كل إجابة صحيحة تكسب ٥٠٠ نقطة، ومع السرعة توصل إلى ١٬٠٠٠.</p></aside>'+
 '<div class="challenge-review">'+players(room)+'</div></div></div>';
}
function play(room,model){
 const {deck,index,record}=model;
 const question=deck[index],mine={...room.me.answers,...record.pending};
 const selected=mine[question.id]?.option;
 return roomIntro(room)+'<div class="challenge-playing"><section class="panel challenge-question"><div class="challenge-questionbar">'+
 '<span class="challenge-meta">السؤال '+ar(index+1)+' من '+ar(deck.length)+'</span>'+
 '<span dir="ltr" class="challenge-timer" id="challenge-timer" data-urgent="false" aria-label="الوقت المتبقي">'+timerText(room.me.deadline-model.time)+'</span></div>'+
 '<div dir="ltr" lang="en">'+(question.context?'<aside class="challenge-context">'+esc(question.context)+'</aside>':'')+
 '<h2 tabindex="-1" id="challenge-question-title">'+esc(question.stem)+'</h2>'+figure(question)+
 '<div class="challenge-options" aria-label="Answer choices">'+question.options.map((option,i)=>button('answer','<span class="challenge-letter">'+letters[i]+'</span><span>'+esc(option.text)+'</span>',
 'data-option="'+option.id+'" aria-pressed="'+(selected===option.id)+'"','challenge-option')).join('')+'</div></div>'+
 onlineLine(model)+'<div class="challenge-actions">'+button('previous','السابق',index===0?'disabled':'')+
 button('next','التالي',index+1===deck.length?'disabled':'','primary')+'</div></section>'+
 '<div><aside class="panel"><h2>تنقّل بين الأسئلة</h2><p class="challenge-meta">أجبت عن '+ar(Object.keys(mine).length)+' من '+ar(deck.length)+'</p>'+
 '<nav class="challenge-qnav" aria-label="أرقام الأسئلة">'+deck.map((item,i)=>button('jump',ar(i+1),
 'data-index="'+i+'" aria-label="السؤال '+ar(i+1)+'" aria-current="'+(i===index)+'" data-answered="'+Boolean(mine[item.id])+'" data-pending="'+Boolean(record.pending[item.id])+'"')).join('')+'</nav>'+
 '<div class="challenge-submit">'+button('submit','سلّم الاختبار')+'</div></aside><div class="challenge-review">'+players(room)+'</div></div></div>';
}
function podium(leaders,speed){
 const winners=leaders.filter(row=>row.elapsed!==null).slice(0,3);
 if(!winners.length)return '';
 return '<div class="challenge-podium" aria-label="منصة التتويج">'+winners.map(player=>
 '<div class="challenge-winner"><span class="challenge-rank">'+ar(player.rank)+'</span><strong><bdi>'+esc(player.name)+'</bdi></strong><span>'+
 (speed?ar(player.points)+' نقطة':ar(player.score)+' صحيحة')+'</span></div>').join('')+'</div>';
}
function reviewView(room,model){
 const total=room.players.length;
 const items=room.review.map((question,index)=>({...question,index}));
 const shown=model.filter==='mine'?items.filter(item=>item.selected!==item.correct):model.filter==='hard'?items.filter(item=>item.wrongCount>0).sort((a,b)=>b.wrongCount-a.wrongCount):items;
 const percentage=count=>ar(Math.round(count*100/total))+'٪';
 return '<section class="challenge-review"><h2>المراجعة الجماعية</h2><p class="challenge-meta">النسب من إجمالي المشاركين، وتشمل الأسئلة المتروكة.</p>'+
 '<div class="challenge-filter" aria-label="تصفية المراجعة">'+Object.entries(filters).map(([id,name])=>button('filter',name,
 'data-filter="'+id+'" aria-pressed="'+(id===model.filter)+'"')).join('')+'</div>'+
 (shown.length?'<div class="challenge-review-list">'+shown.map(item=>{
  const answer=item.options.find(option=>option.id===item.correct);
  const your=item.options.find(option=>option.id===item.selected);
  return '<details data-review="'+item.index+'"><summary><bdi>'+ar(item.index+1)+'.</bdi> '+en(item.stem)+
   '<span class="challenge-meta">'+percentage(item.correctCount)+' صحيحة، '+percentage(item.wrongCount)+' خاطئة، '+percentage(item.unanswered)+' بلا إجابة</span></summary>'+
   '<div class="review-body" dir="ltr" lang="en">'+(item.context?'<p>'+esc(item.context)+'</p>':'')+figure(item)+
   '<p><strong>Correct answer</strong>: '+esc(answer.text)+'</p><p data-mistake="'+(item.selected!==item.correct)+'"><strong>Your answer</strong>: '+esc(your?.text??'Unanswered')+
   '</p><p>'+esc(item.explanation)+'</p></div></details>';
 }).join('')+'</div>':'<p class="challenge-meta">'+(model.filter==='mine'?'ما عندك أخطاء في هذا التحدي.':'ما فيه إجابات خاطئة في هذا التحدي.')+'</p>')+'</section>';
}
function results(room,model){
 if(!room.leaders)return roomIntro(room)+'<section class="panel"><h2>نتيجتك</h2>'+personalResult(room)+'<p role="status">جارٍ تحميل ترتيب المشاركين…</p>'+onlineLine(model)+'</section>';
 const mine=room.leaders.find(row=>row.id===room.me.id);
 const speed=room.rules==='speed';
 const message='نتيجتي في تحدي الأصدقاء IS351: '+(speed?mine.points+' نقطة، ':'')+mine.score+'/'+room.config.size+'، المركز '+mine.rank+'، '+(mine.elapsed===null?'لم أبدأ':timerText(mine.elapsed));
 const rematch=room.nextCode
  ?'<a class="challenge-button" data-next-room href="#'+room.nextCode+'">ادخل التحدي الجديد، '+en(room.nextCode)+'</a>'
  :room.hostId===room.me.id?button('rematch','أعد بنفس الأسئلة','data-kind="same"')+button('rematch','تحدٍّ بأسئلة جديدة','data-kind="new"'):claim(room);
 return '<header class="challenge-result-head"><div><h1>النتائج</h1><p class="challenge-meta">'+examname[room.config.exam]+'، '+ar(room.config.size)+' سؤال</p></div>'+
 '<div class="challenge-actions">'+button('copy-result','انسخ نتيجتك','data-text="'+esc(message)+'"')+whatsapp(message,'شارك النتيجة')+'</div></header>'+
 '<section class="panel"><h2>نتيجتك</h2>'+personalResult(room)+'</section><section class="panel challenge-ranking"><h2>ترتيب المشاركين</h2><div class="'+(model.celebrate?'challenge-entrance':'')+'">'+podium(room.leaders,speed)+'</div>'+
 '<table class="challenge-results-table"><thead><tr><th scope="col">المركز</th><th scope="col">الاسم</th>'+(speed?'<th scope="col">النقاط</th>':'')+'<th scope="col">الدرجة</th><th scope="col">الوقت</th></tr></thead><tbody>'+
 room.leaders.map(row=>'<tr data-me="'+(row.id===room.me.id)+'"><td>'+ar(row.rank)+'</td><td><bdi>'+esc(row.name)+'</bdi></td>'+
 (speed?'<td>'+ar(row.points)+'</td>':'')+'<td>'+en(row.score+'/'+room.config.size)+'</td><td>'+exactTime(row.elapsed)+'</td></tr>').join('')+
 '</tbody></table><div class="challenge-actions">'+rematch+'</div></section>'+reviewView(room,model);
}
export function roomScreen(model){
 const {room,deck,speedQuestion}=model;
 if(room.phase==='finished')return results(room,model);
 if(room.phase==='lobby')return lobby(room,model);
 if(room.phase==='active'&&room.me.startedAt!==null&&room.me.submittedAt===null){
  if(room.rules==='speed'&&speedQuestion)return speedPlay(room,model);
  if(deck?.length)return play(room,model);
 }
 return waitView(room,model);
}
