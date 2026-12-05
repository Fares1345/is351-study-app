import {readFile} from 'node:fs/promises';
import {createChallengeHandler} from '../server/challenge-handler.mjs';

const banks=JSON.parse(await readFile(new URL('../server/challenge-questions.json',import.meta.url),'utf8'));
export default createChallengeHandler({banks});
