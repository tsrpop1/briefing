// Work only in an isolated copy. No network, deployment, push or browser calls.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, cpSync, rmSync, readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const root = fileURLToPath(new URL('../', import.meta.url));
const cwd = mkdtempSync(join(tmpdir(),'edipin-icons-'));
const run = arg => execFileSync(process.execPath,['tools/edipin-icons.mjs',arg],{cwd,encoding:'utf8',stdio:'pipe'});
const read = f => readFileSync(join(cwd,f));
const app = () => JSON.parse(read('manifest.json'));
try {
  const pages = ['index.html','archive/index.html',...readdirSync(join(root,'archive')).filter(f=>/^\d{4}-\d\d-\d\d\.html$/.test(f)).map(f=>'archive/'+f)];
  for (const f of [...pages,'manifest.json','edipin-controls-v3.js','tools/edipin-icons.mjs',
    ...readdirSync(root).filter(f=>f.endsWith('.png') || f==='favicon.ico')]) cpSync(join(root,f),join(cwd,f));
  const original = app();
  const body = f => read(f).toString().split('<body').at(-1).replace(/(edipin-controls-v3\.js\?v=[a-zA-Z0-9._-]+)&amp;icons=[0-9a-f]{16}"/g, '$1"');
  const bodies = pages.map(body);
  const master = read('icon-512.png');
  assert.match(run('--check'), / 0 files written/);
  assert.match(run('icon-512.png'), / 0 files written/);
  assert.throws(()=>run('icon-192.png'));
  assert.deepEqual(app(), original);
  // An existing, differently sized icon serves as the test fixture.
  execFileSync('magick',['icon-192.png','-resize','512x512','fixture.png'],{cwd});
  run('fixture.png');
  const changed = app();
  assert.equal(changed.icons.length, original.icons.length);
  for (const [i, item] of original.icons.entries()) {
    assert.notEqual(changed.icons[i].src,item.src);
    assert(read(item.src.slice(1)).length);
    item.src = changed.icons[i].src;
  }
  assert.deepEqual(changed,original);
  assert.deepEqual(pages.map(body),bodies);
  assert.deepEqual(execFileSync('magick',['identify','-format','%w ','favicon.ico'],{cwd,encoding:'utf8'}).trim(),'48 32 16');
  assert.match(run('fixture.png'), / 0 files written/);
  writeFileSync(join(cwd,'original.png'),master);
  run('original.png');
  run('--check');
  assert.deepEqual(pages.map(body),bodies);
  writeFileSync(join(cwd,'icon-192.png'),master);
  assert.throws(()=>run('--check'));
  console.log('Icon change, repeat, rollback, article bodies, identity, bad input and stale alias OK');
} finally {
  rmSync(cwd,{recursive:true,force:true});
}
