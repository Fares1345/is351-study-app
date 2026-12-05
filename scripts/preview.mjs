import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const assets = new Map([
 ['index.html', 'text/html; charset=utf-8'],
 ['styles.css', 'text/css; charset=utf-8'],
 ['icon.svg', 'image/svg+xml'],
 ...[
  'app', 'study-motion', 'assessment-content', 'exam-review', 'course-roadmap',
  'roadmap-content', 'final-app', 'uploaded-quizzes', 'study-kit', 'core',
  'question-levels', 'final-core', 'final-aids', 'sand-background'
 ].map(name => [name + '.js', 'text/javascript; charset=utf-8'])
]);

const live = 'https://is351-vercel.vercel.app/';
const server = createServer(async (request, response) => {
 if (request.method !== 'GET' && request.method !== 'HEAD') {
  response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  return;
 }

 const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
 const name = pathname === '/' ? 'index.html' : pathname.slice(1);
 if (!assets.has(name)) {
  response.writeHead(404).end('Not found');
  return;
 }

 let body = await readFile(new URL('../' + name, import.meta.url), 'utf8');
 if (name === 'index.html') {
  body = body.replace('<script type="module" src="analytics.js"></script>', '');
 } else if (name === 'app.js') {
  for (const exam of ['midterm', 'final']) {
   body = body.replaceAll('href="#' + exam + '"', 'href="' + live + '#' + exam + '"');
  }
 }

 response.writeHead(200, {
  'Content-Type': assets.get(name),
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
 }).end(request.method === 'HEAD' ? undefined : body);
});

server.listen(3510, '127.0.0.1', () => console.log('IS351 preview at http://127.0.0.1:3510/'));
