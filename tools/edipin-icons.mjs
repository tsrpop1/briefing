// Publisher-side build only. Never runs on a reader's phone.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const path = name => resolve(root, name);
const changes = new Map();
const read = name => changes.get(name) ?? readFileSync(path(name));
const string = name => read(name).toString('utf8');
const put = (name, data) => changes.set(name, Buffer.from(data));
const args = process.argv.slice(2);
assert(args.length === 1, 'node tools/edipin-icons.mjs --check | <square.png>');
const image = (input, ...options) => execFileSync('magick', ['png:-', ...options], {input, maxBuffer: 32*1024*1024});
const size = buf => {
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'PNG required');
  const width = buf.readUInt32BE(16);
  assert.equal(width, buf.readUInt32BE(20), 'Square PNG required');
  return width;
};
const pixels = buf => image(buf, '-colorspace', 'sRGB', '-depth', '8', 'rgba:-');
const pages = ['index.html', 'archive/index.html', ...readdirSync(path('archive'))
  .filter(f => /^\d{4}-\d\d-\d\d\.html$/.test(f)).map(f => 'archive/' + f)];
const js = 'edipin-controls-v3.js';
const alias = n => 'icon-' + n + '.png';
const manifest = 'manifest.json';
function inspect() {
  const app = JSON.parse(string(manifest));
  for (const key of ['id', 'scope', 'start_url']) assert.equal(app[key], '/', key);
  const current = {};
  for (const n of [192, 512]) {
    const matches = app.icons.filter(x => x.sizes === n+'x'+n && x.type === 'image/png');
    assert.equal(matches.length, 1);
    const src = matches[0].src;
    assert.match(src, new RegExp('^/edipin-([a-z0-9]+)-'+n+'\\.png$'));
    current[n] = src;
    assert(read(src.slice(1)).equals(read(alias(n))), 'Out of sync: '+src);
  }
  assert.equal(current[192].slice(0,-7), current[512].slice(0,-7));
  current[180] = current[192] === '/edipin-lens-192.png' ? '/apple-touch-icon.png' : current[192].replace(/192\.png$/, '180.png');
  for (const n of [180,192,256,512]) assert.equal(size(read(alias(n))), n);
  for (const f of ['apple-touch-icon.png', current[180].slice(1)]) assert(read(f).equals(read(alias(180))), f);
  for (const f of pages) {
    const html = string(f);
    for (const [rel, href] of [['manifest','/manifest.json'],['icon',current[192]],['apple-touch-icon',current[180]]]) {
      const links = html.match(new RegExp('<link rel="'+rel+'"[^>]*>', 'g')) || [];
      assert(links.length === 1 && links[0].includes('href="'+href+'"'), f+' '+rel);
    }
  }
  assert(string(js).includes('src="'+current[192]+'"'), js);
  return current;
}
function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, 'Expected exactly one '+before);
  return source.replace(before, after);
}
function build(master, current) {
  const n = size(master);
  assert(n >= 512 && n <= 4096, 'Use a 512–4096 px square PNG');
  const resize = (buf, to) => image(buf, '-colorspace','sRGB','-resize',String(to)+'x'+to,'-strip','png32:-');
  const icon = resize(master, 512);
  const rgba = pixels(icon);
  assert.equal(rgba.length, 512*512*4);
  if (rgba.equals(pixels(read(alias(512))))) return;
  const rev = createHash('sha256').update(rgba).digest('hex').slice(0,16);
  const next = {};
  for (const s of [512,256,192,180]) {
    const buf = s === 512 ? icon : resize(icon, s);
    put(alias(s), buf);
    if (s === 256) continue;
    const name = 'edipin-'+rev+'-'+s+'.png';
    next[s] = '/'+name;
    if (existsSync(path(name))) assert(pixels(read(name)).equals(pixels(buf)), 'Version conflict: '+name);
    put(name, buf);
    if (s === 180) put('apple-touch-icon.png', buf);
  }
  put('favicon.ico', image(icon, '-define','icon:auto-resize=48,32,16','ico:-'));
  let json = string(manifest);
  for (const s of [192,512]) json = replaceOnce(json, '"'+current[s]+'"', '"'+next[s]+'"');
  put(manifest, json);
  for (const f of pages) {
    let html = string(f);
    for (const s of [180,192]) html = replaceOnce(html, 'href="'+current[s]+'"', 'href="'+next[s]+'"');
    html = html.replace(/(\/edipin-controls-v3\.js\?v=[a-zA-Z0-9._-]+)(?:&amp;icons=[a-f0-9]+)?"/g, '$1&amp;icons='+rev+'"');
    put(f, html);
  }
  put(js, replaceOnce(string(js), 'src="'+current[192]+'"', 'src="'+next[192]+'"'));
}
const current = inspect();
if (args[0] !== '--check') build(readFileSync(args[0]), current);
const checked = inspect();
for (const [name, data] of changes) writeFileSync(path(name), data);
console.log('Icons OK', checked[192], checked[512], pages.length, 'pages,', changes.size, 'files written');
