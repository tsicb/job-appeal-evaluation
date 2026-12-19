'use strict';
// Real browser, all requests intercepted. No production GAS/Pages/Gemini network access.
const {chromium,firefox}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const H=require('../mode-handoff.js'),F=require('../followup.js');
function fixture(){const i={target_company_name:'合成企業',job_title:'合成求人',job_text:'原文\n原文2',work_location:'合成地',employment_type_hint:'正社員',entity_notes:'要確認'};return {schema_version:'1.0',input:i,warnings:['留保'],counts:{analysis:1,strength:1,priority:1,sales:1,story:1,sources:1,coverage:1,unresolved:1,review:0,proposals:1,facts:1},base:{'案件情報':{target_company_name:i.target_company_name,job_title:i.job_title},'貴社原稿分析':[{'No.':'1'}],'貴社の採用競争力・強み分析':{'強み':[{'強み':'合成'}]},'評価サマリー':{'重点提案':[{}]},'商談準備メモ':{'重点別':[{}],'6段階の商談ストーリー':[{}]},'参照ソース':[{'ソースID':'S001','制約・注意':'要確認'}],'調査範囲':[{}],'未確認事項':[{}],'確認メモ':[],'資料の制約':['元JSONではない']}};}
function bFixture(){
 const i={target_company_name:'合成企業',job_title:'合成求人',job_text:'原文\n原文2',work_location:'合成地',employment_type_hint:'正社員',benchmark_mode:'AI選定型',proposal_count:5,proposal_length:100};
 const a={schema_version:'b-json-0.1',variant:'strength',case:{company:i.target_company_name,job:i.job_title,location:i.work_location,employment:i.employment_type_hint,employment_basis:'原稿'},summary:'合成総括',research:{company_status:'未成立',comparison_status:'未成立',benchmark_mode:'AI選定型',checked_date:'不明',limitations:['外部未確認']},sources:[],benchmarks:[],strengths:[{id:'H01',refs:['J'],theme:'合成発見',kind:'訴求機会',finding:'原稿由来',value:'仮説',comparison:{status:'比較未確認',position:'比較未確認',benchmarks:[],reason:'未確認',refs:[]},use:'確認して活用',limit:'未確認',questions:[]}],targets:[],proposals:[],questions:[],sales_story:['1','2','3','4','5','6'],complete:true};
 const meta={...i};delete meta.job_text;
 return {schema_version:'1.0',analysis_route:'B',input:i,base:{'形式':'B帳票由来','資料の制約':['原稿診断は対象外'],'案件情報':meta,'実行条件（保存されている情報のみ）':{report_version:'b-report-1.0',company_identity_confirmed:'false'},'分析結果':a,'確認メモ':{warnings:[],normalized:[]},'読み取り時の参考チェック':[]},warnings:['外部未確認'],counts:{analysis:0,strength:1,priority:0,sales:0,story:6,sources:0,coverage:0,unresolved:1,review:0,proposals:0,facts:0,targets:0,benchmarks:0,questions:0,references:1}};
}


const root=path.resolve(__dirname,'..'),origin=F.ORIGIN,base=origin+F.ROOT,KEY=H.A_KEYS[0],id='i'.repeat(30),token='a'.repeat(32),key='b'.repeat(32);
const fUrl=base+'followup.html?resume='+id+'&token='+token;
const input={targetCompanyName:'合成QA企業',jobTitle:'合成QA求人',workLocation:'架空地域',employmentTypeHint:'非正規（アルバイト・パート・派遣）',jobUrl:'https://example.invalid/job',jobText:'合成原稿\n  改行と余白を維持\n'+('合成の長文テスト。\n'.repeat(800))+'末尾  \n',targetCompanyUrl:'',noOfficialWebsite:true,companyUrls:'https://example.invalid/info',entityNotes:'合成補足',target:'合成対象',proposalCount:'7',textLength:'150',webMode:'broad'};
const memo={schema_version:'1.0',status:'ok',count:1,entries:[{row:4,date:'',kind:'企業回答',text:'合成営業メモ固有文字\n追記'}]};
const response=(route='B',old=false)=>{const d=route==='B'?bFixture():fixture();if(route==='A')d.base['貴社の採用競争力・強み分析']['強み']=[{'分析テーマ':'合成テーマ'}];return {success:true,data:old?d:{...d,sales_memo:memo}};};
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const escJson=v=>JSON.stringify(v).replace(/</g,'\\u003c');
async function isolated(browser,opts={}){
 const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',acceptDownloads:true});
 const posts=[],unexpected=[],errors=[],gemini=[];let reads=0;
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===origin&&u.pathname.startsWith(F.ROOT)&&req.method()==='GET'){
   const rel=decodeURIComponent(u.pathname.slice(F.ROOT.length))||'index.html',file=path.resolve(root,rel);
   if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()){await route.fulfill({status:200,contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});return;}
   await route.fulfill({status:404,body:''});return;
  }
  if(u.hostname==='script.google.com'&&req.method()==='POST'){
   const p=Object.fromEntries(new URLSearchParams(req.postData()||''));posts.push(p.mode||'create');
   if(p.mode==='followup_read'){
    reads++;assert.equal(p.memo_version,'1.0');assert.equal(p.access_key,key);assert.equal(p.spreadsheet_id,id);assert.equal(p.resume_token,token);
    const result=opts.failure&&reads===1?{success:false,error_code:'F_ACCESS_DENIED',message:'合成認証エラー'}:response(opts.route,opts.old);
    const msg={type:'JOB_APPEAL_FOLLOWUP_RESULT',nonce:p.request_nonce,result};
    await route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><script>parent.postMessage('+escJson(msg)+','+JSON.stringify(origin)+');</script>'});return;
   }
   unexpected.push('non-F POST');await route.fulfill({status:403,body:''});return;
  }
  if(u.origin==='https://gemini.google.com'&&u.pathname==='/app'&&!u.search){gemini.push(u.pathname);await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Synthetic Gemini destination</title>QA only'});return;}
  // External CDN/font requests are also blocked. Never continue any network request.
  await route.abort();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const dialogs=[];let accept=true;page.on('dialog',async d=>{dialogs.push(d.message());if(accept)await d.accept();else await d.dismiss();});
 return {context,page,posts,unexpected,errors,gemini,dialogs,setAccept:v=>{accept=v;}};
}
const q=(p,id)=>p.locator('#'+id);
async function waitPath(p,name){await p.waitForURL(u=>u.origin===origin&&u.pathname===F.ROOT+name&&u.search==='');}
async function val(p,id){return q(p,id).inputValue();}
async function state(p){return p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);}
async function setInputs(p,data){await p.evaluate(data=>{for(const [id,v] of Object.entries(data)){const x=document.getElementById(id);if(!x)throw Error('missing input '+id);if(typeof v==='boolean')x.checked=v;else x.value=v;}document.getElementById('jobText').dispatchEvent(new Event('input',{bubbles:true}));},data);await p.waitForTimeout(250);}
async function waitReady(p,id){await p.waitForFunction(id=>{const e=document.getElementById(id);return e&&!e.disabled&&!e.closest('[inert]');},id);}
async function assertValues(p,data){for(const [id,v] of Object.entries(data)){if(typeof v==='boolean')assert.equal(await q(p,id).isChecked(),v,id);else assert.equal(await val(p,id),v,id);}}
async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow');}
async function run(browserType){
 const browser=await browserType.launch({headless:true,executablePath:browserType===chromium?process.env.CHROMIUM_PATH:undefined});const name=browserType.name();let count=0;
 async function t(label,opts,fn){const e=await isolated(browser,opts);try{await fn(e);assert.deepEqual(e.unexpected,[]);assert.deepEqual(e.errors,[]);count++;console.log(name+' PASS '+label);}finally{await e.context.close();}}
 try{
 await t('A/B same-page roundtrip without losing the shared draft',{},async e=>{const p=e.page;await p.goto(base+'index.html');await waitReady(p,'modeB');await setInputs(p,input);const before=await state(p);assert.equal(before.jobText,input.jobText);assert.equal(await q(p,'modeA').getAttribute('aria-current'),'page');
 await q(p,'modeB').click();await assertValues(p,input);assert.equal(await q(p,'modeB').getAttribute('aria-current'),'page');assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),H.KEY),null);assert.equal(e.context.pages().length,1);assert.equal((await state(p)).caseId,before.caseId);
 await q(p,'jobTitle').fill('変更後の合成求人');await q(p,'comparison_focus').fill('比較観点');await q(p,'modeA').click();assert(await q(p,'comparison_focus').isHidden());
 await assertValues(p,{...input,jobTitle:'変更後の合成求人'});assert.equal(p.url(),base+'index.html');assert.equal((await state(p)).caseId,before.caseId);await q(p,'modeB').click();assert.equal(await val(p,'comparison_focus'),'比較観点');assert.deepEqual(e.posts,[]);});
 await t('saved A response preserved at direct B entry; cancel keeps it',{},async e=>{
 const p=e.page;await p.goto(base+'index.html');await waitReady(p,'modeB');await setInputs(p,input);
 await q(p,'researchJsonInput').fill('旧回答');const before=await state(p);
 await p.goto(base+'b.html',{waitUntil:'commit'});await waitPath(p,'index.html');await q(p,'abCancel').waitFor({state:'visible'});
 assert(await q(p,'modeB').isDisabled());e.setAccept(false);await q(p,'abCancel').click();
 assert.equal(await val(p,'researchJsonInput'),'旧回答');assert.equal((await state(p)).caseId,before.caseId);assert.deepEqual(e.posts,[]);});
 await t('pending A prevents mode switch and new case',{},async e=>{const p=e.page;await p.goto(base+'index.html');await waitReady(p,'modeB');await setInputs(p,{...input,jobText:'未確定作成テスト'});await p.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.lastReportResult={indeterminate:true};localStorage.setItem(k,JSON.stringify(d));},KEY);await p.reload();await q(p,'abReason').waitFor({state:'visible'});assert(await q(p,'modeB').isDisabled());assert(await q(p,'newCaseBtn').isDisabled());assert((await q(p,'abReason').innerText()).includes('確認'));assert.equal(await val(p,'jobText'),'未確定作成テスト');assert.deepEqual(e.posts,[]);});
 await t('expired handoff is not applied',{},async e=>{const p=e.page;await p.goto(base+'index.html');const record=H.make('A','B',input,Date.now()-H.TTL-1000);await p.evaluate(({k,record})=>sessionStorage.setItem(k,JSON.stringify(record)),{k:H.KEY,record});await p.goto(base+'b.html?switch=1');await waitPath(p,'b.html');assert.equal(await val(p,'job_title'),'');assert((await q(p,'inputStatus').innerText()).includes('期限'));assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),H.KEY),null);assert.deepEqual(e.posts,[]);});
 await t('legacy analysis entry only A/B',{},async e=>{const p=e.page;await p.goto(base+'analysis.html');assert.equal(await p.locator('a[href="./followup.html"]').count(),0);assert.equal(await p.locator('a[target="_blank"]').count(),0);await p.locator('a[href="./b.html"]').click();await waitPath(p,'index.html');await waitReady(p,'modeB');assert.equal(await q(p,'modeB').getAttribute('aria-current'),'page');assert.equal(e.context.pages().length,1);});
 await t('F auto read and all modes, memo exclusion',{},async e=>{const p=e.page;await p.goto(base+'followup.html');await p.evaluate(({k,key})=>localStorage.setItem(k,JSON.stringify({gasAccessKey:key})),{k:KEY,key});await p.goto(fUrl);await waitPath(p,'followup.html');await q(p,'reportSummary').waitFor({state:'visible'});assert.deepEqual(e.posts,['followup_read']);assert(await q(p,'modeAuto').isChecked());assert(await q(p,'useMemo').isChecked());assert(await q(p,'connection').isHidden());await waitReady(p,'start');
 await q(p,'modeFree').check();assert(await q(p,'start').isDisabled());await q(p,'question').fill('今回の合成相談');await waitReady(p,'start');
 assert(await q(p,'modeReport').isVisible()&&await q(p,'modeLens').isVisible());assert(await q(p,'reportPanel').isHidden()&&await q(p,'lensPanel').isHidden());await q(p,'modeReport').check();assert(await q(p,'reportPanel').isVisible());assert(await q(p,'lensPanel').isHidden());assert(await q(p,'start').isDisabled());await p.locator('#reportChoices input[value="H01"]').check();await waitReady(p,'start');
 await q(p,'modeLens').check();assert(await q(p,'reportPanel').isHidden());assert(await q(p,'lensPanel').isVisible());assert.equal(await p.locator('#lensChoices input[type=radio]').count(),6);assert.equal(await p.locator('#lensChoices small').count(),6);await p.locator('#lensChoices input[value="discover"]').check();await waitReady(p,'start');await q(p,'modeReport').check();assert(await p.locator('#reportChoices input[value="H01"]').isChecked());await q(p,'modeLens').check();assert(await p.locator('#lensChoices input[value="discover"]').isChecked());await p.setViewportSize({width:390,height:844});await noOverflow(p);await q(p,'modeAuto').check();assert.equal(await val(p,'question'),'今回の合成相談');
 await q(p,'useMemo').uncheck();await p.locator('#outputOptions > summary').click();const dl=p.waitForEvent('download');await q(p,'downloadPrompt').click();const download=await dl;assert(download.suggestedFilename().endsWith('.txt'));const prompt=await val(p,'preview');assert(prompt.includes('AIにおまかせ')&&!prompt.includes('合成営業メモ固有文字')&&!prompt.includes('今回の合成相談')&&!prompt.includes(token));assert.deepEqual(e.posts,['followup_read']);await p.setViewportSize({width:390,height:844});await noOverflow(p);});
 await t('F old GAS and explicit retry', {old:true,failure:true,route:'A'},async e=>{const p=e.page;await p.goto(base+'followup.html');await p.evaluate(({k,key})=>localStorage.setItem(k,JSON.stringify({gasAccessKey:key})),{k:KEY,key});await p.goto(fUrl);await p.waitForFunction(()=>document.getElementById('readStatus').textContent.includes('合成認証エラー'));assert(await q(p,'connection').isVisible());const link=p.locator('#connection .key-help-link');assert(await link.isVisible());assert.equal(await link.getAttribute('target'),'_blank');assert.equal(await link.getAttribute('rel'),'noopener noreferrer');await q(p,'loadReport').click();await q(p,'reportSummary').waitFor({state:'visible'});assert(await q(p,'start').isDisabled());await q(p,'ackMemo').check();await waitReady(p,'start');assert.deepEqual(e.posts,['followup_read','followup_read']);});
 await t('B and F key links without stored key',{},async e=>{const p=e.page;await p.goto(base+'b.html',{waitUntil:'commit'});await waitPath(p,'index.html');await waitReady(p,'modeB');await q(p,'settingsBtn').click();const b=p.locator('.settingsPrimary .internalKeyLink');assert(await b.isVisible());const href=await b.getAttribute('href');assert.equal(await b.getAttribute('target'),'_blank');await p.goto(fUrl);await q(p,'connection').waitFor({state:'visible'});const f=p.locator('#connection .key-help-link');assert(await f.isVisible());assert.equal(await f.getAttribute('href'),href);assert.equal(await f.getAttribute('rel'),'noopener noreferrer');assert.deepEqual(e.posts,[]);await p.setViewportSize({width:390,height:844});await noOverflow(p);});
 await t('F actual popup/clipboard or explicit fallback',{},async e=>{const p=e.page;if(name==='chromium')await e.context.grantPermissions(['clipboard-read','clipboard-write'],{origin});await p.goto(base+'followup.html');await p.evaluate(({k,key})=>localStorage.setItem(k,JSON.stringify({gasAccessKey:key})),{k:KEY,key});await p.goto(fUrl);await q(p,'reportSummary').waitFor({state:'visible'});await q(p,'start').click();await p.waitForFunction(()=>/コピーしました|自動コピーできませんでした/.test(document.getElementById('outputStatus').textContent));const prompt=await val(p,'preview'),message=await q(p,'outputStatus').innerText();assert(prompt.includes('合成営業メモ固有文字'));
 if(message.includes('自動コピーできませんでした')){assert(await q(p,'previewDetails').isVisible());assert(await q(p,'preview').isVisible());console.log(name+' clipboard outcome: explicit manual fallback');}
 else{if(name==='chromium')assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),prompt);if(!message.includes('自動で開けなかった')){await p.waitForTimeout(300);assert(e.gemini.length===1);const popup=e.context.pages().find(x=>x!==p);assert(popup);assert.equal(await popup.evaluate(()=>window.opener===null),true);console.log(name+' clipboard outcome: copy and fixed destination');}else console.log(name+' clipboard outcome: copied with popup fallback');}
 assert.deepEqual(e.posts,['followup_read']);});
 await t('F clipboard denial exposes manual copy',{},async e=>{const p=e.page;await e.context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('QA denied');}}});});await p.goto(base+'followup.html');await p.evaluate(({k,key})=>localStorage.setItem(k,JSON.stringify({gasAccessKey:key})),{k:KEY,key});await p.goto(fUrl);await q(p,'reportSummary').waitFor({state:'visible'});await q(p,'start').click();await p.waitForFunction(()=>document.getElementById('outputStatus').textContent.includes('手動コピー'));assert(await q(p,'preview').isVisible());assert.equal(e.gemini.length,0);assert.deepEqual(e.posts,['followup_read']);});
 await t('F preview alias remains compatible',{},async e=>{const p=e.page;await p.goto(base+'followup-preview.html');await p.evaluate(({k,key})=>localStorage.setItem(k,JSON.stringify({gasAccessKey:key})),{k:KEY,key});await p.goto(fUrl.replace('followup.html','followup-preview.html'));await waitPath(p,'followup-preview.html');await q(p,'reportSummary').waitFor({state:'visible'});assert.deepEqual(e.posts,['followup_read']);assert(await q(p,'modeAuto').isChecked());await waitReady(p,'start');});
 console.log('REAL_BROWSER_'+name.toUpperCase()+': '+count+' PASS');
 }finally{await browser.close();}
}
(async()=>{for(const b of [chromium,firefox])await run(b);})().catch(e=>{console.error(e);process.exitCode=1;});
