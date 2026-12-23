/* B connection candidate. Explicit release gate; never use a URL from user input. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BTransport=api;})(globalThis,function(){
'use strict';
const ENABLED=true; // v3.11.0 / deployment 21; controlled production trial. Set false to stop new B clients.
const GAS_VERSIONS=Object.freeze(['3.11.0','3.12.0','3.13.0']);
const ORIGIN='https://tsicb.github.io';
const ENDPOINT=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
const REQ=/^req-b-[a-f0-9]{32}$/,CASE=/^case-b-[a-f0-9]{32}$/,TOKEN=/^[a-f0-9]{64}$/,ID=/^[A-Za-z0-9_-]{20,120}$/;
const AUTH=/^auth-b-[a-f0-9]{32}$/;
const preflight=['B_REQUEST_INVALID','B_REQUEST_TOO_LARGE','B_RESPONSE_INVALID','B_COMPANY_CONFIRM','B_CELL_TOO_LONG','WEB_APP_DISABLED','ACCESS_DENIED','ACCESS_KEY_NOT_CONFIGURED'];
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const goodKey=k=>typeof k==='string'&&k.trim().length>=24;
function randomHex(crypto,n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('');}
function authFields(key,crypto){
 if(!goodKey(key))throw Error('社内接続キーを確認してください。');
 return {mode:'auth',auth_id:'auth-b-'+randomHex(crypto,16),callback_token:randomHex(crypto,32),access_key:key.trim(),payload:'{}',callback_origin:ORIGIN,response_mode:'json'};
}
function target(attempt){
 if(!attempt||!REQ.test(attempt.requestId||'')||!TOKEN.test(attempt.callbackToken||''))throw Error('生成要求が不正です。');
 const q=JSON.parse(attempt.payload);
 if(q.request_id!==attempt.requestId||!CASE.test(q.case_id||'')||q.analysis_route!=='B'||q.schema_version!=='b-request-1.0'||q.report_version!=='b-report-1.0')throw Error('生成要求の案件情報を確認してください。');
 return {id:attempt.requestId,token:attempt.callbackToken,caseId:q.case_id};
}
function pollUrl(endpoint,job,callback){
 if(!ENDPOINT.test(endpoint)||!/^jae_b_[a-f0-9]{32}$/.test(callback)||!TOKEN.test(job.token||''))throw Error('結果確認先が不正です。');
 const auth=job.kind==='auth';
 if(!(auth?AUTH:REQ).test(job.id||''))throw Error('結果確認IDが不正です。');
 const u=new URL(endpoint);u.searchParams.set('mode',auth?'auth_result':'result');u.searchParams.set(auth?'auth_id':'request_id',job.id);u.searchParams.set('callback_token',job.token);u.searchParams.set('callback',callback);return u.href;
}
function readAuth(r){
 if(!obj(r)||typeof r.success!=='boolean')return null;
 if(r.success!==true)return {kind:'rejected',message:r.error_code==='ACCESS_DENIED'?'社内接続キーが一致しません。':'接続確認に失敗しました。'};
 if(r.authenticated!==true||r.web_app_enabled!==true||!GAS_VERSIONS.includes(r.app_version))return {kind:'unsupported',message:'B対応GASの稼働を確認できません。BのGoogle Sheetsは送信しません。'};
 return {kind:'authenticated',version:r.app_version,message:'B対応GASへの接続を確認しました。'};
}
function link(v,id,kind){
 if(typeof v!=='string'||!ID.test(id||''))return '';
 try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
  const ok=kind==='sheet'?u.hostname==='docs.google.com'&&new RegExp('^/spreadsheets/d/'+id+'(?:/edit)?/?$').test(u.pathname):u.hostname==='drive.google.com'&&new RegExp('^/drive/(?:u/[0-9]+/)?folders/'+id+'/?$').test(u.pathname);
  return ok?v:'';
 }catch{return '';}
}
function readResult(r,job,direct){
 if(!obj(r)||r.analysis_route!=='B'||typeof r.success!=='boolean')return null;
 if(r.request_id!==job.id&&!(direct&&r.success===false&&r.request_id===undefined&&preflight.includes(r.error_code)))return null;
 if(r.success){
  if(r.case_id!==job.caseId||r.schema_version!=='b-request-1.0'||r.report_version!=='b-report-1.0'||!GAS_VERSIONS.includes(r.app_version)||typeof r.spreadsheet_name!=='string'||!r.spreadsheet_name.trim())return null;
  const sheet=link(r.spreadsheet_url,r.spreadsheet_id,'sheet');
  if(!sheet)return null;
  return {kind:'success',message:'BのGoogle Sheetsを作成しました。',name:r.spreadsheet_name,sheet,folder:link(r.folder_url,r.folder_id,'folder')};
 }
 if(r.error_code==='REQUEST_IN_PROGRESS')return {kind:'pending',message:'同じ要求を処理中です。結果を確認しています。'};
 if(direct&&preflight.includes(r.error_code))return {kind:'rejected',message:r.error_code==='ACCESS_DENIED'?'接続キーが一致しません。再度接続確認してください。':'生成前の確認で停止しました（'+r.error_code+'）。入力・接続状況を確認してください。'};
 return {kind:'uncertain',message:'作成処理から正常な完了を確認できませんでした。保存先と同じ要求の結果を確認してください。',code:typeof r.error_code==='string'&&/^[A-Z_]{1,60}$/.test(r.error_code)?r.error_code:'B_CREATE_FAILED'};
}
function readResume(data,A){
 if(!obj(data)||Object.keys(data).sort().join(',')!=='analysis_route,input,report_version,schema_version'||data.schema_version!=='b-resume-1.0'||data.analysis_route!=='B'||data.report_version!=='b-report-1.0'||!obj(data.input))throw Error('B再分析の入力形式を確認できません。');
 const i=data.input,keys=A.keys.concat(['no_official_website','proposal_count','proposal_length']);
 if(Object.keys(i).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(i,k))||A.keys.some(k=>typeof i[k]!=='string')||typeof i.no_official_website!=='boolean'||!Number.isInteger(i.proposal_count)||!Number.isInteger(i.proposal_length)||!['','正社員','非正規（アルバイト・パート・派遣）'].includes(i.employment_type_hint))throw Error('前回の入力条件が不足・不正です。');
 A.normalizeInput(i,'case-b-'+'0'.repeat(32));
 return {...i};
}
function acceptMessage(e,job,F){
 const d=e.data;
 if(!job||job.kind!=='create'||!job.frame||!F.allowedOrigin(e.origin)||!F.inFrame(e.source,job.frame)||!obj(d)||d.type!=='JOB_APPEAL_B_RESULT'||d.nonce!==job.token)return null;
 return readResult(d.result,job,true);
}
function readPoll(payload,job){
 if(!obj(payload)||payload[job.kind==='auth'?'auth_id':'request_id']!==job.id)return null;
 if(payload.status==='pending')return {kind:'pending'};
 if(payload.status==='complete')return job.kind==='auth'?readAuth(payload.result):readResult(payload.result,job,false);
 // denied/not_found may mean POST has not reached the server, or receipt retention expired.
 // Neither is proof that a spreadsheet was not created.
 return null;
}
// Only one operation per page. Form POST and one JSONP script at a time.
// Dependency injection is for no-network regression tests; the real page supplies its own window.
function createClient({window:w,document:doc,crypto,endpoint,F,A,enabled=ENABLED,notify,now=Date.now}){
 if(!ENDPOINT.test(endpoint))throw Error('接続先が不正です。');
 let active=null,closed=false;
 function disposePoll(j){
  if(j.pollTimer!==null){w.clearTimeout(j.pollTimer);j.pollTimer=null;}
  if(j.script){j.script.remove();j.script=null;}
  if(j.cb){delete w[j.cb];j.cb=null;}
 }
 function clear(j){
  disposePoll(j);if(j.timer!==null)w.clearTimeout(j.timer);if(j.frameElement)j.frameElement.remove();
  j.frame=null;j.frameElement=null;j.timer=null;
 }
 function finish(j,state){if(active!==j)return;active=null;clear(j);notify(state);}
 function schedule(j,ms=2500){
  if(active!==j)return;
  if(j.timer!==null)w.clearTimeout(j.timer);
  j.timer=w.setTimeout(()=>{j.timer=null;poll(j);},ms);
 }
 function poll(j){
  if(active!==j)return;
  if(now()>=j.deadline){finish(j,{kind:j.kind==='auth'?'auth_timeout':'uncertain',message:j.kind==='auth'?'接続確認の応答がありません。':j.kind==='lookup'&&j.sawPending?'作成処理中の応答がありました。再送せず、時間をおいて再度結果を確認してください。':'結果未確定です。再送する前に同じ要求の結果を確認してください。',checkedResult:j.kind==='lookup'&&!j.sawPending});return;}
  const cb='jae_b_'+randomHex(crypto,16),s=doc.createElement('script');j.cb=cb;j.script=s;
  let done=false;
  function receive(payload){
   if(done||active!==j)return;done=true;disposePoll(j);
   const r=readPoll(payload,j);
   if(r&&r.kind==='pending'){j.sawPending=true;notify({kind:'waiting',message:j.kind==='auth'?'接続を確認しています。':'作成処理中です。結果を確認しています。'});}
   else if(r&&(!j.retry||j.sawPending||r.kind==='success'||j.kind==='auth')){
    finish(j,j.kind==='lookup'?{...r,checkedResult:true}:r);return;
   }
   schedule(j);
  }
  w[cb]=receive;s.async=true;s.referrerPolicy='no-referrer';s.src=pollUrl(endpoint,j,cb);
  s.onerror=()=>receive(null);j.pollTimer=w.setTimeout(()=>receive(null),8000);
  try{doc.head.appendChild(s);}catch{receive(null);}
 }
 function start(kind,t,fields,retry=false){
  if(!enabled||closed||active)throw Error('接続機能は利用できません。');
  const j={kind,...t,retry,sawPending:false,deadline:now()+(kind==='auth'?45000:kind==='lookup'?45000:420000),timer:null,pollTimer:null,script:null,cb:null,frameElement:null,frame:null};
  active=j;notify({kind:'waiting',message:kind==='resume'?'前回の入力条件を取得しています。':kind==='auth'?'接続確認中です。':kind==='lookup'?'同じ要求の作成結果を確認しています。':'BのGoogle Sheetsの作成を要求しました。'});
  if(fields){
   const iframe=doc.createElement('iframe');iframe.name='jae_b_frame_'+randomHex(crypto,16);iframe.title='Bの接続・作成処理';iframe.hidden=true;iframe.referrerPolicy='no-referrer';
   const form=doc.createElement('form');form.method='POST';form.action=endpoint;form.target=iframe.name;form.acceptCharset='UTF-8';form.hidden=true;
   try{
    doc.body.appendChild(iframe);j.frameElement=iframe;j.frame=iframe.contentWindow;
    for(const [name,value] of Object.entries(fields)){const el=doc.createElement('input');el.type='hidden';el.name=name;el.value=value;form.appendChild(el);}
    doc.body.appendChild(form);form.submit();
   }catch{finish(j,{kind:kind==='resume'?'resume_error':kind==='auth'?'auth_timeout':'uncertain',message:kind==='resume'?'再分析用の読み取り要求を送信できませんでした。':'送信の完了を確認できません。作成結果を確認してください。'});return;}
   finally{form.remove();}
  }
  if(kind==='resume'){if(active===j)j.timer=w.setTimeout(()=>finish(j,{kind:'resume_error',message:'入力条件の取得がタイムアウトしました。元のGoogle Sheets・接続キー・対応GASを確認してください。'}),45000);}
  else schedule(j,1200);
 }
 const message=e=>{const j=active;
 if(j&&j.kind==='resume'){
  if(!F.acceptMessage(e,{frame:j.frame,nonce:j.nonce}))return;
  const r=e.data.result;
  if(!r.success){finish(j,{kind:'resume_error',message:typeof r.message==='string'?r.message:'入力条件を取得できませんでした。'});return;}
  try{finish(j,{kind:'resumed',message:'前回の入力条件を取得しました。',input:readResume(r.data,A)});}catch{finish(j,{kind:'resume_error',message:'取得したB再分析データを確認できません。'});}return;
 }
 const r=acceptMessage(e,j,F);if(!r)return;if(r.kind==='pending'){j.sawPending=true;notify({kind:'waiting',message:r.message});return;}finish(j,r);};
 w.addEventListener('message',message);
 return {
  authenticate(key){const f=authFields(key,crypto);start('auth',{id:f.auth_id,token:f.callback_token},f);},
  resume(target,key){const nonce=randomHex(crypto,16),f=F.requestFields(target,key,nonce);f.mode='b_resume';start('resume',{nonce},f);},
  send(attempt,key,retry=false){const t=target(attempt),f=A.requestFields(attempt,key);f.response_mode='html';start('create',t,f,retry);},
  lookup(attempt){start('lookup',target(attempt),null);},
  busy(){return !!active;},
  cancel(){if(active){const j=active;finish(j,{kind:j.kind==='resume'?'resume_error':j.kind==='auth'?'auth_timeout':'uncertain',message:j.kind==='resume'?'入力条件の読み取りを終了しました。':j.kind==='auth'?'接続確認を終了しました。':'結果確認を終了しました。サーバー側の作成は続く場合があります。'});}},
  close(){closed=true;if(active){const j=active;active=null;clear(j);}w.removeEventListener('message',message);}
 };
}
return {ENABLED,GAS_VERSIONS,ORIGIN,authFields,target,pollUrl,readAuth,readResult,acceptMessage,readPoll,readResume,createClient};
});