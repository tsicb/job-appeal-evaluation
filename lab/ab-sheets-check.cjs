// Run from repository root with Playwright. No requests leave the browser.
const {chromium,firefox}=require('playwright'), assert=require('node:assert/strict');
(async()=>{
 const browser=await (process.env.AB_BROWSER==='firefox'?firefox.launch():chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu']}));
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const errors=[],unexpected=[];
  const base='https://tsicb.github.io/';
  const assets=['index.html','b-response.js','b-app.js','mode-handoff.js','mode-handoff.css','ab-unified.js','ab-resume.js','b-transport.js','followup.js','lab/one-pass-json-strength-v0.2.md'];
  await context.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname.slice(1);
    if(url.origin+'/'===base && assets.includes(file))return route.fulfill({path:file});
    if(url.origin+'/'!==base||!['favicon.png','favicon-32x32.png','apple-touch-icon.png'].includes(file))unexpected.push(url.host);
    return route.abort();
  });
  const p=await context.newPage();
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{
    const delay=window.setTimeout.bind(window);
    window.setTimeout=(fn,ms,...args)=>delay(fn,ms===1200?50:ms,...args);
    window.posts=[];
    window.polls=[];
    HTMLFormElement.prototype.submit=function(){posts.push(Object.fromEntries(new FormData(this)))};
    window.open=()=>({document:{write(){},close(){}}});
    const append=document.head?.appendChild||Node.prototype.appendChild;
    Node.prototype.appendChild=function(node){
      if(node.tagName==='SCRIPT'&&node.src.startsWith('https://script.google.com/')){
        polls.push(Object.fromEntries(new URL(node.src).searchParams));return node;
      }
      return append.call(this,node);
    };
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}});
  });
  const click=id=>p.click('#'+id),fill=(id,v)=>p.fill('#'+id,v),disabled=id=>p.isDisabled('#'+id);
  const count=()=>p.evaluate(()=>posts.length);
  const poll=async(result,field)=>{
    await p.waitForFunction(()=>polls.length>0);
    await p.evaluate(({result,field})=>{
      const q=polls.shift();
      window[q.callback]({[field]:q[field],status:'complete',result});
    },{result,field});
  };
  const auth=async version=>poll({success:true,authenticated:true,web_app_enabled:true,app_version:version},'auth_id');
  await p.goto(base+'index.html');
  await p.waitForSelector('#abReason');
  await click('settingsBtn');
  await fill('gasAccessKey','x'.repeat(30));await click('verifyGasConnectionBtn');
  await auth('3.13.0');await click('settingsCloseBtn');
  assert.equal(await p.evaluate(()=>connectionBaseState().state),'ready');
  await click('modeB');await click('modeA');await click('modeB');
  assert.equal(await count(),1);
  await fill('jobTitle','テスト求人');await fill('targetCompanyName','架空企業');await fill('jobText','架空原稿');
  await click('abPrepare');await p.waitForSelector('#abReceive:visible');
  const id=(await p.inputValue('#abPrompt')).match(/case-b-[a-f0-9]{32}/)[0];
  const raw=JSON.stringify({schema_version:'b-json-0.1',variant:'strength',case_id:id,complete:true,summary:'テスト',
    case:{company:'別表記',job:'テスト求人',location:'東京',employment:'正社員',employment_basis:'原稿'},
    research:{company_status:'未成立',comparison_status:'未成立',benchmark_mode:'AI選定型',checked_date:'2026-12-19',limitations:['テスト']},
    sales_story:['一','二','三','四','五','六'],sources:[],benchmarks:[],strengths:[],targets:[],proposals:[],questions:[]});
  await fill('abRaw',raw);await click('abValidate');
  assert(await disabled('abCreate'));
  assert(await p.isVisible('#abCompany'),await p.textContent('#abResult'));
  await click('abCompany');await click('abCreate');
  assert(await disabled('abCreate'));assert(await disabled('newCaseBtn'));assert(await disabled('abBack'));
  const post=await p.evaluate(()=>posts[1]);
  assert.equal(post.mode,'b_create');assert(!post.payload);
  assert.equal(post.access_key,'x'.repeat(30));
  const payload=JSON.parse(post.b_payload);assert.equal(payload.case_id,id);
  assert(!post.b_payload.includes(post.access_key));
  assert(!await p.evaluate(()=>JSON.stringify(sessionStorage).includes('別表記')));
  const sheet='a'.repeat(30);
  const result={success:true,analysis_route:'B',request_id:payload.request_id,case_id:id,
    schema_version:'b-request-1.0',report_version:'b-report-1.0',app_version:'3.13.0',
    spreadsheet_id:sheet,spreadsheet_url:'https://docs.google.com/spreadsheets/d/'+sheet+'/edit',spreadsheet_name:'検証用'};
  await poll({...result,success:false,error_code:'INTERNAL'},'request_id');
  assert(await disabled('newCaseBtn'));await click('abLookup');await poll(result,'request_id');
  assert.equal(await p.textContent('#abReport a'),'検証用');assert.equal(await count(),2);
  await click('abBack');await click('modeA');
  await click('modeB');await click('abPrepare');await p.waitForSelector('#abReceive:visible');
  const next=(await p.inputValue('#abPrompt')).match(/case-b-[a-f0-9]{32}/)[0];
  await fill('abRaw',raw.replace(id,next));await click('abValidate');await click('abCompany');await click('abCreate');
  const pending=await p.evaluate(()=>JSON.parse(posts.at(-1).b_payload));
  await p.reload();await p.waitForSelector('#abLookup:visible');
  assert(await disabled('modeA'));assert(await disabled('newCaseBtn'));
  assert.equal(await p.inputValue('#abRaw'),'');
  await auth('3.13.0');
  await click('abLookup');await poll({...result,request_id:pending.request_id,case_id:next},'request_id');
  assert.equal(await p.textContent('#abReport a'),'検証用');
  assert.equal(await count(),1);
  await click('abBack');await click('modeA');
  await click('settingsBtn');await fill('gasAccessKey','y'.repeat(28));
  assert.notEqual(await p.evaluate(()=>connectionBaseState().state),'ready');
  await click('verifyGasConnectionBtn');await auth('0.0.0');
  assert.equal(await p.evaluate(()=>connectionBaseState().state),'problem');
  await click('verifyGasConnectionBtn');await auth('3.13.0');await click('settingsCloseBtn');
  // Feed a synthetic post-validation object to A's existing send path.
  await p.evaluate(()=>{lastValidation={errors:[],warnings:[],data:{},metrics:{rows:1,proposals:1,sources:1}};updateFinalView(lastValidation);});
  await click('createSheetsBtn');
  const a=await p.evaluate(()=>posts.at(-1));
  assert.equal(JSON.parse(a.payload).schema_version,'2.0');assert(!a.b_payload);
  assert.equal(a.access_key,'y'.repeat(28));assert(await disabled('newCaseBtn'));
  await p.evaluate(()=>handleGasCallbackTimeout());assert(await disabled('modeB'));
  await click('createSheetsBtn');
  assert.equal(JSON.parse((await p.evaluate(()=>posts.at(-1))).payload).request_id,JSON.parse(a.payload).request_id);
  await p.evaluate(()=>handleGasResult({request_id:gasRequestId,success:true,spreadsheet_url:'https://docs.google.com/spreadsheets/d/aaaaaaaaaaaaaaaaaaaa/edit'}));
  assert(!await disabled('newCaseBtn'));await click('abCancel');
  assert(!await disabled('modeB'));assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('PASS shared auth, B confirmation / lookup / reload, key rotation, version gate, A retry and completion');
 }finally{await browser.close();}
})()
