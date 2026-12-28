// Opens the game in Chromium for play.cjs. Needs Playwright: npm i playwright && npx playwright install chromium
// Set LIBS to a folder holding three@0.187.0/ to run without a network.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const ROOT = __dirname, LIBS = process.env.LIBS;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png" };
exports.open = async (url, { port, viewport = { width: 1280, height: 720 }, touch = false } = {}) => {
  const server = http.createServer((q, r) => {
    let f = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html';
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, ok));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport, deviceScaleFactor: +process.env.SCALE || 1, hasTouch: touch, isMobile: touch }), errors = [], missing = [];
  if (LIBS) await context.route(u => !u.href.startsWith('http://localhost'), r => {
    const u = r.request().url(), m = u.match(/^https:\/\/cdn\.jsdelivr\.net\/npm\/(three@[\d.]+\/[^?]+)$/), f = m && path.join(LIBS, m[1]);
    if (f && fs.existsSync(f)) return r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    missing.push(u); return r.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push('console: ' + m.text()));
  await page.goto(`http://localhost:${port}/${url}`);
  return { page, context, errors, missing, close: async () => { await browser.close(); server.close(); } };
};
