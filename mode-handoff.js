/* A/B same-tab workflow candidate. Only common inputs enter sessionStorage. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ModeHandoff=api;})(globalThis,function(){
'use strict';
const KEY='jae_mode_handoff_v1',TTL=300000,MAX=2000000;
const A_KEYS=["job_appeal_prompt_maker_v5_3","job_appeal_prompt_maker_v5_2_1","job_appeal_prompt_maker_v5_1","job_appeal_prompt_maker_v5_0","job_appeal_prompt_maker_v4_6","job_appeal_prompt_maker_v4_5","job_appeal_prompt_maker_v4_4","job_appeal_prompt_maker_v4_3","job_appeal_prompt_maker_v4_2","job_appeal_prompt_maker_v4_1","job_appeal_prompt_maker_v4_0","job_appeal_prompt_maker_v3_6","job_appeal_prompt_maker_v3_5","job_appeal_prompt_maker_v3_4","job_appeal_prompt_maker_v3_3","job_appeal_prompt_maker_v3_2","job_appeal_prompt_maker_v3_1","job_appeal_prompt_maker_v3_0","job_appeal_prompt_maker_v2_4","job_appeal_prompt_maker_v2_3","job_appeal_prompt_maker_v2_2"];
const fields=[['targetCompanyName','target_company_name'],['jobTitle','job_title'],['workLocation','work_location'],['employmentTypeHint','employment_type_hint'],['jobUrl','job_url'],['jobText','job_text'],['targetCompanyUrl','target_company_url'],['noOfficialWebsite','no_official_website'],['companyUrls','additional_company_urls'],['entityNotes','entity_notes'],['target','target_persona'],['proposalCount','proposal_count'],['textLength','proposal_length'],['webMode','web_research_mode']];
const webA=['specified','balanced','broad'],webB=['指定URL・公式ドメイン中心','公式情報優先＋信頼できる補足','一般Webを広く調査'];
const modes=['A','B'],own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function canonical(route,v){
 if(!modes.includes(route)||!v||typeof v!=='object')throw Error('入力形式を確認してください。');
 const out={};for(const [a,b] of fields){const k=route==='A'?a:b;const value=v[k];if(a==='noOfficialWebsite'){if(typeof value!=='boolean')throw Error('公式サイト指定を確認してください。');}else if(typeof value!=='string')throw Error('共通入力の形式を確認してください：'+a);out[a]=a==='webMode'&&route==='B'?webA[webB.indexOf(value)]:value;}
 if(!['','正社員','非正規（アルバイト・パート・派遣）'].includes(out.employmentTypeHint)||!['5','7','10'].includes(out.proposalCount)||!['50','100','150'].includes(out.textLength)||!webA.includes(out.webMode))throw Error('引き継げない設定値があります。');
 if(JSON.stringify(out).length>MAX)throw Error('入力が大きすぎるため引き継げません。');return out;
}
function toRoute(route,v){const c=canonical('A',v);if(route==='A')return c;if(route!=='B')throw Error('方式が不正です。');return Object.fromEntries(fields.map(([a,b])=>[b,a==='webMode'?webB[webA.indexOf(c[a])]:c[a]]));}
function hasInput(c){return fields.slice(0,11).some(([k])=>k==='noOfficialWebsite'?c[k]===true:!!String(c[k]||'').trim());}
function aBusy(d){return !!(d&&(d.pendingGasRequestId||d.lastReportResult?.indeterminate||d.lastReportResult?.pending));}
function aProgress(d){return !!(d&&(d.researchSent||d.proSent||d.researchJsonInput||d.jsonInput||d.gasRequestId||d.lastReportResult||d.promptCopyRecord?.research||d.promptCopyRecord?.analysis));}
function bBusy(s){return !!(s.busy||s.operation||s.resumeTarget||s.attempt&&!['success','rejected'].includes(s.outcome));}
function bLoss(s){return !!(s.snapshot||s.raw||s.attempt||s.custom);}
function savedA(storage){for(const k of A_KEYS){const raw=storage.getItem(k);if(raw){try{const data=JSON.parse(raw);if(data&&typeof data==='object'&&!Array.isArray(data))return {key:k,raw,data};}catch{}}}return {key:'',raw:'',data:null};}
async function fingerprint(s,cryptoProvider){const bytes=new TextEncoder().encode(s.key+'\n'+s.raw);const hash=await cryptoProvider.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');}
function savedHasInput(s){return !!(s.data&&(hasInput(s.data)||aProgress(s.data)));}
function make(from,to,values,now,stamp=''){
 if(!modes.includes(from)||!modes.includes(to)||from===to||!Number.isSafeInteger(now)||now<0||(to==='A'?!/^[a-f0-9]{64}$/.test(stamp):stamp!==''))throw Error('引き継ぎ条件を確認してください。');
 return {version:1,from,to,created:now,stamp,input:canonical(from,values)};
}
function store(storage,record){const raw=JSON.stringify(record);storage.setItem(KEY,raw);if(storage.getItem(KEY)!==raw)throw Error('引き継ぎを保存できませんでした。');}
function take(storage,to,now,explicit){
 const raw=storage.getItem(KEY);storage.removeItem(KEY);
 if(!explicit)return null;
 if(!raw||raw.length>MAX+2000)throw Error('引き継ぎ情報がありません。');
 let p;try{p=JSON.parse(raw);}catch{throw Error('引き継ぎ情報が破損しています。');}
 if(!p||Object.keys(p).sort().join(',')!=='created,from,input,stamp,to,version'||p.version!==1||p.to!==to||p.from!==(to==='A'?'B':'A')||!Number.isSafeInteger(p.created)||p.created>now||now-p.created>TTL||Object.keys(p.input||{}).length!==fields.length||fields.some(([a])=>!own(p.input,a))||(to==='A'?!/^[a-f0-9]{64}$/.test(p.stamp):p.stamp!==''))throw Error('引き継ぎ情報の期限・形式を確認してください。');
 return {input:toRoute(to,p.input),stamp:p.stamp};
}
function isSwitch(search){return search==='?switch=1';}
function nav(route){return '<nav class="ab-modes" aria-label="分析方式"><button type="button" id="modeA" '+(route==='A'?'aria-current="page"':'')+'>A｜総合分析<small>AI 2回・原稿診断＋企業強み</small></button><button type="button" id="modeB" '+(route==='B'?'aria-current="page"':'')+'>B｜企業強み集中型（試用）<small>AI 1回・魅力発掘と採用戦略</small></button></nav>';}
return Object.freeze({KEY,TTL,fields,A_KEYS,canonical,toRoute,hasInput,aBusy,aProgress,bBusy,bLoss,savedA,savedHasInput,fingerprint,make,store,take,isSwitch,nav});
});
