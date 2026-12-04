'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),F=require('../followup.js');
const tpl=fs.readFileSync('lab/followup-analysis-v1.0.md','utf8'),a=fs.readFileSync('index.html','utf8'),origin=F.ORIGIN,root=F.ROOT,id='i'.repeat(30),token='a'.repeat(32),key='b'.repeat(32),nonce='c'.repeat(32),link=origin+root+'?resume='+id+'&token='+token;
function fixture(){const i={target_company_name:'合成企業',job_title:'合成求人',job_text:'原文\n原文2',work_location:'合成地',employment_type_hint:'正社員',entity_notes:'要確認'};return {schema_version:'1.0',input:i,warnings:['留保'],counts:{analysis:1,strength:1,priority:1,sales:1,story:1,sources:1,coverage:1,unresolved:1,review:0,proposals:1,facts:1},base:{'案件情報':{target_company_name:i.target_company_name,job_title:i.job_title},'貴社原稿分析':[{'No.':'1'}],'貴社の採用競争力・強み分析':{'強み':[{'強み':'合成'}]},'評価サマリー':{'重点提案':[{}]},'商談準備メモ':{'重点別':[{}],'6段階の商談ストーリー':[{}]},'参照ソース':[{'ソースID':'S001','制約・注意':'要確認'}],'調査範囲':[{}],'未確認事項':[{}],'確認メモ':[],'資料の制約':['元JSONではない']}};}
let count=0;function t(name,fn){try{fn();count++;}catch(e){throw Error(name+': '+e.message);}}
t('old link',()=>assert.deepEqual(F.parseLink(link),{id,token}));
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
t('UI DOM and no persistence',()=>{const h=fs.readFileSync('followup.html','utf8'),s=fs.readFileSync('followup-page.js','utf8');new vm.Script(s);const ids=Array.from(h.matchAll(/id="([^"]+)"/g),m=>m[1]);assert.equal(new Set(ids).size,ids.length);for(const m of s.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);assert.ok(!/localStorage\s*\.\s*(setItem|removeItem|clear)|sessionStorage|innerHTML|document\.write|eval\(/.test(s));assert.ok(h.includes('content="no-referrer"'));});
console.log('FOLLOWUP_UI_TESTS: '+count+' PASS');
