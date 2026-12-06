/* F v1.1 candidate. Pure functions. Not loaded by production pages. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./followup.js'):root.Followup);if(typeof module==='object'&&module.exports)module.exports=api;else root.FollowupModes=api;})(globalThis,function(F){
'use strict';
const VERSION='1.1',MEMO_VERSION='1.0',MAX_ROWS=200,MAX_CHARS=40000;
const AUTO="今回は深掘りするテーマの選定からあなたに任せます。元求人原稿[J]、前回の分析[BASE]、営業メモ[MEMO]（利用時）と今回の追加情報・制約[USER]を読み合わせ、この企業への採用支援において、今さらに考えることで最も営業上の価値が生まれる論点を選んでください。\n前回の分析で未開拓の価値、既存の強みの新しい解釈、求職者の意思決定、重要な未確認・反証、新情報によって変わる判断など、視点は自由です。既存の提案を言い換えるだけではなく、なぜ今その論点を選ぶのか、何を深めると次の提案や判断が変わるのかを示してください。\n論点は原則1～2個に絞り、関連が強い場合は組み合わせてください。候補の列挙や私の選択待ちで止まらず、選定理由を第1章に短く示し、同じ回答内で考察・実行可能な提案・次回商談で確認することまで進めてください。新発見を無理に作らず、根拠が不足する場合は、何を確認すれば判断できるかを具体化してください。\n追加情報がある場合は前回の仮説を更新し、企業回答・営業所感・仮定を区別してください。既に回答された質問は繰り返さず、追加情報で解決した論点や残る不確実性を見分けてください。前回の分析・元原稿と異なる場合は、その差と適用範囲を確認してください。既存Fの根拠・留保・Web調査の指定・4章の出力形式は維持し、網羅的な再分析や追加のAI実行は求めません。";
const LENSES=Object.freeze([
 ['discover','まだ見えていない魅力','前回分析で十分に言語化されていない企業固有の働く価値を探索し、既存の発見との違いと確認方法を示す。原稿改善への直結は必須としない。'],
 ['structure','強みが生まれる背景','事業構造・仕事の仕組み・組織・運用のうち関連するものから、強みの成立理由と他の求職者価値へのつながりを仮説化し、検証方法を示す。'],
 ['audience','別の求職者・採用競合','前回とは異なる転職動機・代替就業先・求職者価値の組合せを探索し、対象との適合、障壁、勝ち筋を考える。'],
 ['barrier','応募・定着を妨げるもの','求職者の意思決定に沿って、情報の伝わり方、応募、選考、入社後の期待のずれを検討し、実績のない原因・効果は仮説として改善策を示す。'],
 ['fixed','今の条件のままでできること','現行募集条件を変えない前提で、情報の整理、訴求、対象設定、選考、運用などから可能な改善を考える。条件変更が必要な限界は明示する。'],
 ['meeting','次の商談を深める','次の商談で企業理解や意思決定が最も進む論点を選び、確認する順番と回答別の提案を考える。前回判断の反証も必要なら扱う。']
].map(([id,label,instruction])=>Object.freeze({id,label,instruction})));
const MODES=Object.freeze({auto:'AIにおまかせ',free:'自由相談',report:'帳票項目',lens:'思考の切り口'});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'?v:'';
const invalid=()=>({status:'invalid',count:0,entries:[]});
const forbidden=new Set(['case_id','source_case_id','request_id','resume_token','access_key','callback_token','spreadsheet_id','app_base_url','gasAccessKey','request_nonce']);
function internal(o){return o&&typeof o==='object'&&Object.keys(o).some(k=>forbidden.has(k)||internal(o[k]));}
function memoState(raw){
 if(raw===undefined)return {status:'unsupported',count:0,entries:[]};
 if(!obj(raw)||Object.keys(raw).sort().join(',')!=='count,entries,schema_version,status'||raw.schema_version!==MEMO_VERSION||!Array.isArray(raw.entries)||!Number.isSafeInteger(raw.count)||raw.count!==raw.entries.length)return invalid();
 if(['absent','empty','limit','invalid','read_error'].includes(raw.status))return raw.count===0?{status:raw.status,count:0,entries:[]}:invalid();
 if(raw.status!=='ok'||raw.count<1||raw.count>MAX_ROWS)return invalid();
 let last=3,total=0;const entries=[];
 for(const e of raw.entries){
  if(!obj(e)||Object.keys(e).sort().join(',')!=='date,kind,row,text'||!Number.isSafeInteger(e.row)||e.row<=last||e.row>203||['date','kind','text'].some(k=>typeof e[k]!=='string')||!e.text.trim())return invalid();
  last=e.row;total+=e.date.length+e.kind.length+e.text.length;if(total>MAX_CHARS)return invalid();
  entries.push({row:e.row,date:e.date,kind:e.kind,text:e.text});
 }
 return {status:'ok',count:entries.length,entries};
}
function readData(raw){
 if(!obj(raw))throw Error('分析データを確認してください。');
 // Keep legacy validation and whole-response size check; optional malformed memo is never a source.
 if(JSON.stringify(raw).length>2000000)throw Error('分析データが大きすぎます。');
 const d=F.validateData({schema_version:raw.schema_version,analysis_route:raw.analysis_route,input:raw.input,base:raw.base,warnings:raw.warnings,counts:raw.counts});
 if(internal(d.input)||internal(d.base))throw Error('分析資料に内部連携項目が混在しています。');
 return {data:d,memo:memoState(raw.sales_memo)};
}
function candidates(d){
 const items=[],b=d.base;
 function add(group,id,label,reference){if(typeof label==='string'&&label.trim())items.push({group,id,label:label.trim(),reference});}
 if(d.analysis_route==='B'){
  const a=b['分析結果'];
  for(const h of a.strengths)if(/^H\d+$/.test(h.id))add('strength',h.id,h.theme,{id:h.id,theme:h.theme});
  for(const p of a.proposals)if(/^P\d+$/.test(p.id))add('proposal',p.id,p.title,{id:p.id,rank:p.rank,title:p.title});
 }else{
  b['貴社の採用競争力・強み分析']['強み'].forEach((h,n)=>{if(obj(h)){const label=str(h['分析テーマ'])||str(h['貴社の強み']);add('strength','a-strength-'+(n+1),label,{section:'貴社の採用競争力・強み分析',row_order:n+1,theme:label});}});
  b['評価サマリー']['重点提案'].forEach((p,n)=>{if(obj(p)&&String(p['No.']||'').match(/^\d+$/)){const label=str(p['評価項目'])||str(p['さらに引き出せるポイント']);add('proposal','a-proposal-'+(n+1),label,{section:'評価サマリー・重点提案',no:p['No.'],rank:p['順位']??'',label});}});
 }
 return items;
}
function listCandidates(raw,all=false){const list=candidates(readData(raw).data);return all?list:['strength','proposal'].flatMap(k=>list.filter(x=>x.group===k).slice(0,5));}
function instructionPrefix(template){const marker='\n## 案件情報・入力資料\n';if(typeof template!=='string'||!template.startsWith('# F｜分析結果からの深掘り・発展分析 v1.1（実装候補・未採用）')||template.split(marker).length!==2||!template.includes('以上、F 深掘り分析完了。'))throw Error('F v1.1候補を確認できません。');return template.split(marker)[0];}
function requestFields(target,key,nonce){return {...F.requestFields(target,key,nonce),memo_version:MEMO_VERSION};}
function buildPrompt(template,raw,opts){
 const prefix=instructionPrefix(template),{data:d,memo}=readData(raw),i=d.input;
 if(!obj(opts)||!own(MODES,opts.mode)||typeof opts.web!=='boolean'||typeof opts.useMemo!=='boolean')throw Error('思考方式・設定を確認してください。');
 const question=str(opts.question),extra=str(opts.extra);let instruction,selection=null;
 if(opts.mode==='auto')instruction=AUTO;
 if(opts.mode==='free'){if(!question.trim())throw Error('今回の相談を入力してください。');instruction='USERの今回の相談を中心に答える。必要に応じて関連する発見を加えるが、本人の問いを置き去りにしない。';}
 if(opts.mode==='report'){const item=candidates(d).find(x=>x.id===opts.selection);if(!item)throw Error('帳票の分析項目を選んでください。');selection=item.reference;instruction='指定された前回の分析項目を起点に、その背景、意味、別解釈、未確認事項、実務への展開を考える。指定項目の単なる再掲や独立事実化を避け、必要な他のBASE項目と関連付ける。';}
 if(opts.mode==='lens'){const lens=LENSES.find(x=>x.id===opts.selection);if(!lens)throw Error('思考の切り口を選んでください。');selection={lens:lens.id,label:lens.label};instruction=lens.instruction+' 案件固有のJ/BASE/MEMO/USERに結び付け、選択した切り口を起点として必要な関連考察を行う。明示的な制約とUSERが矛盾する場合は確認前提の分岐を示す。';}
 if(opts.useMemo&&memo.status!=='ok')throw Error('使用できる営業メモがありません。');
 if(!['ok','empty','absent'].includes(memo.status)&&opts.ackMemoUnavailable!==true)throw Error('営業メモを取得できていません。除外して続行するか確認してください。');
 const info={'正式企業名':i.target_company_name,'求人名・職種':i.job_title,'勤務地':str(i.work_location)||'帳票に未記録','雇用形態':str(i.employment_type_hint)||'入力時指定なし（帳票を参照）','求人原稿URL':str(i.job_url),'企業参考URL':str(i.target_company_url),'追加参考URL':str(i.additional_company_urls),'法人特定の補足':str(i.entity_notes),'想定ターゲット':str(i.target_persona),'前回分析方式':d.analysis_route==='B'?'B（企業強み集中型）の帳票由来。網羅原稿診断は対象外。実行条件はBASEを参照。元AI回答JSONではない。':'Aの帳票由来。実行条件はBASEを参照。元AI回答JSONではない。'};
 if(selection)info['選択対象']=selection;
 const json=x=>JSON.stringify(x,null,2),user={'相談':question||'指定なし','追加情報・制約':extra||'追加なし'};
 return prefix+'\n## 案件情報・入力資料\n\n### MODE｜今回の思考方式の指示\n'+MODES[opts.mode]+'\n'+instruction+'\n\n'+json(info)+'\n- Web調査：'+(opts.web?'必要に応じて可':'なし')+'\n\n'+(opts.useMemo?'### MEMO｜帳票内の営業メモ\n'+json(memo.entries)+'\n\n':'')+'### USER｜今回の相談・追加情報・変更可能な条件\n'+json(user)+'\n\n### J｜元求人原稿全文\n【J 原文開始】\n'+i.job_text+'\n【J 原文終了】\n\n### BASE｜前回の分析成果物\n'+(d.analysis_route==='B'?'B帳票由来。元AI回答JSONではありません。網羅原稿診断は対象外です。欠落を推定補完せずJ/S/B/H/T/P/Qの参照・留保を保持してください。':'帳票由来。元AI回答JSONではありません。欠落を推定補完せずS番号・評価No.・節名を参照してください。')+'\n【BASE 開始】\n'+json(d.base)+'\n【BASE 終了】\n';
}
return Object.freeze({VERSION,MEMO_VERSION,LENSES,MODES,AUTO,memoState,readData,listCandidates,instructionPrefix,requestFields,buildPrompt});
});
