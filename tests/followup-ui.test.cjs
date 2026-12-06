'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),F=require('../followup.js');
const tpl=fs.readFileSync('lab/followup-analysis-v1.0.md','utf8'),a=fs.readFileSync('index.html','utf8'),origin=F.ORIGIN,root=F.ROOT,id='i'.repeat(30),token='a'.repeat(32),key='b'.repeat(32),nonce='c'.repeat(32),link=origin+root+'?resume='+id+'&token='+token;
function fixture(){const i={target_company_name:'合成企業',job_title:'合成求人',job_text:'原文\n原文2',work_location:'合成地',employment_type_hint:'正社員',entity_notes:'要確認'};return {schema_version:'1.0',input:i,warnings:['留保'],counts:{analysis:1,strength:1,priority:1,sales:1,story:1,sources:1,coverage:1,unresolved:1,review:0,proposals:1,facts:1},base:{'案件情報':{target_company_name:i.target_company_name,job_title:i.job_title},'貴社原稿分析':[{'No.':'1'}],'貴社の採用競争力・強み分析':{'強み':[{'強み':'合成'}]},'評価サマリー':{'重点提案':[{}]},'商談準備メモ':{'重点別':[{}],'6段階の商談ストーリー':[{}]},'参照ソース':[{'ソースID':'S001','制約・注意':'要確認'}],'調査範囲':[{}],'未確認事項':[{}],'確認メモ':[],'資料の制約':['元JSONではない']}};}
let count=0;function t(name,fn){try{fn();count++;}catch(e){throw Error(name+': '+e.message);}}
t('old link',()=>assert.deepEqual(F.parseLink(link),{id,token}));
t('B resume link also opens F',()=>assert.deepEqual(F.parseLink(origin+root+'b.html?resume='+id+'&token='+token),{id,token}));
t('new link',()=>assert.deepEqual(F.parseLink(origin+root+'followup.html?resume='+id+'&token='+token),{id,token}));
for(const l of [link.replace(origin,'https://example.invalid'),link.replace(root,'/other/'),link+'&token='+token,link+'&x=1',link.replace(token,'x'),link+'#fragment',link.replace('?resume=','?resume=x%20'),link.replace('https:','http:')])t('reject URL',()=>assert.throws(()=>F.parseLink(l)));
t('endpoint',()=>assert.match(F.endpointFromA(a),/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/));
t('endpoint fail closed',()=>assert.throws(()=>F.endpointFromA('const GAS_WEB_APP_URL="https://example.invalid"')));
t('stored key only read',()=>assert.equal(F.storedKey({getItem:k=>{assert.equal(k,F.A_KEY);return JSON.stringify({gasAccessKey:key,jobText:'private',gasWebAppUrl:'https://evil.invalid'});}}),key));
t('invalid storage',()=>assert.equal(F.storedKey({getItem:()=>'{'}),''));
t('POST fields',()=>{const p=F.requestFields({id,token},key,nonce);assert.deepEqual(Object.keys(p).sort(),['access_key','callback_origin','mode','request_nonce','resume_token','spreadsheet_id']);assert.equal(p.mode,'followup_read');assert.equal(p.callback_origin,origin);});
t('missing key',()=>assert.throws(()=>F.requestFields({id,token},'',nonce)));
const frame={};frame.parent=frame;const inner={parent:frame},other={};other.parent=other;
const pending={frame,nonce},e={origin:'https://abc-script.googleusercontent.com',source:inner,data:{type:'JOB_APPEAL_FOLLOWUP_RESULT',nonce,result:{success:true,data:fixture()}}};
t('nested source',()=>assert.equal(F.acceptMessage(e,pending),true));
t('direct source',()=>assert.equal(F.acceptMessage({...e,source:frame},pending),true));
for(const x of [{...e,origin:'https://evil.invalid'},{...e,origin:'https://abc-script.googleusercontent.com.evil.invalid'},{...e,origin:'https://arbitrary.googleusercontent.com'},{...e,source:other},{...e,source:null},{...e,data:{...e.data,nonce:'wrong'}},{...e,data:{...e.data,type:'JOB_APPEAL_GAS_RESULT'}}])t('reject message',()=>assert.equal(F.acceptMessage(x,pending),false));
t('stale message',()=>assert.equal(F.acceptMessage(e,null),false));
t('data accepted',()=>assert.equal(F.validateData(fixture()).counts.analysis,1));
for(const mutate of [d=>d.schema_version='2.0',d=>d.input.job_text='',d=>d.counts.sources=2,d=>d.base['案件情報'].target_company_name='different',d=>d.base['貴社原稿分析']=null])t('reject response',()=>{const d=fixture();mutate(d);assert.throws(()=>F.validateData(d));});
t('F prompt unchanged',()=>{const d=fixture(),special='$& '+String.fromCharCode(36)+'{X} </script>',text=F.buildPrompt(tpl,d,special,'条件維持',false);assert.equal(text.split('\n## 案件情報・入力資料\n')[0],F.instructionPrefix(tpl));assert.ok(text.includes('Web調査：なし'));assert.ok(text.includes(d.input.job_text));assert.ok(text.includes(special));assert.ok(text.includes('要確認'));assert.ok(!text.includes(token)&&!text.includes(key)&&!text.includes(id));});
t('web option',()=>assert.ok(F.buildPrompt(tpl,fixture(),'相談','',true).includes('Web調査：必要に応じて可')));
t('empty question',()=>assert.throws(()=>F.buildPrompt(tpl,fixture(),'  ','',true)));
t('template mismatch',()=>assert.throws(()=>F.instructionPrefix('bad')));
t('UI DOM and no persistence',()=>{const h=fs.readFileSync('tests/fixtures/followup-v1.0.html','utf8'),s=fs.readFileSync('followup-page.js','utf8');new vm.Script(s);const ids=Array.from(h.matchAll(/id="([^"]+)"/g),m=>m[1]);assert.equal(new Set(ids).size,ids.length);for(const m of s.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);assert.ok(!/localStorage\s*\.\s*(setItem|removeItem|clear)|sessionStorage|innerHTML|document\.write|eval\(/.test(s));assert.ok(h.includes('content="no-referrer"'));});

function bFixture(){
 const i={target_company_name:'合成企業',job_title:'合成求人',job_text:'原文\n原文2',work_location:'合成地',employment_type_hint:'正社員',benchmark_mode:'AI選定型',proposal_count:5,proposal_length:100};
 const a={schema_version:'b-json-0.1',variant:'strength',case:{company:i.target_company_name,job:i.job_title,location:i.work_location,employment:i.employment_type_hint,employment_basis:'原稿'},summary:'合成総括',research:{company_status:'未成立',comparison_status:'未成立',benchmark_mode:'AI選定型',checked_date:'不明',limitations:['外部未確認']},sources:[],benchmarks:[],strengths:[{id:'H01',refs:['J'],theme:'合成発見',kind:'訴求機会',finding:'原稿由来',value:'仮説',comparison:{status:'比較未確認',position:'比較未確認',benchmarks:[],reason:'未確認',refs:[]},use:'確認して活用',limit:'未確認',questions:[]}],targets:[],proposals:[],questions:[],sales_story:['1','2','3','4','5','6'],complete:true};
 const meta={...i};delete meta.job_text;
 return {schema_version:'1.0',analysis_route:'B',input:i,base:{'形式':'B帳票由来','資料の制約':['原稿診断は対象外'],'案件情報':meta,'実行条件（保存されている情報のみ）':{report_version:'b-report-1.0',company_identity_confirmed:'false'},'分析結果':a,'確認メモ':{warnings:[],normalized:[]},'読み取り時の参考チェック':[]},warnings:['外部未確認'],counts:{analysis:0,strength:1,priority:0,sales:0,story:6,sources:0,coverage:0,unresolved:1,review:0,proposals:0,facts:0,targets:0,benchmarks:0,questions:0,references:1}};
}
t('B accepted with no diagnosis',()=>assert.equal(F.validateData(bFixture()).counts.analysis,0));
t('B prompt same fixed prefix and original J',()=>{const d=bFixture(),p=F.buildPrompt(tpl,d,'深掘り','追加なし',false);assert(p.startsWith(F.instructionPrefix(tpl)));assert(p.includes(d.input.job_text)&&p.includes('B（企業強み集中型）')&&p.includes('H01')&&p.includes('網羅原稿診断は対象外'));assert(!p.includes('f-b-validation'));});
for(const mutate of [d=>d.analysis_route='C',d=>d.counts.analysis=64,d=>d.counts.references=99,d=>d.base['分析結果'].strengths[0].refs=['S999'],d=>d.base['分析結果'].strengths[0].refs=[],d=>d.base['確認メモ'].resume_token='SECRET',d=>d.input.request_id='SECRET',d=>d.base['案件情報'].job_title='異なる求人',d=>d.base['分析結果'].case.company='別表記',d=>d.input.job_text=''])t('B rejects mismatch or internal metadata',()=>{const d=bFixture();mutate(d);assert.throws(()=>F.validateData(d));});
t('B confirmed company difference',()=>{const d=bFixture();d.base['分析結果'].case.company='別表記';d.base['実行条件（保存されている情報のみ）'].company_identity_confirmed='true';assert.equal(F.validateData(d).input.target_company_name,'合成企業');});

console.log('FOLLOWUP_UI_TESTS: '+count+' PASS');


async function lifecycle(){
 const h=fs.readFileSync('tests/fixtures/followup-v1.0.html','utf8'),code=fs.readFileSync('followup-page.js','utf8');
 const events={},nodes={},forms=[],frames=[],timers=new Map();let nextTimer=0,copied='';
 function element(id){return {id,value:'',checked:id==='allowWeb',disabled:false,hidden:false,textContent:'',dataset:{},events:{},addEventListener(n,f){this.events[n]=f},remove(){this.removed=true},appendChild(x){(this.children||(this.children=[])).push(x)},focus(){},select(){},click(){}};}
 for(const m of h.matchAll(/id="([^"]+)"/g))nodes[m[1]]=element(m[1]);
 const doc={getElementById:id=>nodes[id],body:{appendChild(x){if(x.tag==='iframe')frames.push(x);}},createElement(tag){const x=element(tag);x.tag=tag;if(tag==='iframe'){x.contentWindow={};x.contentWindow.parent=x.contentWindow;}if(tag==='form')x.submit=()=>forms.push(x);return x;}};
 const win={Followup:F,localStorage:{getItem:k=>JSON.stringify({gasAccessKey:key}),setItem(){throw Error('storage write');}},addEventListener(n,f){events[n]=f}};win.top=win;
 const location={origin,pathname:root+'followup.html',search:'',href:origin+root+'followup.html'};
 const context=vm.createContext({window:win,document:doc,location,history:{replaceState(){}},fetch:async path=>({ok:true,text:async()=>path.includes('index.html')?a:tpl}),crypto:{getRandomValues:x=>x.fill(12)},navigator:{clipboard:{writeText:async text=>{copied=text}}},setTimeout:fn=>{const n=++nextTimer;timers.set(n,fn);return n},clearTimeout:n=>timers.delete(n),URL,Blob});
 vm.runInContext(code,context);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes.key.value,key);assert.equal(nodes.loadReport.disabled,true);
 nodes.reportLink.value=link;nodes.reportLink.events.input();assert.equal(nodes.loadReport.disabled,false);nodes.loadReport.onclick();
 assert.equal(forms.length,1);assert.equal(frames.length,1);assert.equal(nodes.cancelRead.disabled,false);
 const fields=Object.fromEntries(forms[0].children.map(x=>[x.name,x.value]));assert.equal(fields.access_key,key);assert.equal(fields.mode,'followup_read');assert.equal(fields.payload,undefined);
 const response={origin:'https://abc-script.googleusercontent.com',source:{parent:frames[0].contentWindow},data:{type:'JOB_APPEAL_FOLLOWUP_RESULT',nonce:fields.request_nonce,result:{success:true,data:fixture()}}};
 events.message({...response,data:{...response.data,nonce:'wrong'}});assert.equal(nodes.reportSummary.hidden,true);
 events.message(response);assert.equal(nodes.reportSummary.hidden,false);assert.equal(nodes.company.textContent,'合成企業');
 nodes.question.value='相談';nodes.extra.value='別案件に持ち越さない情報';nodes.question.events.input();assert.equal(nodes.copyPrompt.disabled,false);
 await nodes.copyPrompt.onclick();assert.ok(copied.includes('原文2')&&copied.includes('相談')&&!copied.includes(key)&&!copied.includes(token));
 nodes.reportLink.value=link.replace(id,'j'.repeat(30));nodes.reportLink.events.input();assert.equal(nodes.question.value,'');assert.equal(nodes.extra.value,'');assert.equal(nodes.preview.value,'');assert.equal(nodes.copyPrompt.disabled,true);assert.equal(nodes.reportSummary.hidden,true);
 events.message(response);assert.equal(nodes.reportSummary.hidden,true);
 nodes.loadReport.onclick();assert.equal(forms.length,2);const fn=Array.from(timers.values())[0];fn();assert.equal(nodes.reportSummary.hidden,true);assert.match(nodes.readStatus.textContent,/タイムアウト/);assert.equal(nodes.loadReport.disabled,false);
 console.log('FOLLOWUP_UI_LIFECYCLE: PASS');
}
lifecycle().catch(e=>{console.error(e);process.exitCode=1;});
