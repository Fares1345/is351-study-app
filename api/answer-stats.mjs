import {readFile} from 'node:fs/promises';
import {createStatsHandler} from '../server/answer-stats.mjs';
const bank=JSON.parse(await readFile(new URL('../content/questions_verified.json',import.meta.url),'utf8'));
const history=JSON.parse(await readFile(new URL('../content/questions_history_only.json',import.meta.url),'utf8')).map(q=>({...q,archived:true}));
const uploaded=JSON.parse(await readFile(new URL('../content/uploaded_quizzes.json',import.meta.url),'utf8')).questions.map(q=>({...q,sources:[...q.sources,q.keyReference]}));
const mock=JSON.parse(await readFile(new URL('../content/mock_questions.json',import.meta.url),'utf8')).midterm.map(q=>({...q,practiceOnly:true,assessmentTitle:'اختبار تجريبي'}));
export default createStatsHandler({bank:[...bank,...history,...uploaded,...mock]});
