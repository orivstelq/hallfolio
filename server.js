import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? '8079');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('PORT must be from 1024 to 65535.');
const expectedHost = host + ':' + port;
const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
const assets = new Map();
for (const name of ['index.html', 'styles.css', 'app.js', 'dom.js', 'editor.js', 'map.js', 'plan.js', 'route.js', 'sample.js']) {
  const type = mime[name.split('.').at(-1)] + '; charset=utf-8';
  assets.set('/' + name, { body: await readFile(new URL('./public/' + name, import.meta.url)), type });
}
assets.set('/', assets.get('/index.html'));
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
createServer((request, response) => {
  response.setHeader('Content-Security-Policy', policy);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Cache-Control', 'no-store');
  if (request.headers.host !== expectedHost) return response.writeHead(421).end();
  if (request.method !== 'GET' && request.method !== 'HEAD') return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  const asset = assets.get(request.url.split('?')[0]);
  if (!asset) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': asset.type, 'Content-Length': asset.body.length });
  response.end(request.method === 'HEAD' ? undefined : asset.body);
}).listen(port, host, () => console.log('Hallfolio is available at http://' + expectedHost));
