const {chromium}=require('playwright');
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const {spawn}=require('node:child_process');
process.chdir(path.resolve(__dirname,'..'));
const report={assertions:[],media:[],layouts:[],errors:[],failedResources:[],accessibility:[]};
const pass=s=>{report.assertions.push(s);console.log('PASS',s)};
(async()=>{let server,browser;try{
 let base=process.env.SITE_URL;
 if(!base){server=spawn(process.execPath,['scripts/serve.mjs','--root','dist','--port','0','--base','visualtalk-bench'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 base=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Preview did not start')),10000);server.stdout.once('data',chunk=>{clearTimeout(timeout);const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\/visualtalk-bench\//);match?resolve(match[0]):reject(Error('Missing preview URL'))});server.once('error',reject);server.once('exit',()=>{clearTimeout(timeout);reject(Error('Preview exited'))});});}
 report.base=base;
 browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});const page=await context.newPage();const videos=[];
 page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)report.failedResources.push({url:r.url(),status:r.status()})});page.on('request',r=>{if(r.url().includes('.mp4'))videos.push(r.url())});
 const response=await page.goto(base);assert.equal(response.status(),200);await page.waitForSelector('.video-item');assert.equal(videos.length,0);
 const data=await page.evaluate(()=>window.VisualTalkData);assert.equal(data.references.length,12);
 const decode=()=>page.evaluate(async()=>{await Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()}))});
 await decode();
 pass('Academic page loads under a repository subpath; no video download before selection.');
 for(const domain of ['finance','education_zh','education_en']){
  await page.locator(`[data-domain="${domain}"]`).click();assert.equal(await page.locator('.video-item').count(),4);await decode();
  for(const item of data.references.filter(i=>i.domain===domain)){
   const button=page.locator(`[data-sample="${item.id}"]`);
   const ratio=await button.locator('img').evaluate(i=>{const r=i.getBoundingClientRect();return {shown:r.width/r.height,native:i.naturalWidth/i.naturalHeight}});assert(Math.abs(ratio.shown-ratio.native)<.01);
   await button.click();await page.locator('#example-video').evaluate(v=>{v.muted=true;return v.play()});await page.waitForFunction(()=>document.getElementById('example-video').currentTime>.05);
   const info=await page.locator('#example-video').evaluate(v=>({src:v.getAttribute('src'),width:v.videoWidth,height:v.videoHeight,duration:v.duration,controls:v.controls,error:v.error?.message}));assert.equal(info.src,item.fullVideo);assert.equal(info.width,item.width);assert.equal(info.height,item.height);assert(info.controls&&!info.error);assert(Math.abs(info.duration-item.duration)<.6);
   assert((await page.locator('#dialog-meta').innerText()).includes(item.id));
   await page.locator('#example-video').evaluate(v=>{v.pause();v.currentTime=v.duration/2});await page.waitForFunction(()=>{const v=document.getElementById('example-video');return v.paused&&!v.seeking&&Math.abs(v.currentTime-v.duration/2)<.2});
   report.media.push({sample:item.id,domain,...info,seekVerified:true});
   await page.keyboard.press('Escape');assert(await page.locator('#video-dialog').isHidden());await page.waitForFunction(()=>document.getElementById('example-video').getAttribute('src')===null);assert.equal(await page.evaluate(()=>document.activeElement.dataset.sample),item.id);
  }
 }
 pass('12 original videos play, pause and seek at native resolution; all thumbnails use the full 16:9 frame; close stops playback and restores focus.');
 await page.locator('[data-domain="finance"]').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#domain-education_zh').getAttribute('aria-selected'),'true');await page.keyboard.press('End');assert.equal(await page.locator('#domain-education_en').getAttribute('aria-selected'),'true');await page.keyboard.press('Home');assert.equal(await page.locator('#domain-finance').getAttribute('aria-selected'),'true');
 await page.locator('.video-button').first().click();await page.locator('#video-dialog').click({position:{x:3,y:3}});assert(await page.locator('#video-dialog').isVisible());await page.mouse.click(1,1);assert(await page.locator('#video-dialog').isHidden());
 pass('Domain tabs support arrows/Home/End; clicking dialog padding no longer closes it, while backdrop and Escape still do.');
 const retryURL=new URL(data.references.find(i=>i.domain==='finance').fullVideo,base).href;
 await page.route(retryURL,route=>route.abort());await page.locator('.video-button').first().click();await page.waitForSelector('#video-error:not([hidden])');await page.unroute(retryURL);await page.locator('#retry-video').click();await page.waitForFunction(()=>document.getElementById('example-video').currentTime>.05);assert(await page.locator('#video-error').isHidden());await page.locator('#close-video').click();
 pass('A simulated video network failure shows Retry and recovers when the source is restored.');
 const fields=['speech','visual','consistency','quality','jerk','pointingAccuracy','pointingRate'];
 const rows=page.locator('#results-body tr');assert.equal(await rows.count(),6);for(let i=0;i<6;i++)assert.deepEqual(await rows.nth(i).locator('td').allTextContents(),fields.map(k=>data.results[i][k]==null?'N/A':data.results[i][k].toFixed(2)));
 pass('All six agent rows and all seven quantitative columns match the supplied data, including N/A and 0.00.');
 for(const link of await page.locator('.figure>a').all()){const url=await link.getAttribute('href');assert.equal((await page.request.get(new URL(url,base).href)).status(),200);}
 const range=await page.request.get(retryURL,{headers:{Range:'bytes=0-127'}});assert.equal(range.status(),206);assert.equal((await range.body()).length,128);
 assert.equal(await page.locator('#publication-links a').count(),2);assert.equal(await page.locator('.resource-placeholder').count(),1);
 // Simulate future partial resource configuration only in the test browser; production data stays unchanged.
 await page.route('**/data.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+'\nwindow.VisualTalkData.resources.paper="https://example.org/test-paper";'});});
 await page.reload();assert.equal(await page.locator('#publication-links a').count(),2);assert.equal(await page.locator('.resource-placeholder').count(),1);for(const link of await page.locator('#publication-links a').all())assert.equal(await link.getAttribute('rel'),'noopener noreferrer');assert.equal(await page.locator('#publication-links a').filter({hasText:'Code'}).getAttribute('href'),'https://github.com/LeaddeOpenLab/VisualTalk-Bench-Evaluation');await page.unroute('**/data.js');await page.reload();
 pass('Full-size figure links and byte ranges work; missing public links stay honest placeholders, even after partial configuration.');
 const axePath=process.env.AXE_MODULE;const AxeBuilder=axePath?require(axePath).default:null;
 for(const width of [1440,1024,768,390,360]){
  await page.setViewportSize({width,height:1000});await page.goto(base);await decode();
  const layout=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,sections:[...document.querySelectorAll('section')].map(e=>({id:e.id,top:e.offsetTop,height:e.offsetHeight})),images:[...document.images].map(i=>({src:i.getAttribute('src'),loaded:i.complete&&i.naturalWidth>0}))}));assert(layout.scrollWidth<=width);assert(layout.images.every(i=>i.loaded));
  for(let i=1;i<layout.sections.length;i++)assert(layout.sections[i].top>=layout.sections[i-1].top+layout.sections[i-1].height-1,'Sections overlap');
  if(width<880){const wrap=page.locator('#results .table-wrap');await wrap.focus();await page.keyboard.press('ArrowRight');await page.waitForFunction(()=>document.querySelector('#results .table-wrap').scrollLeft>0);await wrap.evaluate(e=>e.scrollLeft=0);}
  await page.evaluate(()=>{document.activeElement.blur();scrollTo(0,0)});await page.screenshot({path:`qa/final-${width}.png`,fullPage:true});
  if([1440,768,390].includes(width))for(const section of ['motivation','method','results','examples'])await page.locator('#'+section).screenshot({path:`qa/final-${width}-${section}.png`});
  if(AxeBuilder&&[1440,390].includes(width)){const a=(await new AxeBuilder({page}).analyze()).violations;report.accessibility.push({width,mode:'page',violations:a});assert.equal(a.length,0,JSON.stringify(a.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))))}
  if([1440,390].includes(width)){
   await page.locator('.video-button').first().click();await page.locator('#example-video').evaluate(v=>{v.muted=true;return v.play()});await page.waitForFunction(()=>document.getElementById('example-video').currentTime>.05);await page.locator('#example-video').evaluate(v=>v.pause());
   assert(await page.locator('#video-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth));await page.locator('#video-dialog').screenshot({path:`qa/final-${width}-player.png`});
   if(AxeBuilder){const a=(await new AxeBuilder({page}).analyze()).violations;report.accessibility.push({width,mode:'dialog',violations:a});assert.equal(a.length,0,JSON.stringify(a.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))))}
   await page.locator('#close-video').click();
  }
  report.layouts.push(layout);
 }
 pass('Desktop, tablet and phone widths (1440/1024/768/390/360) have no page overflow; tables scroll by keyboard; mobile playback works.');
 if(AxeBuilder)pass('Desktop/mobile pages and video dialogs have no automated accessibility violations.');
 assert(videos.every(url=>url.includes('/videos/reference/')));assert.deepEqual(report.failedResources,[]);assert.deepEqual(report.errors,[]);pass('No missing site resources, comparison-video requests or uncaught JavaScript errors.');
}finally{if(browser)await browser.close();if(server)server.kill();fs.mkdirSync('qa',{recursive:true});fs.writeFileSync('qa/browser-report.json',JSON.stringify(report,null,2))}})().catch(e=>{console.error(e);process.exitCode=1});
