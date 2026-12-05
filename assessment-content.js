const studyHintEscape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const studyResources=new Map();

export function formatAssessmentTitle(title){
 return String(title??'').replace(/\s+\u00b7\s+/g, ', ');
}

export function readStudyResource(id,file){
 if(!studyResources.has(id)){
  const embedded=document.getElementById(id);
  studyResources.set(id,Promise.resolve().then(async()=>{
   if(embedded)return JSON.parse(embedded.textContent);
   const response=await fetch(file);
   if(!response.ok)throw Error('Missing study resource '+file);
   return response.json();
  }).catch(error=>{
   studyResources.delete(id);
   throw error;
  }));
 }
 return studyResources.get(id);
}

export function renderStudyHint(text){
 if(!text)return '';
 return '<details class="study-hint"><summary>تلميح</summary><p lang="en" dir="ltr">'+studyHintEscape(text)+'</p></details>';
}


document.addEventListener('toggle',event=>{
 const panel=event.target;
 if(panel.isConnected&&panel.matches?.('.study-hint[open]')){
  panel.querySelector('p')?.scrollIntoView({block:'nearest'});
 }
},true);
