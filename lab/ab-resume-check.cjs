// Run from repository root with Playwright. No requests leave the browser.
const {chromium,firefox}=require('playwright'), assert=require('node:assert/strict');
(async()=>{
 const browser=await (process.env.AB_BROWSER==='firefox'?firefox.launch():chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu']}));
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const errors=[],unexpected=[];
  const base='https://tsicb.github.io/';
  const root=base+'job-appeal-evaluation/';
  const assets=['index.html','b.html','b-page.js','b-response.js','b-app.js','mode-handoff.js','mode-handoff.css','ab-unified.js','ab-resume.js','b-transport.js','followup.js','lab/one-pass-json-strength-v0.2.md'];
  await context.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname.replace(/^\/job-appeal-evaluation\//,'')||"index.html";
    if(url.origin+'/'===base && assets.includes(file))return route.fulfill({path:file});
    if(url.origin+'/'!==base||!['b-page.css','favicon.png','favicon-32x32.png','apple-touch-icon.png'].includes(file))unexpected.push(url.host);
    return route.abort();
  });
  const p=await context.newPage();
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  let approve=true;
  p.on('dialog',d=>approve?d.accept():d.dismiss());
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
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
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
  const token='T'.repeat(32),query='?resume='+'s'.repeat(36)+'&token='+token;
  const a={target_company_name:'架空A社',job_title:'事務',job_text:'原稿A\n  本文',no_official_website:true,additional_company_urls:['https://example.org/1','https://example.org/2']};
  const b={target_company_name:'架空B社',job_title:'販売',job_text:'原稿B',job_url:'',work_location:'川崎',employment_type_hint:'正社員',
    target_company_url:'',no_official_website:true,additional_company_urls:'',entity_notes:'補足',target_persona:'未経験',
    benchmark_mode:'併用型',designated_benchmarks:'架空C社',comparison_focus:'休日',web_research_mode:'一般Webを広く調査',
    research_date:'2026-10-09',proposal_count:10,proposal_length:150};
  const goto=async path=>{
    await p.goto(root+path,{waitUntil:'commit'});
    await p.waitForSelector('#abResume:visible');
    assert(!p.url().includes(token));
    assert(!await p.evaluate(t=>(JSON.stringify(localStorage)+JSON.stringify(sessionStorage)).includes(t),token));
  };
  const value=id=>p.inputValue('#'+id);
  const aReply=async data=>p.evaluate(data=>{
    const req=polls.shift();if(req.mode!=='resume')throw Error('wrong A mode');
    window[req.callback]({success:true,data});
  },data);
  const bReply=async(input,wrong=false)=>p.evaluate(({input,wrong})=>{
    const f=posts.at(-1);
    if(f.mode!=='b_resume')throw Error('wrong B mode');
    const frame=document.querySelector('iframe[name^="jae_b_frame_"]');
    window.dispatchEvent(new MessageEvent('message',{origin:'https://script.google.com',source:frame.contentWindow,
      data:{type:'JOB_APPEAL_FOLLOWUP_RESULT',nonce:wrong?'bad':f.request_nonce,result:{success:true,
        data:{analysis_route:'B',report_version:'b-report-1.0',schema_version:'b-resume-1.0',input}}}}));
  },{input,wrong});
  const free=async route=>{
    assert(!await disabled('modeA'));assert(!await disabled('modeB'));
    assert.equal(await p.getAttribute('#mode'+route,'aria-current'),'page');
  };
  await goto(query);
  assert(await disabled('modeB'));await aReply(a);await free('A');
  assert.equal(await value('companyUrls'),a.additional_company_urls.join('\n'));
  assert.equal(await value('jobText'),a.job_text);
  await click('copyResearchBtn');assert(await disabled('modeB'));
  await click('abCancel');await click('modeB');await click('abPrepare');
  await p.waitForSelector('#abReceive:visible');assert((await value('abPrompt')).includes('架空A社'));
  await click('abCancel');await click('modeA');await fill('researchJsonInput','旧回答');
  await goto('index.html'+query);
  await aReply({});assert.equal(await value('researchJsonInput'),'旧回答');
  await click('abResumeRead');approve=false;await aReply({...a,job_title:'置換'});approve=true;
  assert.equal(await value('jobTitle'),'事務');assert.equal(await value('researchJsonInput'),'旧回答');
  await goto('b.html'+query);
  await click('abResumeRead');await fill('gasAccessKey','x'.repeat(28));await click('verifyGasConnectionBtn');
  await auth('3.13.0');await click('settingsCloseBtn');await click('abResumeRead');
  await bReply(b,true);assert(await disabled('modeB'));assert.equal(await value('jobTitle'),'事務');
  await bReply({...b,proposal_count:6});assert.equal(await value('researchJsonInput'),'旧回答');
  await click('abResumeRead');await bReply(b);await free('B');
  assert.equal(await value('researchJsonInput'),'');
  assert.equal(await value('proposalCount'),'10');assert.equal(await value('textLength'),'150');
  assert.equal(await value('webMode'),'broad');assert.equal(await value('comparison_focus'),'休日');
  assert.equal(await value('research_date'),b.research_date);
  await click('abPrepare');await p.waitForSelector('#abReceive:visible');assert((await value('abPrompt')).includes('架空B社'));
  await click('abBack');await click('modeA');await click('copyResearchBtn');
  assert(await disabled('modeB'));assert((await p.evaluate(()=>copied)).includes('架空B社'));
  await goto('index.html'+query);await aReply(a);await free('A');
  assert.equal(await value('comparison_focus'),'');assert.equal(await value('proposalCount'),'5');
  assert.equal(await value('webMode'),'balanced');assert.equal(await value('jsonInput'),'');
  await goto('index.html'+query+'&token=other');assert.equal(await value('jobTitle'),'事務');
  assert(!await p.isVisible('#abResumeRead'));assert.equal(await count(),0);
  await goto('index.html'+query);
  await p.evaluate(()=>window.late=window[polls[0].callback]);await click('abResumeDismiss');
  await p.evaluate(data=>late({success:true,data}),{...a,job_title:'遅延'});assert.equal(await value('jobTitle'),'事務');
  await goto('index.html'+query);
  await p.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:KEY,storageArea:localStorage})));
  await aReply({...a,job_title:'上書き禁止'});assert.equal(await value('jobTitle'),'事務');
  assert(await p.isVisible('#abStale'));
  await p.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem(KEY));
    d.lastReportResult={indeterminate:true,success:false};
    localStorage.setItem(KEY,JSON.stringify(d));
  });
  await goto('index.html'+query);
  assert(await disabled('newCaseBtn'));assert(!await p.isVisible('#abResumeRead'));
  assert.equal(await p.evaluate(()=>polls.filter(q=>q.mode==='resume').length),0);
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('PASS A/A A/B B/B B/A, settings, failure, retry, cancellation, invalid nonce and link, late callback');
 }finally{await browser.close();}
})()
