/* B initial analysis: input snapshot, pinned prompt, request contract. No I/O. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BApp=api;})(globalThis,function(){
'use strict';
const APP_VERSION='B 0.1',PROMPT_VERSION='0.2',REQUEST_VERSION='b-request-1.0',REPORT_VERSION='b-report-1.0',ORIGIN='https://tsicb.github.io';
const TEMPLATE_PATH='lab/one-pass-json-strength-v0.2.md',MARKER='\n## 案件情報（この欄を実案件の情報に置き換える）';
const keys=['target_company_name','job_title','work_location','employment_type_hint','job_url','target_company_url','additional_company_urls','entity_notes','target_persona','benchmark_mode','designated_benchmarks','comparison_focus','web_research_mode','research_date','job_text'];
const modes=['AI選定型','人間指定型','併用型'],webModes=['指定URL・公式ドメイン中心','公式情報優先＋信頼できる補足','一般Webを広く調査'];
const string=(v)=>typeof v==='string'?v:'';
const blank=v=>!string(v).trim();
const casePattern=/^case-b-[a-f0-9]{32}$/;
const requestPattern=/^req-b-[a-f0-9]{32}$/;
const tokenPattern=/^[a-f0-9]{64}$/;
function hex(bytes){return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');}
function randomHex(bytes,cryptoProvider){const a=new Uint8Array(bytes);cryptoProvider.getRandomValues(a);return hex(a);}
function jstDate(now){return new Date(new Date(now).getTime()+9*3600000).toISOString().slice(0,10);}
function normalizeInput(values,caseId){
 if(!casePattern.test(caseId))throw Error('案件IDが不正です。');
 const out={case_id:caseId};
 for(const k of keys){if(typeof values[k]!=='string')throw Error('入力形式が不正です：'+k);out[k]=k==='job_text'?values[k]:values[k].trim();}
 if(blank(out.target_company_name)||blank(out.job_title))throw Error('正式企業名・求人名を入力してください。');
 if(blank(out.job_text)&&blank(out.job_url)&&blank(out.target_company_url)&&blank(out.additional_company_urls))throw Error('求人原稿または調査の起点となるURLを入力してください。');
 if(!modes.includes(out.benchmark_mode)||!webModes.includes(out.web_research_mode))throw Error('分析設定を確認してください。');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(out.research_date)||!Number.isFinite(Date.parse(out.research_date))||new Date(out.research_date).toISOString().slice(0,10)!==out.research_date)throw Error('調査基準日を確認してください。');
 out.proposal_count=Number(values.proposal_count);out.proposal_length=Number(values.proposal_length);
 if(![5,7,10].includes(out.proposal_count)||![50,100,150].includes(out.proposal_length))throw Error('重点提案の設定を確認してください。');
 out.no_official_website=values.no_official_website===true;
 if(out.no_official_website&&out.target_company_url)throw Error('公式URLの入力と「公式サイト不明」の指定が重複しています。');
 return Object.freeze(out);
}
function instructionPrefix(template){
 if(typeof template!=='string'||!template.startsWith('# B｜企業強み集中型 JSON v0.2（研究用）')||template.split(MARKER).length!==2||!template.includes('"schema_version":"b-json-0.1"')||!template.includes('"variant":"strength"'))throw Error('固定プロンプト v0.2 を確認できません。');
 return template.split(MARKER)[0];
}
function buildPrompt(template,input){
 const prefix=instructionPrefix(template);
 const display=v=>v||'未指定';
 const rows=[
 ['案件ID（入力値をそのまま返す）',input.case_id],['正式企業名',input.target_company_name],['求人名・職種',input.job_title],['勤務地',display(input.work_location)],['雇用形態',input.employment_type_hint||'原稿から判定'],['求人原稿URL',display(input.job_url)],['対象企業公式URL',input.no_official_website?'公式サイトなし・不明':display(input.target_company_url)],['追加参考ページ',display(input.additional_company_urls)],['企業関係の補足・混同防止メモ',display(input.entity_notes)],['想定ターゲット・文面の方向性',display(input.target_persona)],['ベンチマーク選定方式',input.benchmark_mode],['指定ベンチマーク企業（任意、複数可）',display(input.designated_benchmarks)],['特に比較したい観点（任意）',display(input.comparison_focus)],['重点提案数',String(input.proposal_count)],['重点提案の文面長',input.proposal_length+'字程度'],['Web調査モード',input.web_research_mode],['調査基準日',input.research_date]
 ];
 return prefix+'\n## 案件情報（入力資料）\n'+rows.map(([k,v])=>'- '+k+'：'+v).join('\n')+'\n\n### 求人原稿全文\n'+(input.job_text.trim()?input.job_text:'［求人原稿全文の貼り付けなし］')+'\n';
}
function createSnapshot(values,template,now,cryptoProvider){
 const input=normalizeInput(values,'case-b-'+randomHex(16,cryptoProvider));
 return Object.freeze({input,prompt:buildPrompt(template,input),prepared_at:new Date(now).toISOString(),prompt_version:PROMPT_VERSION});
}
// Never trust a previous validation result; revalidate exact raw and frozen input.
function buildRequest(snapshot,raw,confirmedCompany,now,cryptoProvider,validator){
 if(!snapshot||snapshot.prompt_version!==PROMPT_VERSION||!snapshot.input)throw Error('先にプロンプトを準備してください。');
 const i=snapshot.input, v=validator.parseBResponse(raw,i);
 if(!v.ok||(!v.canGenerate&&!(v.requiresCaseConfirmation&&confirmedCompany===true)))throw Error('回答の構造検証または企業名確認が完了していません。');
 const requestId='req-b-'+randomHex(16,cryptoProvider),token=randomHex(32,cryptoProvider);
 const request={schema_version:REQUEST_VERSION,analysis_route:'B',report_version:REPORT_VERSION,request_id:requestId,case_id:i.case_id,created_at:new Date(now).toISOString(),app_version:APP_VERSION,prompt_version:PROMPT_VERSION,prompt_prepared_at:snapshot.prepared_at,company_identity_confirmed:v.requiresCaseConfirmation&&confirmedCompany===true,input:i,raw_response:raw};
 return Object.freeze({requestId,callbackToken:token,payload:JSON.stringify(request)});
}
function requestFields(attempt,accessKey){
 if(!attempt||!requestPattern.test(attempt.requestId)||!tokenPattern.test(attempt.callbackToken)||typeof attempt.payload!=='string'||string(accessKey).trim().length<24)throw Error('送信情報または社内接続キーを確認してください。');
 const p=JSON.parse(attempt.payload);
 if(p.schema_version!==REQUEST_VERSION||p.analysis_route!=='B'||p.request_id!==attempt.requestId)throw Error('B送信契約が不正です。');
 // Do not name this field "payload": legacy A would otherwise parse it.
 return {mode:'b_create',b_payload:attempt.payload,access_key:accessKey.trim(),callback_token:attempt.callbackToken,callback_origin:ORIGIN,response_mode:'json'};
}
return {APP_VERSION,PROMPT_VERSION,REQUEST_VERSION,REPORT_VERSION,ORIGIN,TEMPLATE_PATH,keys,modes,webModes,jstDate,normalizeInput,instructionPrefix,buildPrompt,createSnapshot,buildRequest,requestFields};
});