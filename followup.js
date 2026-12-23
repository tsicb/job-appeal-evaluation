/* F candidate: pure helpers, no persistence or network calls. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Followup=api;})(globalThis,function(){
'use strict';
const ORIGIN='https://tsicb.github.io',ROOT='/job-appeal-evaluation/',A_KEY='job_appeal_prompt_maker_v5_3';
const idPattern=/^[A-Za-z0-9_-]{20,120}$/,tokenPattern=/^[A-Za-z0-9]{20,100}$/;
function parseLink(value){
 let u;try{u=new URL(String(value).trim());}catch{throw Error('元のGoogle Sheetsの「この条件で再分析する」リンクを貼り付けてください。');}
 if(u.origin!==ORIGIN||![ROOT,ROOT+'index.html',ROOT+'b.html',ROOT+'followup.html'].includes(u.pathname)||u.username||u.password||u.hash)throw Error('このアプリの再分析リンクを指定してください。');
 if(Array.from(u.searchParams.keys()).length!==2||u.searchParams.getAll('resume').length!==1||u.searchParams.getAll('token').length!==1)throw Error('再分析リンクが不完全です。');
 const id=u.searchParams.get('resume'),token=u.searchParams.get('token');
 if(!idPattern.test(id||'')||!tokenPattern.test(token||''))throw Error('再分析リンクの形式を確認してください。');
 return {id,token};
}
function endpointFromA(source){
 const m=Array.from(String(source).matchAll(/const GAS_WEB_APP_URL="(https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec)";/g));
 if(m.length!==1)throw Error('通常分析の接続先を確認できません。');return m[0][1];
}
function storedKey(storage){try{const raw=storage.getItem(A_KEY),a=raw?JSON.parse(raw):null;return a&&typeof a.gasAccessKey==='string'?a.gasAccessKey.trim():'';}catch{return '';}}
function requestFields(target,key,nonce){
 if(!target||!idPattern.test(target.id)||!tokenPattern.test(target.token))throw Error('対象のGoogle Sheetsを指定してください。');
 if(typeof key!=='string'||key.trim().length<24)throw Error('社内接続キーを確認してください。');
 if(!/^[a-f0-9]{32,64}$/.test(nonce))throw Error('要求を作成できません。');
 return {mode:'followup_read',spreadsheet_id:target.id,resume_token:target.token,access_key:key.trim(),callback_origin:ORIGIN,request_nonce:nonce};
}
function allowedOrigin(v){return /^https:\/\/(?:script\.google\.com|script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/.test(v||'');}
function inFrame(source,frame){if(!source||!frame)return false;try{for(let n=0,w=source;n<12&&w;n++){if(w===frame)return true;const p=w.parent;if(!p||p===w)return false;w=p;}}catch{}return false;}
function acceptMessage(e,p){const d=e.data;return !!(p&&allowedOrigin(e.origin)&&inFrame(e.source,p.frame)&&d&&typeof d==='object'&&d.type==='JOB_APPEAL_FOLLOWUP_RESULT'&&d.nonce===p.nonce&&d.result&&typeof d.result.success==='boolean');}
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'?v:'';
function validateData(d){
 if(d&&d.analysis_route==='B')return validateBData(d);
 if(d&&d.analysis_route!==undefined&&d.analysis_route!=='A')throw Error('対応していない分析方式です。');
 if(!obj(d)||d.schema_version!=='1.0'||!obj(d.input)||!obj(d.base)||!obj(d.counts)||!Array.isArray(d.warnings)||d.warnings.some(w=>typeof w!=='string'))throw Error('深掘りデータの形式が対応版と異なります。');
 const i=d.input,b=d.base,c=d.counts,s=b['貴社の採用競争力・強み分析'],m=b['評価サマリー'],t=b['商談準備メモ'];
 if(!str(i.target_company_name).trim()||!str(i.job_title).trim()||!str(i.job_text).trim()||/^［求人原稿全文の貼り付けなし/.test(i.job_text))throw Error('元原稿または案件情報が不足しています。');
 if(!obj(s)||!obj(m)||!obj(t))throw Error('分析成果物が不足しています。');
 const pairs=[['analysis',b['貴社原稿分析']],['strength',s['強み']],['priority',m['重点提案']],['sales',t['重点別']],['story',t['6段階の商談ストーリー']],['sources',b['参照ソース']],['coverage',b['調査範囲']],['unresolved',b['未確認事項']],['review',b['確認メモ']]];
 if(pairs.some(([k,v])=>!Array.isArray(v)||!Number.isSafeInteger(c[k])||c[k]<0||v.length!==c[k])||!c.analysis||['proposals','facts'].some(k=>!Number.isSafeInteger(c[k])||c[k]<0))throw Error('取得した分析件数に不整合があります。');
 const meta=b['案件情報'];if(!obj(meta)||meta.target_company_name!==i.target_company_name||meta.job_title!==i.job_title)throw Error('分析成果物の対象案件が一致しません。');
 if(JSON.stringify(d).length>2000000)throw Error('分析データが大きすぎます。');return d;
}
function validateBData(d){
 if(d.schema_version!=='1.0'||!obj(d.input)||!obj(d.base)||!obj(d.counts)||!Array.isArray(d.warnings)||d.warnings.some(w=>typeof w!=='string'))throw Error('Bの分析結果の取得形式を確認できません。');
 const i=d.input,b=d.base,c=d.counts,a=b['分析結果'],meta=b['案件情報'],memo=b['確認メモ'],exec=b['実行条件（保存されている情報のみ）'];
 if(!str(i.target_company_name).trim()||!str(i.job_title).trim()||!str(i.job_text).trim()||/^［求人原稿全文の貼り付けなし/.test(i.job_text.trim()))throw Error('元原稿または案件情報が不足しています。');
 if(!obj(a)||!obj(meta)||!obj(memo)||!obj(exec)||exec.report_version!=='b-report-1.0'||!Array.isArray(b['資料の制約'])||!Array.isArray(b['読み取り時の参考チェック']))throw Error('B分析成果物が不足しています。');
 if(meta.target_company_name!==i.target_company_name||meta.job_title!==i.job_title)throw Error('分析成果物の対象案件が一致しません。');
 const forbidden=['case_id','source_case_id','request_id','resume_token','access_key','callback_token','spreadsheet_id','app_base_url','gasAccessKey'];
 function containsInternalKey(o){return o&&typeof o==='object'&&Object.keys(o).some(k=>forbidden.includes(k)||containsInternalKey(o[k]));}
 if(containsInternalKey(i)||containsInternalKey(b))throw Error('分析資料に内部連携項目が混在しています。');
 const V=typeof module==='object'&&module.exports?require('./b-response.js'):globalThis.BResponse;
 if(!V)throw Error('B検証機能を準備できません。');
 const check=V.parseBResponse(JSON.stringify({...a,case_id:'f-b-validation'}),{...i,case_id:'f-b-validation'});
 if(!check.ok||check.normalized.length||(!check.canGenerate&&!(check.requiresCaseConfirmation&&exec.company_identity_confirmed==='true')))throw Error('Bの分析結果の構造・根拠を確認できません。');
 const n=check.counts,expected={analysis:0,strength:n.strengths,priority:n.proposals,sales:n.proposals,story:n.story,sources:n.sources,coverage:0,unresolved:a.research.limitations.length,review:Array.isArray(memo.warnings)?memo.warnings.length:-1,proposals:n.proposals,facts:n.facts,targets:n.targets,benchmarks:n.benchmarks,questions:n.questions,references:n.references};
 if(!Array.isArray(memo.normalized)||Object.keys(expected).some(k=>!Number.isSafeInteger(c[k])||c[k]<0||c[k]!==expected[k]))throw Error('取得したB分析件数に不整合があります。');
 if(JSON.stringify(d).length>2000000)throw Error('分析データが大きすぎます。');
 return d;
}
function instructionPrefix(template){
 const marker='\n## 案件情報・入力資料\n';
 if(!template.startsWith('# F｜分析結果からの深掘り・発展分析 v1.0（研究用）')||template.split(marker).length!==2||!template.includes('以上、F 深掘り分析完了。'))throw Error('F v1.0を確認できません。');
 return template.split(marker)[0];
}
function buildPrompt(template,data,question,extra,web){
 const prefix=instructionPrefix(template),d=validateData(data),i=d.input;
 if(typeof question!=='string'||!question.trim())throw Error('今回の相談を入力してください。');
 const info={'正式企業名':i.target_company_name,'求人名・職種':i.job_title,'勤務地':str(i.work_location)||'帳票に未記録','雇用形態':str(i.employment_type_hint)||'入力時指定なし（帳票を参照）','求人原稿URL':str(i.job_url),'企業参考URL':str(i.target_company_url),'追加参考URL':str(i.additional_company_urls),'法人特定の補足':str(i.entity_notes),'想定ターゲット':str(i.target_persona),'前回分析方式':d.analysis_route==='B'?'B（企業強み集中型）の帳票由来。網羅原稿診断は対象外。実行条件はBASEを参照。元AI回答JSONではない。':'Aの帳票由来。実行条件はBASEを参照。元AI回答JSONではない。'};
 const user={'相談':question,'追加情報・制約':str(extra)||'追加なし'};
 return prefix+'\n## 案件情報・入力資料\n'+JSON.stringify(info,null,2)+'\n- Web調査：'+(web?'必要に応じて可':'なし')+'\n- 深掘りテーマ：自由相談\n\n### USER｜今回の相談・追加情報・変更可能な条件\n'+JSON.stringify(user,null,2)+'\n\n### J｜元求人原稿全文\n【J 原文開始】\n'+i.job_text+'\n【J 原文終了】\n\n### BASE｜前回の分析成果物\n'+(d.analysis_route==='B'?'B帳票由来。元AI回答JSONではありません。網羅原稿診断は対象外です。欠落を推定補完せずJ/S/B/H/T/P/Qの参照・留保を保持してください。':'帳票由来。元AI回答JSONではありません。欠落を推定補完せずS番号・評価No.・節名を参照してください。')+'\n【BASE 開始】\n'+JSON.stringify(d.base,null,2)+'\n【BASE 終了】\n';
}
return {ORIGIN,ROOT,A_KEY,parseLink,endpointFromA,storedKey,requestFields,allowedOrigin,inFrame,acceptMessage,validateData,instructionPrefix,buildPrompt};
});
