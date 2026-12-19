// From repository root: node lab/ab-ui-check.cjs (Playwright with Chromium).
// Set CHROMIUM_PATH to use a system Chromium. Local fixtures only, no live GAS.
const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu']});
try{
const p=await browser.newPage({viewport:{width:1280,height:900}});
const errors=[],external=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
p.setDefaultTimeout(3000);
await p.route('**/*',route=>{
 const u=new URL(route.request().url()),path=u.pathname.slice(1);
 if(u.host==='test.local'&&['index.html','b-response.js','b-app.js','mode-handoff.js','mode-handoff.css','ab-unified.js','ab-resume.js','b-transport.js','followup.js','lab/one-pass-json-strength-v0.2.md'].includes(path)&&fs.existsSync(path))return route.fulfill({path});
 if(u.host!=='test.local') external.push(u.host);
 return route.abort();
});
let accept=true;
p.on('dialog',d=>accept?d.accept():d.dismiss());
await p.addInitScript(()=>{
 Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{if(window.fail)throw Error();window.copied=s}}});
 document.execCommand=()=>!window.fail;
 localStorage.setItem('job_appeal_prompt_maker_v5_3','{"jobTitle":"preserve"}');
});
await p.goto('https://test.local/index.html?unified=1');
const click=id=>p.click('#'+id),fill=(id,v)=>p.fill('#'+id,v),disabled=id=>p.isDisabled('#'+id),value=id=>p.inputValue('#'+id);
await p.waitForSelector('#abReason');
await fill('jobTitle','テスト職種');await fill('targetCompanyName','架空企業');await fill('jobText','架空の求人原稿です。');
await click('noOfficialWebsite');
await click('modeB');
assert(!await p.isVisible('#workflowStep2'));
await fill('comparison_focus','休日');
await click('modeA');await click('modeB');assert.equal(await value('comparison_focus'),'休日');
await p.evaluate(()=>window.fail=true);
await click('abPrepare');
await p.waitForSelector('#abReceive:visible');
assert(await disabled('modeA'));assert((await value('abPrompt')).includes('休日'));
assert(await p.isVisible('#abPrompt'));
const first=await value('abPrompt');
await p.evaluate(()=>window.fail=false);
await click('abPrepare');await p.waitForSelector('#abFeedback[data-error=false]');
assert.equal(first,await value('abPrompt'));
await fill('abRaw','invalid');await click('abValidate');assert((await p.textContent('#abResult')).includes('停止'));
accept=false;await click('abCancel');assert(await disabled('modeA'));
accept=true;await click('abBack');assert.equal(await value('abRaw'),'');assert.equal(await value('abPrompt'),'');
await click('abPrepare');await p.waitForSelector('#abReceive:visible');
assert.notEqual(first,await value('abPrompt'));await click('abCancel');
await click('modeA');assert.equal(await value('jobTitle'),'テスト職種');
await p.evaluate(()=>window.fail=true);
await click('copyResearchBtn');assert(!await disabled('modeB'));
await p.evaluate(()=>window.fail=false);
await click('copyResearchBtn');assert(await disabled('modeB'));
await p.reload();await p.waitForSelector('#abReason');assert(await disabled('modeB'));
await click('abCancel');assert(!await disabled('modeB'));
await fill('researchJsonInput','random');assert(await disabled('modeB'));
await click('abCancel');await click('modeB');await click('newCaseBtn');assert.equal(await value('comparison_focus'),'');
await click('abPrepare');await p.waitForSelector('#abFeedback[data-error=true]');assert(!await disabled('modeA'));
assert.equal(await p.evaluate(()=>JSON.parse(localStorage.job_appeal_prompt_maker_v5_3).jobTitle),'preserve');
await p.setViewportSize({width:375,height:812});await p.waitForTimeout(300);
assert(await p.evaluate(()=>innerWidth===document.documentElement.scrollWidth));
await fill('targetCompanyName','テスト企業');await fill('jobTitle','テスト求人');await fill('jobUrl','https://example.org/job');
await click('modeA');await click('noOfficialWebsite');await click('copyResearchBtn');assert(!await disabled('modeB'));
await click('modeB');await click('abPrepare');await p.waitForSelector('#abReceive:visible');
assert(await disabled('modeA'));await click('abCancel');
await p.goto('https://test.local/index.html');
assert.equal(await value('jobTitle'),'preserve');
assert.equal(await p.locator('#abReason').count(),0);
assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS');
}finally{await browser.close()}
})()
