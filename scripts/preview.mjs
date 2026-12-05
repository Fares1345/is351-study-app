import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = new Map([
 ['/', ['index.html', 'text/html']],
 ['/styles.css', ['styles.css', 'text/css']],
 ['/theme-preview.js', ['theme-preview.js', 'text/javascript']],
 ['/sand-background.js', ['sand-background.js', 'text/javascript']],
 ['/icon.svg', ['icon.svg', 'image/svg+xml']]
]);

const server = createServer(async (request, response) => {
 if (request.method !== 'GET' && request.method !== 'HEAD') {
  response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  return;
 }
 const file = files.get(new URL(request.url, 'http://127.0.0.1').pathname);
 if (!file) {
  response.writeHead(404).end('Not found');
  return;
 }
 const [name, type] = file;
 const content = await readFile(new URL('../' + name, import.meta.url));
 response.writeHead(200, {
  'Content-Type': type + '; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
 }).end(request.method === 'HEAD' ? undefined : content);
});

server.listen(3510, '127.0.0.1', () => console.log('IS351 theme at http://127.0.0.1:3510/'));
