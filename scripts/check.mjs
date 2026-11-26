import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'');
const context={window:{}};vm.runInNewContext(read('data.js'),context);
const d=context.window.VisualTalkData;
const exists=p=>assert(!p.startsWith('/')&&fs.existsSync(path.join(root,p)),`Missing or absolute path: ${p}`);
assert.equal(d.references.length,12);assert.equal(d.results.length,6);
for(const domain of ['finance','education_zh','education_en'])assert.equal(d.references.filter(r=>r.domain===domain).length,4);
for(const r of d.references){exists(r.fullVideo);exists(r.fullPoster);assert(r.topic&&r.subject&&r.sceneId);}
for(const resource of Object.values(d.resources))if(resource?.startsWith('assets/'))exists(resource);
for(const m of JSON.parse(read('scripts/media-checksums.json'))){assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,m.path))).digest('hex'),m.sha256,`Changed source video: ${m.path}`);}
const expected=[
 [98.68,99.51,95.87,80.76,50.27,49.85,95.39],[96.61,97.13,88.08,61.26,52.71,4.63,68.32],
 [96.12,94.36,74.17,67.55,41.86,21.15,82.74],[98.78,99.12,96.13,84.75,52.52,null,0],
 [98.63,96.68,90.76,24.88,57.43,null,0],[99.30,98.20,93.10,70.09,30.87,null,0]
];
d.results.forEach((r,i)=>assert.deepEqual(['speech','visual','consistency','quality','jerk','pointingAccuracy','pointingRate'].map(k=>r[k]),expected[i]));
const html=read('index.html'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size);
for(const [,id] of html.matchAll(/href="#([^"]+)"/g))assert(ids.includes(id),`Broken anchor ${id}`);
for(const [,p] of html.matchAll(/(?:src|href)="((?:assets\/|style\.css|script\.js|data\.js)[^"]*)"/g))exists(p);
for(const [,id] of read('script.js').matchAll(/getElementById\('([^']+)'\)/g))assert(ids.includes(id),`Missing UI target ${id}`);
new vm.Script(read('script.js'));
console.log('PASS: 12 original video hashes, three domains, all media paths, unchanged six-agent results, anchors and script syntax.');
