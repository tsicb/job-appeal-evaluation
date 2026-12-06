'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),M=require('../followup-modes.js');
const tpl=fs.readFileSync('lab/followup-analysis-v1.1-candidate.md','utf8');
function fixture(){const i={target_company_name:'合成企業',job_title:'合成求人',job_text:'原文\n原文2',work_location:'合成地',employment_type_hint:'正社員',entity_notes:'要確認'};return {schema_version:'1.0',input:i,warnings:['留保'],counts:{analysis:1,strength:1,priority:1,sales:1,story:1,sources:1,coverage:1,unresolved:1,review:0,proposals:1,facts:1},base:{'案件情報':{target_company_name:i.target_company_name,job_title:i.job_title},'貴社原稿分析':[{'No.':'1'}],'貴社の採用競争力・強み分析':{'強み':[{'強み':'合成'}]},'評価サマリー':{'重点提案':[{}]},'商談準備メモ':{'重点別':[{}],'6段階の商談ストーリー':[{}]},'参照ソース':[{'ソースID':'S001','制約・注意':'要確認'}],'調査範囲':[{}],'未確認事項':[{}],'確認メモ':[],'資料の制約':['元JSONではない']}};}
function bFixture(){
 const i={target_company_name:'合成企業',job_title:'合成求人',job_text:'原文\n原文2',work_location:'合成地',employment_type_hint:'正社員',benchmark_mode:'AI選定型',proposal_count:5,proposal_length:100};
 const a={schema_version:'b-json-0.1',variant:'strength',case:{company:i.target_company_name,job:i.job_title,location:i.work_location,employment:i.employment_type_hint,employment_basis:'原稿'},summary:'合成総括',research:{company_status:'未成立',comparison_status:'未成立',benchmark_mode:'AI選定型',checked_date:'不明',limitations:['外部未確認']},sources:[],benchmarks:[],strengths:[{id:'H01',refs:['J'],theme:'合成発見',kind:'訴求機会',finding:'原稿由来',value:'仮説',comparison:{status:'比較未確認',position:'比較未確認',benchmarks:[],reason:'未確認',refs:[]},use:'確認して活用',limit:'未確認',questions:[]}],targets:[],proposals:[],questions:[],sales_story:['1','2','3','4','5','6'],complete:true};
 const meta={...i};delete meta.job_text;
 return {schema_version:'1.0',analysis_route:'B',input:i,base:{'形式':'B帳票由来','資料の制約':['原稿診断は対象外'],'案件情報':meta,'実行条件（保存されている情報のみ）':{report_version:'b-report-1.0',company_identity_confirmed:'false'},'分析結果':a,'確認メモ':{warnings:[],normalized:[]},'読み取り時の参考チェック':[]},warnings:['外部未確認'],counts:{analysis:0,strength:1,priority:0,sales:0,story:6,sources:0,coverage:0,unresolved:1,review:0,proposals:0,facts:0,targets:0,benchmarks:0,questions:0,references:1}};
}
const memo=(entries,status='ok')=>({schema_version:'1.0',status,count:entries.length,entries});
const entry=(row=4,text='営業メモ固有文字')=>({row,date:'12/7',kind:'企業回答',text});
function dataA(){const d=fixture();d.base['貴社の採用競争力・強み分析']['強み']=[{'分析テーマ':'合成テーマ'}];d.base['評価サマリー']['重点提案']=[{'No.':'1','順位':'1','評価項目':'合成提案'}];return d;}
function withMemo(d){return {...d,sales_memo:memo([entry()])};}
const opt={mode:'auto',question:'',extra:'',web:false,useMemo:false,ackMemoUnavailable:true};
let count=0;function t(n,f){try{f();count++;}catch(e){throw Error(n+': '+e.message);}}
for(const get of [dataA,bFixture]){
 for(const mode of ['auto','free','report','lens'])t('build '+mode,()=>{const d=withMemo(get()),selection=mode==='report'?M.listCandidates(d)[0].id:mode==='lens'?'discover':undefined;const p=M.buildPrompt(tpl,d,{...opt,mode,selection,question:mode==='free'?'相談固有文字':'',extra:'追加固有文字',useMemo:true});assert(p.startsWith(M.instructionPrefix(tpl)));assert(p.includes('営業メモ固有文字')&&p.includes('追加固有文字')&&p.includes('Web調査：なし'));assert(p.includes('【J 原文開始】\n'+d.input.job_text+'\n【J 原文終了】'));assert.deepEqual(JSON.parse(p.split('【BASE 開始】\n')[1].split('\n【BASE 終了】')[0]),d.base);assert(!p.includes('f-b-validation'));if(mode==='auto')assert(p.includes(M.AUTO));if(mode==='free')assert(p.includes('相談固有文字'));});
 t('exclude memo',()=>{const p=M.buildPrompt(tpl,withMemo(get()),opt);assert(!p.includes('営業メモ固有文字')&&!p.includes('### MEMO｜'));});
 t('missing memo acknowledgement',()=>assert.throws(()=>M.buildPrompt(tpl,get(),{...opt,ackMemoUnavailable:false})));
 t('legacy response',()=>assert(M.buildPrompt(tpl,get(),opt).includes('原文2')));
 t('bad mode',()=>assert.throws(()=>M.buildPrompt(tpl,get(),{...opt,mode:'constructor'})));
 t('empty question',()=>assert.throws(()=>M.buildPrompt(tpl,get(),{...opt,mode:'free',question:'  '})));
 for(const mode of ['report','lens'])t('unknown selection '+mode,()=>assert.throws(()=>M.buildPrompt(tpl,get(),{...opt,mode,selection:'bad'})));
 t('wrong counts',()=>{const d=get();d.counts.strength=10;assert.throws(()=>M.buildPrompt(tpl,d,opt));});
 t('internal key',()=>{const d=get();d.base.resume_token='SECRET';assert.throws(()=>M.buildPrompt(tpl,d,opt));});
}
t('A candidates',()=>assert.deepEqual(M.listCandidates(dataA()).map(x=>x.id),['a-strength-1','a-proposal-1']));
t('B candidates',()=>assert.deepEqual(M.listCandidates(bFixture()).map(x=>x.id),['H01']));
t('first five not BASE reduction',()=>{const d=dataA();d.base['貴社の採用競争力・強み分析']['強み']=Array.from({length:7},(_,i)=>({'分析テーマ':'合成'+i}));d.counts.strength=7;assert.equal(M.listCandidates(d).length,6);assert.equal(M.listCandidates(d,true).length,8);assert(M.buildPrompt(tpl,d,opt).includes('合成6'));});
t('no candidates',()=>assert.equal(M.listCandidates(fixture()).length,0));
t('six lenses',()=>assert.equal(M.LENSES.length,6));
t('old status',()=>assert.equal(M.memoState(undefined).status,'unsupported'));
for(const status of ['absent','empty','limit','invalid','read_error'])t('memo state '+status,()=>assert.deepEqual(M.memoState(memo([],status)),{status,count:0,entries:[]}));
t('200 rows',()=>assert.equal(M.memoState(memo(Array.from({length:200},(_,i)=>entry(i+4,'x')))).count,200));
t('40000 chars',()=>assert.equal(M.memoState(memo([{row:4,date:'',kind:'',text:'あ'.repeat(40000)}])).status,'ok'));
for(const bad of [null,{},memo([entry(204)]),memo([entry(3)]),memo([entry(),entry()]),memo([entry(5),entry(4)]),memo([entry(4,' ')]),memo([entry(4,'x'.repeat(40001))]),memo([{...entry(),token:'secret'}]),{...memo([entry()]),count:2},memo([entry()],'empty')])t('invalid memo',()=>assert.equal(M.memoState(bad).status,'invalid'));
t('invalid memo explicit exclude only',()=>{const d={...dataA(),sales_memo:memo([{...entry(),token:'secret'}])};assert.throws(()=>M.buildPrompt(tpl,d,{...opt,ackMemoUnavailable:false}));assert(!M.buildPrompt(tpl,d,opt).includes('営業メモ固有文字'));assert.throws(()=>M.buildPrompt(tpl,d,{...opt,useMemo:true}));});
t('no memo with empty state',()=>assert(M.buildPrompt(tpl,{...dataA(),sales_memo:memo([],'empty')},{...opt,ackMemoUnavailable:false})));
t('invalid template',()=>assert.throws(()=>M.instructionPrefix('bad')));
t('memo capability only added',()=>{const p=M.requestFields({id:'i'.repeat(30),token:'a'.repeat(32)},'b'.repeat(32),'c'.repeat(32));assert.equal(p.memo_version,'1.0');assert.equal(p.mode,'followup_read');assert.equal(Object.keys(p).length,7);});
t('web and stale selection',()=>{const p=M.buildPrompt(tpl,dataA(),{...opt,selection:'H01',web:true});assert(p.includes('Web調査：必要に応じて可'));assert(!p.includes('H01'));});
console.log('FOLLOWUP_MODES_TESTS: '+count+' PASS');
