export const UPLOADED_DOCUMENT_IDS=Object.freeze(['uploaded-q1','uploaded-quizz2','uploaded-othaim-assignment','uploaded-similar-midterm','is351-midterm-model']);
export function validateUploadedQuizzes(data){
 if(data?.version!==1||data.documents?.length!==5||data.forms?.length!==8||data.questions?.length!==247)throw Error('Invalid uploaded assessment catalogue');
 const docs=new Map(data.documents.map(d=>[d.id,d])),forms=new Map(data.forms.map(f=>[f.id,f])),questions=new Map(data.questions.map(q=>[q.id,q]));
 if(docs.size!==5||forms.size!==8||questions.size!==247||UPLOADED_DOCUMENT_IDS.some(id=>!docs.has(id)))throw Error('Unexpected uploaded assessment');
 for(const d of docs.values())if(d.displayMode!=='pdf_and_interactive'||!/^past-assessments\/(q1-uploaded|quizz-2-uploaded|othaim-assignment|similar-midterm|is351-midterm-model)\.pdf$/.test(d.pdf)||!Number.isInteger(d.pdfPages)||d.pdfPages<1||!d.interactiveFormIds?.length||new Set(d.interactiveFormIds).size!==d.interactiveFormIds.length||d.interactiveFormIds.some(id=>forms.get(id)?.documentId!==d.id))throw Error('Invalid uploaded PDF');
 for(const q of questions.values()){
  const doc=docs.get(q.assessmentId),form=forms.get(q.formId);if(!doc||form?.documentId!==doc.id||!form.questionIds.includes(q.id)||!q.id.startsWith('UQ-')||!q.stem||q.options?.length<2||q.options.length>4||(q.type==='true_false'?q.options.length!==2:q.type!=='mcq'||q.options.length<3)||new Set(q.options.map(o=>o.id)).size!==q.options.length||!q.options.every(o=>/^[a-d]$/.test(o.id)&&o.text)||!q.options.some(o=>o.id===q.correctAnswer)||!Number.isInteger(q.originalQuestionNumber)||q.originalQuestionNumber<1||q.originalQuestionNumber>100)throw Error('Invalid uploaded question');
  for(const s of [q.originalSource,q.keyReference])if(s?.pdf!==doc.pdf||!Number.isInteger(s.page)||s.page<1||s.page>doc.pdfPages)throw Error('Invalid original quiz reference');
  if(q.answerBasis==='slides'){
   if(q.verificationStatus!=='accepted_slide_verified'||![1,2,3,4].includes(q.chapter)||!q.sources?.length||q.sources.some(s=>!/^slides\/CH0[1-4]\.pdf$/.test(s.pdf)||!Number.isInteger(s.page)||s.page<1||s.page>[58,59,47,30][Number(s.pdf.slice(10,11))-1]||!s.quoteOrVisualEvidence))throw Error('Invalid lecture evidence');
  }else if(q.answerBasis!=='provided_key'||q.verificationStatus!=='provided_answer_key'||q.chapter!==0||q.sources?.length!==0)throw Error('Answer-key item must not claim lecture verification');
 }
 for(const f of forms.values())if(!docs.get(f.documentId)?.interactiveFormIds.includes(f.id)||!Number.isInteger(f.questionCount)||f.questionCount<1||f.questionCount>100||f.questionIds?.length!==f.questionCount||new Set(f.questionIds).size!==f.questionCount||f.questionIds.some(id=>questions.get(id)?.formId!==f.id))throw Error('Invalid assessment form');
 for(const d of docs.values())if(d.interactiveQuestionCount!==data.questions.filter(q=>q.assessmentId===d.id).length)throw Error('Invalid document question count');
 return data;
}
export function midtermUploadedCatalogue(data){
 const docId='uploaded-othaim-assignment',extra=new Set(['UQ-OTH-A-041','UQ-OTH-A-069','UQ-OTH-A-070']);
 const keep=q=>q.assessmentId!==docId||(q.answerBasis==='slides'&&[1,2,3,4].includes(q.chapter))||extra.has(q.id);
 const ids=new Set(data.questions.filter(keep).map(q=>q.id)),forms=data.forms.map(f=>f.documentId!==docId?f:{...f,originalQuestionIds:[...f.questionIds],originalQuestionCount:f.questionCount,questionIds:f.questionIds.filter(id=>ids.has(id)),questionCount:f.questionIds.filter(id=>ids.has(id)).length});
 const form=forms.find(f=>f.documentId===docId);
 const scope={
  'UQ-OTH-A-041':data.questions.find(q=>q.id==='UQ-Q1-A-01').relatedSources,
  'UQ-OTH-A-069':[{pdf:'slides/CH01.pdf',page:30,quoteOrVisualEvidence:'A phase gate is held at the end of a phase. Performance and progress are compared to project and business documents, including the project business case, project charter, project management plan, and benefits management plan, to decide whether to continue to the next phase.'}],
  'UQ-OTH-A-070':data.questions.find(q=>q.id==='UQ-OTH-A-079').sources
 };
 return {...data,documents:data.documents.map(d=>d.id!==docId?d:{...d,interactiveQuestionCount:form.questionCount,coveredChapters:[1,2,3,4],midtermChapters:[1,2,3,4],notice:`نسخة تفاعلية للميد فقط: ${form.questionCount} سؤالًا من الفصول 1–4. حُذفت من الحل التفاعلي الأسئلة خارج نطاق الميد، مع بقاء ترقيم الأسئلة وملف PDF الأصلي كاملًا.`}),forms,questions:data.questions.filter(keep).map(q=>scope[q.id]?{...q,scopeSources:scope[q.id]}:q)};
}
export function emptyUploadedProgress(){return {version:1,session:null,history:[]};}
export function restoreUploadedProgress(raw,data){
 if(!raw)return emptyUploadedProgress();if(raw.version!==1||!Array.isArray(raw.history)||raw.history.length>1000)throw Error('Invalid uploaded quiz progress');
 const forms=new Map(data.forms.map(f=>[f.id,f])),qs=new Map(data.questions.map(q=>[q.id,q]));
 const history=raw.history.map(h=>{const f=forms.get(h.formId);if(!f||!Number.isFinite(h.date)||![f.questionCount,f.originalQuestionCount].filter(Number.isInteger).includes(h.total)||!Number.isInteger(h.score)||h.score<0||h.score>h.total)throw Error('Invalid uploaded assessment history');return {formId:h.formId,date:h.date,total:h.total,score:h.score};});
 let session=null;if(raw.session){let s=raw.session;const f=forms.get(s.formId);
  if(f?.originalQuestionIds&&s.ids?.length===f.originalQuestionCount&&new Set(s.ids).size===f.originalQuestionCount&&s.ids.every(id=>f.originalQuestionIds.includes(id))&&Number.isInteger(s.index)&&s.index>=0&&s.index<s.ids.length&&s.answers&&s.order){
   const ids=s.ids.filter(id=>f.questionIds.includes(id)),current=s.ids[s.index],index=ids.includes(current)?ids.indexOf(current):Math.min(s.ids.slice(0,s.index).filter(id=>f.questionIds.includes(id)).length,ids.length-1);
   s={...s,ids,index,answers:Object.fromEntries(Object.entries(s.answers).filter(([id])=>ids.includes(id))),order:Object.fromEntries(ids.map(id=>[id,s.order[id]]))};
  }
  if(!f||s.assessmentId!==f.documentId||s.gradingMode!=='on_finish'||s.ids?.length!==f.questionCount||new Set(s.ids).size!==f.questionCount||s.ids.some(id=>!f.questionIds.includes(id))||!Number.isInteger(s.index)||s.index<0||s.index>=f.questionCount||!s.answers||!s.order||!/^[-a-f0-9]{36}$/i.test(s.statsEventId||''))throw Error('Invalid uploaded assessment session');
  for(const id of s.ids){const q=qs.get(id),order=s.order[id];if(!Array.isArray(order)||order.length!==q.options.length||new Set(order).size!==order.length||order.some(oid=>!q.options.some(o=>o.id===oid)))throw Error('Invalid uploaded option order');}
  if(Object.entries(s.answers).some(([id,answer])=>!s.ids.includes(id)||!qs.get(id).options.some(o=>o.id===answer)))throw Error('Invalid saved uploaded answer');
  session={formId:s.formId,assessmentId:s.assessmentId,gradingMode:'on_finish',ids:[...s.ids],index:s.index,order:Object.fromEntries(s.ids.map(id=>[id,[...s.order[id]]])),answers:{...s.answers},statsEventId:s.statsEventId};
 }return {version:1,session,history};
}
export function gradeUploadedSession(session,data){const qs=new Map(data.questions.map(q=>[q.id,q]));return session.ids.reduce((n,id)=>n+Number(session.answers[id]===qs.get(id).correctAnswer),0);}

export function gradeUploadedMarks(session,data){const f=data.forms.find(f=>f.id===session.formId),qs=new Map(data.questions.map(q=>[q.id,q]));return {earned:session.ids.reduce((n,id)=>n+(session.answers[id]===qs.get(id).correctAnswer?(qs.get(id).points||1):0),0),total:f.maxMarks||f.questionCount};}
