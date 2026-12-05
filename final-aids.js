import {finalSourceFor} from './final-core.js';

export function finalValidateKit(kit,qs,scope){
 if(kit?.exam!=='final'||kit.version!==1||!Array.isArray(kit.flashcards)||!kit.flashcards.length||kit.formulas?.length!==2||kit.summaries?.length!==7||!kit.documents?.length)throw Error('Invalid final study aids');
 const normalize=text=>text.toLowerCase().replace(/[^a-z0-9]/g,'');
 const english=text=>typeof text==='string'&&/[a-z]/i.test(text)&&!/\p{Script=Arabic}/u.test(text);
 const questionStems=new Set(qs.flatMap(q=>[q.stem,q.originalSource?.stem,...(q.alsoIn??[]).map(source=>source.stem)]).filter(Boolean).map(normalize));
 const cardIds=new Set(),cardPrompts=new Set(),covered=new Set();
 for(const c of kit.flashcards){
  const lecture=scope.lecturesMetadata.find(item=>item.lecture===c.chapter);
  const prompt=english(c.front)?normalize(c.front):'';
  if(!lecture||!/^FS-L\d{2}-[a-z0-9-]+$/.test(c.id)||!c.id.startsWith('FS-L'+String(c.chapter).padStart(2,'0')+'-')||
     cardIds.has(c.id)||!prompt||questionStems.has(prompt)||cardPrompts.has(prompt)||
     'sourceQuestionId' in c||'options' in c||!Array.isArray(c.answer)||c.answer.length<2||c.answer.length>3||
     !c.answer.every(english)||!english(c.explanationEn)||!Array.isArray(c.sources)||!c.sources.length||
     c.verificationStatus!=='accepted_slide_verified')throw Error('Invalid independent flashcard '+c.id);
  const pages=new Set();
  for(const source of c.sources){
   const meta=lecture.pages.find(page=>page.page===source?.page);
   if(!meta||meta.kind==='midterm_recap_excluded'||source.pdf!==lecture.pdf||pages.has(source.page)||
      !['text','visual'].includes(source.evidenceType)||!english(source.quoteOrVisualEvidence))throw Error('Invalid flashcard source '+c.id);
   pages.add(source.page);
  }
  cardIds.add(c.id);cardPrompts.add(prompt);covered.add(c.chapter);
 }
 if(scope.lectures.some(chapter=>!covered.has(chapter)))throw Error('Missing final flashcard lecture');
 for(const [i,f]of kit.formulas.entries()){const c=i===0?7:8,page=i===0?9:22;if(f.chapter!==c||f.source?.pdf!==`slides/final/L0${c}.pdf`||f.source.page!==page||!f.source.quoteOrVisualEvidence||f.operation!==(i===0?'channels':'emv'))throw Error('Unsupported final equation');}
 for(const [i,s]of kit.summaries.entries()){if(s.chapter!==i+5||s.pdf!==`summaries/final/IS351-Final-L${String(i+5).padStart(2,'0')}-Summary.pdf`||!s.pages||!s.sha256||s.sourcePages.some(p=>!Number.isInteger(p)||p<1||p>scope.lecturesMetadata[i].pdfPages))throw Error('Invalid final summary');}
 if(kit.combinedSummary?.pdf!=='summaries/final/IS351-Final-Lectures-5-11-Summary.pdf')throw Error('Invalid combined summary');
 if(kit.combinedSummary.englishGuide){
  const validGuide=(summary,sourcePageCount)=>{
   const g=summary.englishGuide;
   return g?.pdf===summary.pdf.replace(/\.pdf$/,'-Visual.pdf')&&
    Number.isInteger(g.pages)&&g.pages>0&&g.sourcePageCount===sourcePageCount&&/^[a-f0-9]{64}$/.test(g.sha256);
  };
  const total=scope.lecturesMetadata.reduce((sum,lecture)=>sum+lecture.pdfPages,0);
  if(!validGuide(kit.combinedSummary,total)||kit.summaries.some((s,i)=>!validGuide(s,scope.lecturesMetadata[i].pdfPages)))throw Error('Invalid English study guide');
 }
 const archivedIds=new Set();
 for(const d of kit.documents){
  if(!/^past-assessments\/[\w.-]+\.pdf$/.test(d.pdf)||!d.questionIds.length)throw Error('Invalid final archive');
  const linked=qs.filter(q=>q.sourceKind==='past'&&finalSourceFor(q,d.pdf));
  if(JSON.stringify(d.questionIds)!==JSON.stringify(linked.map(q=>q.id)))throw Error('Out of scope final archive');
  for(const q of linked)archivedIds.add(q.id);
 }
 if(qs.some(q=>q.sourceKind==='past'&&!archivedIds.has(q.id)))throw Error('Missing final archive source');
 return kit;
}
export function finalCardPool(cards,chapter='',mode='all',marks={}){return cards.filter(c=>(!chapter||c.chapter===Number(chapter))&&(mode==='all'||mode==='new'&&!marks[c.id]||mode==='review'&&marks[c.id]==='review'||mode==='known'&&marks[c.id]==='known'));}
export function finalCalculate(id,values){const n=k=>{if(values[k]===undefined||String(values[k]).trim()==='')throw Error('Complete all inputs');const v=Number(values[k]);if(!Number.isFinite(v))throw Error('Use finite numbers');return v;};if(id==='F-LAW-CHANNELS'){const count=n('N');if(!Number.isInteger(count)||count<1||count>10000)throw Error('N must be a whole number from 1 to 10000');return count*(count-1)/2;}if(id==='F-LAW-EMV'){const p=n('P'),impact=n('I');if(p<0||p>1||Math.abs(impact)>1e12)throw Error('P must be between 0 and 1');return p*impact;}throw Error('Unknown final equation');}

const slideStopWords=new Set('about after also and apply are before being both can could during each either example find from has have including into its may more most other over should some such than that the their them then these they this those through used using what when where which while who will with would'.split(' '));
const slideWordBreaks={
 scopeof:'scope of',threator:'threat or',protectthe:'protect the',orchoosing:'or choosing',
 prototypedevelopment:'prototype development',howapplicable:'how applicable',guidelineswill:'guidelines will',
 rolesand:'roles and',disagreementsas:'disagreements as',completethe:'complete the',listof:'list of',
 activitiesand:'activities and',fromthe:'from the',inthe:'in the',needsof:'needs of',
 planfor:'plan for',planforproject:'plan for project',planto:'plan to',reactionsto:'reactions to',
 betweenthe:'between the',detailsabout:'details about',individualrisks:'individual risks',
 organizationand:'organization and',projectand:'project and',anddocumenting:'and documenting',
 peopleand:'people and',levelof:'level of',individualand:'individual and',groupsthat:'groups that',
 outcomesof:'outcomes of',adaptto:'adapt to',processof:'process of',approachto:'approach to',
 processis:'process is',planningand:'planning and',workperformance:'work performance',
 ofthe:'of the',isthe:'is the',withthe:'with the',typesof:'types of',
 accurateand:'accurate and',auditsare:'audits are',categorizingstakeholders:'categorizing stakeholders',
 clearand:'clear and',codesthe:'codes the',communicationsthat:'communications that',comparesthe:'compares the',
 defectsand:'defects and',deliverablesto:'deliverables to',dispositionof:'disposition of',
 emotionsof:'emotions of',estimatorto:'estimator to',howproject:'how project',identifythe:'identify the',
 impactas:'impact as',influencethe:'influence the',inspectionsare:'inspections are',metricsfor:'metrics for',
 ouchiand:'Ouchi and',previouslyand:'previously and',proactiveprocess:'proactive process',
 probabilityof:'probability of',processesduring:'processes during',processesmanaging:'processes managing',
 reactiveprocess:'reactive process',rejectedchange:'rejected change',reportsand:'reports and',
 requirementsand:'requirements and',restand:'rest and',standardsfor:'standards for',strategiesand:'strategies and',
 theproject:'the project',togetherthe:'together the',transmissionof:'transmission of',verifythe:'verify the'
};
const slideJoinedWords=new RegExp('\\b('+Object.keys(slideWordBreaks).join('|')+')\\b','gi');

function slideBlocks(raw){
 const blocks=[];
 for(const line of raw.split(/\r?\n/)){
  const text=line.trim();
  if(!text||/^(?:inputs?|outputs?|tools *& *techniques(?: \(Cont\.\))?|notes):$/i.test(text)||/^Explicit knowledge Tacit knowledge$/i.test(text)||/\bSlide\s+\d+\s*$/i.test(text)||/\(Cont\.\)\s*$/i.test(text))continue;
  const marker=text.match(/^(?:n(?:\s+|(?=[A-Z]))|[•§▪●]\s*|(\d+[.)])\s*)/);
  const content=text.replace(/^(?:n(?:\s+|(?=[A-Z]))|[•§▪●]\s*)/,'');
  if(marker||!blocks.length||/[:?]$/.test(blocks.at(-1)))blocks.push(content);
  else blocks[blocks.length-1]+=' '+content;
 }
 return blocks.map(block=>block
  .replace(/[\u064B-\u065F]/g,'')
  .replace(slideJoinedWords,word=>{
   const spaced=slideWordBreaks[word.toLowerCase()];
   return /^[A-Z]/.test(word)?spaced[0].toUpperCase()+spaced.slice(1):spaced;
  })
  .replace(/([,:;])(?=[A-Za-z])/g,'$1 ')
  .replace(/ +([,.;:])/g,'$1')
  .replace(/([A-Za-z])\(/g,'$1 (')
  .replace(/\s+/g,' ')
  .trim())
  .filter(Boolean)
  .flatMap(block=>block.length>360?block.split(/(?<=[.!?])\s+(?=[A-Z])/):[block]);
}

function slideTerms(text){
 return new Set((text.toLowerCase().match(/[a-z]{3,}/g)||[])
  .filter(word=>!slideStopWords.has(word))
  .map(word=>word.replace(/s$/,'')));
}

export function finalSlideExcerpt(raw,answer,reason='',kind='text'){
 const blocks=slideBlocks(raw);
 if(kind==='visual'||blocks.length<2)return blocks;
 const answerTerms=slideTerms(answer),reasonTerms=slideTerms(reason);
 const ranked=blocks.map((block,index)=>{
  const terms=slideTerms(block);
  const matches=(keys)=>[...keys].filter(word=>terms.has(word)).length;
  const matchCount=matches(answerTerms)*3+matches(reasonTerms);
  const score=/^\d+[.)]/.test(block)&&block.length<75?matchCount/2:matchCount;
  return {block,index,score};
 }).sort((a,b)=>b.score-a.score||a.index-b.index);
 const first=ranked[0],second=ranked[1];
 const excerpt=[first];
 if(second.score>=Math.max(2,first.score/3)&&first.block.length+second.block.length<=420)excerpt.push(second);
 return excerpt.sort((a,b)=>a.index-b.index).map(item=>item.block);
}
