/* B response contract b-json-0.1 / strength. Pure, no I/O or persistence. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BResponse=api;
})(globalThis,function(){
'use strict';
const VERSION='b-json-0.1',VARIANT='strength',PROMPT_VERSION='0.2';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const norm=v=>String(v||'').normalize('NFKC').replace(/\s+/g,'');
const split=s=>s?s.split(' '):[];
const sections=['sources','benchmarks','strengths','targets','proposals','questions'];
const prefixes=['S','B','H','T','P','Q'];
const shapes={
 case:['company job location employment employment_basis','','company job'],
 research:['company_status comparison_status benchmark_mode checked_date','limitations',''],
 sources:['id entity scope title url checked_date published_date access limit','facts','id entity title url'],
 benchmarks:['id company job location employment selected_by reason purpose listing_status limit','refs','id'],
 strengths:['id theme kind finding value use limit','refs questions','id theme finding value','comparison'],
 comparison:['status position reason','benchmarks refs',''],
 targets:['id profile motivation eligibility alternatives choose barriers combination message conditions','strengths benchmarks refs questions','id profile'],
 proposals:['id type title action draft reason_effect sales_bridge','refs strengths targets questions','id title action','rank no'],
 questions:['id question reason if_positive if_other','related','id question']
};
const statuses=['成立','部分成立','未成立'];
const comparisons=['直接比較','参考比較','比較不能','比較未確認'];
const idRe={S:/^S[0-9]{3,}$/,B:/^B[0-9]{2,}$/,H:/^H[0-9]{2,}$/,T:/^T[0-9]{2,}$/,P:/^P[0-9]{2,}$/,Q:/^Q[0-9]{2,}$/};
function validId(v,p){return typeof v==='string'&&idRe[p].test(v)&&Number.isSafeInteger(Number(v.slice(1)))&&Number(v.slice(1))>0;}
// Conservative HTTP(S) subset, including percent-encoded paths and query strings.
// No fetch, URL decoding/re-encoding or guessing. Unusual hosts stay as plain text.
function isSafeUrl(v){
 if(typeof v!=='string'||/[\s\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\\<>"{}|^\x60]/u.test(v)||/%(?![0-9a-f]{2})/i.test(v))return false;
 const m=/^https?:\/\/([^/?#]+)(?:[/?#][\s\S]*)?$/i.exec(v);
 if(!m)return false;
 const a=/^([a-z0-9.-]+)(?::([0-9]+))?$/i.exec(m[1]);
 if(!a||a[2]&&Number(a[2])>65535)return false;
 const h=a[1].replace(/\.$/,''),labels=h.split('.'),last=labels[labels.length-1];
 if(!h||h.length>253||!labels.every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(x)))return false;
 if(/^\d+$/.test(last)||/^0x[0-9a-f]+$/i.test(last)){
  if(!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)||labels.some(x=>Number(x)>255||(x.length>1&&x[0]==='0')))return false;
 }
 if(typeof URL==='function'){try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname)return false;}catch{return false;}}
 return true;
}
function normalizeSourceUrl(v){
 if(typeof v!=='string')return {value:v,linkable:false,changed:false};
 const t=v.trim(),m=/^\[([^\]\r\n]+)\]\(([\s\S]+)\)$/.exec(t),c=m&&m[1]===m[2]?m[1]:t;
 return isSafeUrl(c)?{value:c,linkable:true,changed:c!==v}:{value:v,linkable:false,changed:false};
}
function parseBResponse(raw,input){
 const errors=[],warnings=[],normalized=[],linkableSourceIds=[];
 const issue=(a,code,path,message)=>a.push({code,path,message});
 const error=(c,p,m)=>issue(errors,c,p,m),warn=(c,p,m)=>issue(warnings,c,p,m),fix=(c,p,m)=>issue(normalized,c,p,m);
 let requiresCaseConfirmation=false,counts=null;
 const result=data=>({ok:!errors.length,canGenerate:!errors.length&&!requiresCaseConfirmation,requiresCaseConfirmation,data:errors.length?null:data,errors,warnings,normalized,linkableSourceIds:errors.length?[]:linkableSourceIds,counts:errors.length?null:counts});
 if(!obj(input)||!nonblank(input.case_id)||!nonblank(input.target_company_name)||!nonblank(input.job_title)||typeof input.job_text!=='string'){
  error('INPUT_REQUIRED','input','コピー時の案件ID・企業名・求人名・元原稿を確認してください。');return result(null);
 }
 if(typeof raw!=='string'){error('JSON_TYPE','$','回答は文字列で貼り付けてください。');return result(null);}
 let body=raw.trim();
 if(body!==raw)fix('OUTER_WHITESPACE','$','外側の空白/BOMを除去しました。');
 const fence=/^\x60\x60\x60json[ \t]*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i.exec(body);
 if(fence){body=fence[1];fix('JSON_FENCE','$','回答全体のJSONコードフェンスを除去しました。');}
 let parsed;
 try{parsed=JSON.parse(body);}catch{error('JSON_PARSE','$','完全な単一JSONとして読み込めません。途中停止・不正な引用符等を確認してください。');return result(null);}
 if(!obj(parsed)){error('ROOT_TYPE','$','単一のJSONオブジェクトが必要です。');return result(null);}
 const rootKeys=['schema_version','variant','case_id','case','summary','research',...sections,'sales_story','complete'];
 function unknown(o,keys,path){for(const k of Object.keys(o))if(!keys.includes(k))warn('UNKNOWN_KEY',path+'.'+k,'未定義のキーはGoogle Sheetsに展開しません。');}
 if(own(parsed,'diagnosis'))error('DIAGNOSIS_FORBIDDEN','diagnosis','B集中型では網羅原稿診断を受け付けません。');
 unknown(parsed,rootKeys,'$');
 for(const k of rootKeys)if(!own(parsed,k))error('REQUIRED_KEY',k,'必須キーがありません。');
 if(parsed.schema_version!==VERSION)error('SCHEMA_VERSION','schema_version','対応する応答契約ではありません。');
 if(parsed.variant!==VARIANT)error('VARIANT','variant','B集中型の回答ではありません。');
 if(parsed.complete!==true)error('INCOMPLETE','complete','完了フラグがtrueではありません。');
 if(parsed.case_id!==input.case_id)error('CASE_ID','case_id','コピー時の案件IDと一致しません。');
 if(!nonblank(parsed.summary))error('SUMMARY','summary','総括がありません。');
 const out={schema_version:VERSION,variant:VARIANT,case_id:parsed.case_id,summary:parsed.summary,complete:parsed.complete};
 function strArr(v,path,nonempty=false){
  if(!Array.isArray(v)||v.some(x=>!nonblank(x))){error('STRING_ARRAY',path,'空白でない文字列の配列が必要です。');return [];}
  if(nonempty&&!v.length)error('NONEMPTY_ARRAY',path,'必須の根拠が空です。');
  return v.slice();
 }
 function row(v,shape,path){
  if(!obj(v)){error('OBJECT_TYPE',path,'オブジェクトが必要です。');return {};}
  const [s,a,n,x]=shapes[shape].map(split),strings=s||[],arrays=a||[],required=n||[],special=x||[];
  unknown(v,[...strings,...arrays,...special],path);
  const o={};
  for(const k of strings){
   const p=path+'.'+k;
   if(!own(v,k)||typeof v[k]!=='string'){error('STRING_TYPE',p,'必須の文字列がありません。');continue;}
   o[k]=v[k];
   if(!nonblank(v[k])){
    if(required.includes(k))error('NONEMPTY_STRING',p,'主要内容が空です。');
    else if(k!=='draft')warn('EMPTY_TEXT',p,'空欄の理由を確認してください。');
   }
  }
  for(const k of arrays)o[k]=strArr(v[k],path+'.'+k,(shape==='sources'&&k==='facts')||(shape==='strengths'&&k==='refs'));
  if(shape==='strengths')o.comparison=row(v.comparison,'comparison',path+'.comparison');
  if(shape==='proposals'){
   o.rank=v.rank;o.no=v.no;
   if(!Number.isSafeInteger(v.rank)||v.rank<1)error('RANK',path+'.rank','順位は正整数です。');
   if(v.no!==null)error('PROPOSAL_NO',path+'.no','B集中型ではnoはnullです。');
  }
  return o;
 }
 out.case=row(parsed.case,'case','case');out.research=row(parsed.research,'research','research');
 for(const k of sections){
  if(!Array.isArray(parsed[k])){error('OBJECT_ARRAY',k,'オブジェクトの配列が必要です。');out[k]=[];continue;}
  out[k]=parsed[k].map((v,i)=>row(v,k,k+'['+i+']'));
 }
 out.sales_story=strArr(parsed.sales_story,'sales_story');
 if(out.sales_story.length!==6)error('STORY_LENGTH','sales_story','商談ストーリーは6段階です。');
 if(errors.length)return result(null);
 function en(v,values,path){if(!values.includes(v))error('ENUM',path,'契約の分類値と一致しません。');}
 en(out.research.company_status,statuses,'research.company_status');en(out.research.comparison_status,statuses,'research.comparison_status');
 for(const k of ['company_status','comparison_status'])if(out.research[k]!=='成立')warn('RESEARCH_LIMIT','research.'+k,'調査の成立状況と制約を確認してください。');
 if(!['AI選定型','人間指定型','併用型'].includes(out.research.benchmark_mode)||nonblank(input.benchmark_mode)&&norm(input.benchmark_mode)!==norm(out.research.benchmark_mode))warn('BENCHMARK_MODE','research.benchmark_mode','指定方式との差・暫定方式の理由を確認してください。');
 if(norm(out.case.company)!==norm(input.target_company_name)){
  requiresCaseConfirmation=true;warn('CASE_COMPANY_CONFIRM','case.company','入力企業名との差があります。同一法人か確認するまで生成できません。');
 }
 for(const [a,k] of [['job_title','job'],['work_location','location'],['employment_type_hint','employment']]){
  if(nonblank(input[a])&&norm(input[a])!==norm(out.case[k]))warn('CASE_TEXT_DIFF','case.'+k,'入力との表記差があります。募集単位・適用範囲を確認してください。');
 }
 const hasJ=!!input.job_text.trim()&&!/^［求人原稿全文の貼り付けなし/.test(input.job_text.trim());
 if(!hasJ)warn('NO_ORIGINAL','input.job_text','元原稿なしの暫定分析です。F起動は対象外です。');
 const maps={};
 for(let j=0;j<sections.length;j++){
  const k=sections[j],p=prefixes[j],map=new Map(),numbers=new Set();maps[p]=map;
  if(!out[k].length)warn('EMPTY_SECTION',k,'該当なし・未成立の理由を調査制約で確認してください。');
  out[k].forEach((v,i)=>{
   const path=k+'['+i+'].id',n=Number(v.id.slice(1));
   if(!validId(v.id,p)){error('ID_FORMAT',path,'ID形式が不正です。');return;}
   if(map.has(v.id)||numbers.has(n))error('DUPLICATE_ID',path,'同種のID番号が重複しています。');
   map.set(v.id,v);numbers.add(n);
   if(n!==i+1&&p!=='P')warn('ID_SEQUENCE',path,'連番/順序に差があります。IDは変更しません。');
   if(p==='P'&&(v.rank!==i+1||n!==v.rank))error('RANK_SEQUENCE',path,'提案IDと順位が1からの連番ではありません。');
  });
 }
 let referenceCount=0;
 function refs(arr,allowed,path){
  const seen=new Set();
  for(let i=0;i<arr.length;i++){
   const id=arr[i],p=id[0];referenceCount++;
   if(seen.has(id))warn('DUPLICATE_REF',path,'同じ参照が複数あります。');
   seen.add(id);
   if(id==='J'&&allowed.includes('J')){
    if(!hasJ)error('J_MISSING',path+'['+i+']','元原稿が存在しません。');
   }else if(!allowed.includes(p)||!maps[p]||!maps[p].has(id)){
    error('REF_MISSING',path+'['+i+']','参照の種類または参照先が不正です。');
   }
  }
 }
 const urls=new Set();
 out.sources.forEach((s,i)=>{
  const p='sources['+i+']';
  if(!['対象法人','一般情報'].includes(s.scope)&&!maps.B.has(s.scope))error('SOURCE_SCOPE',p+'.scope','対象区分または比較先IDが不正です。');
  en(s.access,['全体確認','部分確認'],p+'.access');
  const n=normalizeSourceUrl(s.url);
  if(n.changed){s.url=n.value;fix('SOURCE_URL',p+'.url','URLの同一Markdown外装/外側空白を除去しました。');}
  if(n.linkable)linkableSourceIds.push(s.id);
  else warn('URL_TEXT_ONLY',p+'.url','URL形式が曖昧または未対応です。原文を文字列として保持します。');
  if(urls.has(s.url))warn('DUPLICATE_URL',p+'.url','同一URLの別IDがあります。統合しません。');
  urls.add(s.url);
 });
 out.benchmarks.forEach((v,i)=>{
  const p='benchmarks['+i+']';refs(v.refs,['S'],p+'.refs');
  if(!v.refs.length||v.refs.some(id=>maps.S.has(id)&&maps.S.get(id).scope!==v.id))warn('BENCHMARK_EVIDENCE',p+'.refs','比較先の根拠範囲を確認してください。');
 });
 out.strengths.forEach((v,i)=>{
  const p='strengths['+i+']',c=v.comparison;
  en(v.kind,['強み','訴求機会','弱み・確認機会'],p+'.kind');
  refs(v.refs,['J','S'],p+'.refs');refs(v.questions,['Q'],p+'.questions');
  if(!v.refs.some(id=>id==='J'&&hasJ||maps.S.has(id)&&maps.S.get(id).scope==='対象法人')||v.refs.some(id=>maps.S.has(id)&&!['対象法人','一般情報'].includes(maps.S.get(id).scope)))error('DIRECT_EVIDENCE',p+'.refs','自社の直接根拠が必要です。他社の根拠で代用できません。');
  en(c.status,comparisons,p+'.comparison.status');en(c.position,['相対的な強み','共通の魅力','弱み','比較未確認'],p+'.comparison.position');
  refs(c.benchmarks,['B'],p+'.comparison.benchmarks');refs(c.refs,['S'],p+'.comparison.refs');
  const compared=['直接比較','参考比較'].includes(c.status);
  if((compared&&(!c.benchmarks.length||!c.refs.length||!c.refs.some(id=>maps.S.has(id)&&c.benchmarks.includes(maps.S.get(id).scope))))||(!compared&&c.position!=='比較未確認')||c.refs.some(id=>maps.S.has(id)&&maps.B.has(maps.S.get(id).scope)&&!c.benchmarks.includes(maps.S.get(id).scope)))warn('COMPARISON_EVIDENCE',p+'.comparison','比較条件・根拠・位置づけの整合を確認してください。');
 });
 out.targets.forEach((v,i)=>{const p='targets['+i+']';refs(v.strengths,['H'],p+'.strengths');refs(v.benchmarks,['B'],p+'.benchmarks');refs(v.refs,['J','S'],p+'.refs');refs(v.questions,['Q'],p+'.questions');});
 out.proposals.forEach((v,i)=>{const p='proposals['+i+']';en(v.type,['原稿改善','条件見直し','ターゲット・選考','商談・素材収集'],p+'.type');refs(v.refs,['J','S'],p+'.refs');refs(v.strengths,['H'],p+'.strengths');refs(v.targets,['T'],p+'.targets');refs(v.questions,['Q'],p+'.questions');});
 out.questions.forEach((v,i)=>refs(v.related,['H','T','P'],'questions['+i+'].related'));
 const pairs=new Set();
 for(const k of ['strengths','targets','proposals'])out[k].forEach(v=>v.questions.forEach(q=>{
  if(maps.Q.has(q)&&!maps.Q.get(q).related.includes(v.id))pairs.add(v.id+' / '+q);
 }));
 for(const q of out.questions)for(const id of q.related){
  const v=maps[id[0]]&&maps[id[0]].get(id);
  if(v&&Array.isArray(v.questions)&&!v.questions.includes(q.id))pairs.add(id+' / '+q.id);
 }
 for(const p of pairs)warn('QUESTION_ONE_WAY',p,'確認質問の参照が片方向です。逆参照を補完しません。');
 if(!out.strengths.length)warn('STRENGTH_UNESTABLISHED','strengths','企業強み分析は未成立の暫定結果です。');
 if((sections.some(k=>!out[k].length)||out.research.company_status!=='成立'||out.research.comparison_status!=='成立')&&!out.research.limitations.length)warn('LIMITATIONS_MISSING','research.limitations','未成立・該当なしの理由を確認してください。');
 if(out.targets.length&&(out.targets.length<2||out.targets.length>3))warn('TARGET_COUNT','targets','ターゲット数の目安との差があります。');
 if(Number.isSafeInteger(input.proposal_count)&&input.proposal_count>=0&&out.proposals.length>input.proposal_count)warn('PROPOSAL_COUNT','proposals','重点提案数の目安を超えています。');
 const ranges={50:[40,70],100:[80,130],150:[120,180]},range=ranges[input.proposal_length];
 if(Array.isArray(range))out.proposals.forEach((v,i)=>{if(v.draft.trim()&&(v.draft.length<range[0]||v.draft.length>range[1]))warn('DRAFT_LENGTH','proposals['+i+'].draft','文案の指定長は目安です。');});
 counts={sources:out.sources.length,facts:out.sources.reduce((n,s)=>n+s.facts.length,0),benchmarks:out.benchmarks.length,strengths:out.strengths.length,targets:out.targets.length,proposals:out.proposals.length,questions:out.questions.length,story:out.sales_story.length,references:referenceCount};
 return result(out);
}
return {VERSION,VARIANT,PROMPT_VERSION,parseBResponse,normalizeSourceUrl,isSafeUrl};
});