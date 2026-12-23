/* B candidate page. GAS transport is gated until approved deployment. */
(function(){
'use strict';
const A=globalThis.BApp,V=globalThis.BResponse,$=id=>document.getElementById(id);
const inputFields=$('inputFields'),raw=$('raw'),prepare=$('prepare'),edit=$('edit'),copy=$('copy'),validate=$('validate');
let snapshot=null,validated=null,validationRaw='',busy=false,epoch=0;
const T=globalThis.BTransport,F=globalThis.Followup;
let client=null,authKey='',operation='',attempt=null,outcome='',checkedSinceSend=false,bootEpoch=0,resumeTarget=null;
const enabled=T.ENABLED&&window.top===window&&location.origin===A.ORIGIN;
function status(id,message,kind=''){const el=$(id);el.textContent=message;el.className='status'+(kind?' '+kind:'');}
function values(){const out={};for(const k of A.keys)out[k]=$(k).value;out.proposal_count=$('proposal_count').value;out.proposal_length=$('proposal_length').value;out.no_official_website=$('no_official_website').checked;return out;}
function syncOfficial(){ $('target_company_url').disabled=!!snapshot||$('no_official_website').checked; }
function clearValidation(){validated=null;validationRaw='';$('result').hidden=true;$('caseConfirm').checked=false;$('caseConfirmRow').hidden=true;$('counts').replaceChildren();$('issues').replaceChildren();$('summaryText').textContent='';status('validationStatus','');status('readyStatus','');}
function validatedReady(){return !!(snapshot&&validated&&validationRaw===raw.value&&validated.ok&&(validated.canGenerate||validated.requiresCaseConfirmation&&$('caseConfirm').checked));}
function authenticated(){return !!(client&&authKey&&authKey===$('gasKey').value.trim());}
function sync(){
 const H=globalThis.ModeHandoff;$('modeB').disabled=false;$('modeA').disabled=H.bBusy({busy,operation,resumeTarget,attempt,outcome});
 const transmitting=!!operation,locked=!!attempt;
 inputFields.disabled=!!snapshot||busy||transmitting;prepare.disabled=!!snapshot||busy||transmitting||!!resumeTarget;edit.disabled=!snapshot||busy||transmitting||locked;copy.disabled=!snapshot||busy||transmitting;
 raw.disabled=locked||transmitting;$('caseConfirm').disabled=locked||transmitting;validate.disabled=!snapshot||!raw.value.trim()||busy||transmitting||locked;$('reset').disabled=transmitting||busy||!!(attempt&&!['success','rejected'].includes(outcome));syncOfficial();
 $('gasKey').disabled=!enabled||!client||transmitting;$('authenticate').disabled=!enabled||!client||transmitting||$('gasKey').value.trim().length<24;
 $('create').disabled=!enabled||!authenticated()||!validatedReady()||locked||transmitting||busy;
 $('checkResult').hidden=!attempt||outcome==='success';$('checkResult').disabled=!enabled||!client||!attempt||transmitting||outcome==='success';
 $('retryCreate').hidden=!attempt||!['uncertain','rejected'].includes(outcome);$('retryCreate').disabled=!enabled||!authenticated()||!attempt||transmitting||!(outcome==='rejected'||outcome==='uncertain'&&checkedSinceSend);
 $('cancelWait').hidden=!transmitting;$('cancelWait').disabled=!transmitting;
 $('attemptNote').hidden=!attempt||outcome==='success';
 $('resumePanel').hidden=!resumeTarget;$('resumeLoad').disabled=!enabled||!client||!resumeTarget||transmitting||busy||!!snapshot||!!attempt||$('gasKey').value.trim().length<24;$('resumeClear').disabled=transmitting||busy;
}
function ready(){const ok=validatedReady();status('readyStatus',ok?enabled?(authenticated()?'分析結果の検証と接続確認が完了しました。':'分析結果の検証が完了しました。接続を確認してください。'):'分析結果の検証が完了しました。GAS接続は未稼働です。':'',ok?'ok':'');}
function clearAttempt(){attempt=null;outcome='';checkedSinceSend=false;$('created').hidden=true;$('createdName').textContent='';for(const id of ['sheetLink','folderLink']){$(id).removeAttribute('href');$(id).hidden=true;}status('createStatus','');}
function transportUpdate(s){
 if(s.kind==='waiting'){status(operation==='resume'?'resumeStatus':operation==='auth'?'authStatus':'createStatus',s.message);sync();return;}
 const op=operation;operation='';
 if(op==='resume'){
  if(s.kind==='resumed'){
   const input=s.input;for(const k of A.keys)$(k).value=input[k];$('no_official_website').checked=input.no_official_website;$('proposal_count').value=String(input.proposal_count);$('proposal_length').value=String(input.proposal_length);raw.value='';clearValidation();resumeTarget=null;status('inputStatus','前回のB入力を復元しました。調査基準日（'+input.research_date+'）も前回値です。必要に応じて更新し、新しいプロンプトを作成してください。','ok');
  }else status('resumeStatus',s.message,'error');
 }else if(op==='auth'){
  authKey=s.kind==='authenticated'?$('gasKey').value.trim():'';
  status('authStatus',s.message,authKey?'ok':'error');
 }else{
  outcome=s.kind;
  if(op==='lookup')checkedSinceSend=s.kind==='uncertain'&&s.checkedResult===true;
  if(s.kind==='success'){
   $('createdName').textContent=s.name;$('created').hidden=false;
   $('sheetLink').href=s.sheet;$('sheetLink').hidden=false;
   if(s.folder){$('folderLink').href=s.folder;$('folderLink').hidden=false;}
  }
  if(s.kind==='rejected'){authKey='';status('authStatus','再送前に接続を確認してください。');}
  status('createStatus',s.message+(s.code?'（'+s.code+'）':''),s.kind==='success'?'ok':'error');
 }
 ready();sync();
}
function authenticate(){
 if(!enabled||!client||operation)return;authKey='';operation='auth';sync();
 try{client.authenticate($('gasKey').value);}catch(e){operation='';status('authStatus',e.message,'error');ready();sync();}
}
function send(retry){
 if(!enabled||!authenticated()||operation||busy)return;
 if(retry){
  if(!attempt||!(outcome==='rejected'||outcome==='uncertain'&&checkedSinceSend))return;
  if(!confirm('同じ要求IDで再送します。作成済みファイルや進行中の処理がないことを確認しましたか？ 古い結果が失われている場合などは二重作成の可能性があります。'))return;
 }else{
  if(attempt||!validatedReady())return;
  try{attempt=A.buildRequest(snapshot,raw.value,$('caseConfirm').checked,new Date(),crypto,V);}catch(e){status('createStatus',e.message,'error');return;}
 }
 checkedSinceSend=false;operation='create';outcome='waiting';sync();
 try{client.send(attempt,$('gasKey').value,retry);}catch(e){operation='';outcome='uncertain';status('createStatus','送信を確認できませんでした。同じ要求の結果を確認してください。','error');sync();}
}
function lookup(){
 if(!enabled||!client||operation||!attempt||outcome==='success')return;
 checkedSinceSend=false;operation='lookup';sync();
 try{client.lookup(attempt);}catch{operation='';outcome='uncertain';status('createStatus','結果確認を開始できませんでした。','error');sync();}
}
function loadResume(){
 if(!enabled||!client||!resumeTarget||operation||busy||snapshot||attempt)return;
 if((values().target_company_name||values().job_title||values().job_text||raw.value)&&!confirm('現在のB画面の入力・回答を前回の分析条件に置き換えますか？'))return;
 operation='resume';sync();
 try{client.resume(resumeTarget,$('gasKey').value);}catch(e){operation='';status('resumeStatus',e.message,'error');sync();}
}
async function copyPrompt(){
 if(!snapshot)return;
 const current=snapshot,attempt=epoch;
 try{await navigator.clipboard.writeText(current.prompt);if(snapshot===current&&epoch===attempt)status('inputStatus','プロンプトをコピーしました。新規Geminiチャットに貼り付けてください。','ok');}
 catch{if(snapshot!==current||epoch!==attempt)return;$('promptDetails').open=true;$('prompt').focus();$('prompt').select();status('inputStatus','自動コピーできませんでした。表示された全文を手動でコピーしてください。');}
}
async function preparePrompt(){
 if(snapshot||busy||operation||resumeTarget)return;
 const attempt=++epoch, captured=values();busy=true;sync();
 status('inputStatus','固定プロンプトを読み込んでいます。');
 try{
  const res=await fetch(A.TEMPLATE_PATH,{cache:'no-store'});if(!res.ok)throw Error('固定プロンプトを取得できません。');
  const template=await res.text();if(attempt!==epoch)return;
  snapshot=A.createSnapshot(captured,template,new Date(),crypto);
  $('prompt').value=snapshot.prompt;$('snapshotLabel').textContent='確定した案件：'+snapshot.input.target_company_name+' / '+snapshot.input.job_title+'（'+snapshot.input.case_id+'）';
  clearValidation();await copyPrompt();
 }catch(e){if(attempt===epoch)status('inputStatus',e.message||'プロンプトを準備できません。','error');}
 finally{if(attempt===epoch){busy=false;sync();}}
}
function unlock(resetAll){
 epoch++;busy=false;clearAttempt();snapshot=null;$('prompt').value='';$('snapshotLabel').textContent='';$('promptDetails').open=false;clearValidation();
 if(resetAll){resumeTarget=null;for(const k of A.keys)$(k).value='';$('no_official_website').checked=false;$('benchmark_mode').value=A.modes[0];$('web_research_mode').value=A.webModes[1];$('research_date').value=A.jstDate(new Date());$('proposal_count').value='5';$('proposal_length').value='100';raw.value='';}
 status('inputStatus',resetAll?'新規案件に切り替えました。':'入力の確定を解除しました。再度プロンプトを準備してください。以前の回答は新しい案件IDには適合しません。');sync();
}
function renderValidation(){
 if(!snapshot)return;
 clearValidation();validationRaw=raw.value;
 const v=V.parseBResponse(validationRaw,snapshot.input);validated=v;$('result').hidden=false;
 status('validationStatus',v.ok?(v.requiresCaseConfirmation?'構造合格・企業名の確認が必要です。':'構造検証合格。'):'構造検証停止：'+v.errors.length+'件。',v.ok?'ok':'error');
 if(v.data){$('summaryText').textContent=v.data.summary;$('caseConfirmRow').hidden=!v.requiresCaseConfirmation;
 const labels={sources:'参照ソース',facts:'確認事実',benchmarks:'比較対象',strengths:'強み・課題',targets:'戦略',proposals:'重点提案',questions:'質問',story:'商談段階',references:'参照'};
 for(const [k,n] of Object.entries(v.counts)){const box=document.createElement('div');box.className='metric';const title=document.createElement('span');title.textContent=labels[k]||k;const val=document.createElement('strong');val.textContent=String(n);box.append(title,val);$('counts').append(box);}
 }
 for(const [label,arr] of [['停止',v.errors],['参考',v.warnings],['補正',v.normalized]])for(const issue of arr){const li=document.createElement('li');li.textContent=label+'｜'+issue.path+'：'+issue.message;$('issues').append(li);}
 if(!v.errors.length&&!v.warnings.length&&!v.normalized.length){const li=document.createElement('li');li.textContent='問題・補正なし';$('issues').append(li);}
 ready();sync();
}
prepare.addEventListener('click',preparePrompt);copy.addEventListener('click',copyPrompt);
edit.addEventListener('click',()=>{if(confirm('入力の確定を解除します。次回コピー時に新しい案件IDを発行します。よろしいですか？'))unlock(false);});
$('reset').addEventListener('click',()=>{if(operation||busy||attempt&&!['success','rejected'].includes(outcome))return;const warning=attempt&&!['success','rejected'].includes(outcome)?'作成結果が未確認です。新規案件にすると同じ要求の確認情報が失われます。保存先を確認済みですか？ ':'';
 if(confirm(warning+'このBページの入力・回答を消去して新規案件にしますか？'))unlock(true);});
$('no_official_website').addEventListener('change',()=>{if($('no_official_website').checked&&$('target_company_url').value.trim()){$('no_official_website').checked=false;status('inputStatus','公式URLを消してから指定してください。','error');}syncOfficial();});
raw.addEventListener('input',()=>{clearValidation();sync();});validate.addEventListener('click',renderValidation);$('caseConfirm').addEventListener('change',()=>{ready();sync();});
$('gasKey').addEventListener('input',()=>{authKey='';status('authStatus','接続キーの変更後は再度接続確認してください。');ready();sync();});
$('resumeLoad').addEventListener('click',loadResume);$('resumeClear').addEventListener('click',()=>{if(operation||busy)return;resumeTarget=null;status('inputStatus','新規入力に切り替えました。');sync();});
$('authenticate').addEventListener('click',authenticate);$('create').addEventListener('click',()=>send(false));$('checkResult').addEventListener('click',lookup);$('retryCreate').addEventListener('click',()=>send(true));$('cancelWait').addEventListener('click',()=>{if(client)client.cancel();});
window.addEventListener('beforeunload',e=>{if(attempt&&!['success','rejected'].includes(outcome)){e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{resumeTarget=null;bootEpoch++;if(client)client.close();client=null;authKey='';operation='';$('gasKey').value='';sync();});
window.addEventListener('pageshow',e=>{if(e.persisted){if(attempt&&!['success','rejected'].includes(outcome)){outcome='uncertain';checkedSinceSend=false;status('createStatus','同じ要求の結果を再度確認してください。');}boot();}});
function boot(){
 if(!enabled)return;
 const bootId=++bootEpoch;
 $('releaseNotice').textContent='B専用分析。入力・回答・作成要求はページ内のみで保持します。接続確認後にSheets作成を行ってください。';
 fetch('./index.html',{cache:'no-store',credentials:'same-origin',referrerPolicy:'no-referrer'}).then(async res=>{if(!res.ok)throw Error('endpoint');
  const endpoint=F.endpointFromA(await res.text());if(bootId!==bootEpoch)return;
  client=T.createClient({window,document,crypto,endpoint,F,A,enabled,notify:transportUpdate});
  if(!$('gasKey').value){try{$('gasKey').value=F.storedKey(window.localStorage);}catch{}}
  status('authStatus','社内接続を確認してください。');sync();
 }).catch(()=>{if(bootId!==bootEpoch)return;status('authStatus','通常分析Aの接続先を確認できません。','error');sync();});
}
const H=globalThis.ModeHandoff;
function switchBlocked(){return window.top!==window||location.origin!==A.ORIGIN||H.bBusy({busy,operation,resumeTarget,attempt,outcome});}
function switchLoss(){const v=values();return H.bLoss({snapshot,raw:raw.value,attempt,custom:v.benchmark_mode!==A.modes[0]||!!v.designated_benchmarks.trim()||!!v.comparison_focus.trim()||v.research_date!==A.jstDate(new Date())});}
function acknowledgeLoss(){return !switchLoss()||confirm('Bの生成済みプロンプト・回答・結果確認情報・B専用設定はAに引き継がれません。必要な内容を保存しましたか？');}
let reviewedA=null;
async function goA(useB){
 if(switchBlocked())return;
 if(!acknowledgeLoss())return;
 try{
  if(!useB){sessionStorage.removeItem(H.KEY);location.assign('./index.html');return;}
  const stored=H.savedA(window.localStorage);
  if(reviewedA&&(stored.key!==reviewedA.key||stored.raw!==reviewedA.raw))throw Error('保存済みAが変化しました。もう一度切替を選んでください。');
  if(H.aBusy(stored.data))throw Error('Aに作成結果未確認の案件があります。保存済みAを開いて確認してください。');
  const captured=values();busy=true;sync();
  const stamp=await H.fingerprint(stored,crypto);
  const fresh=H.savedA(window.localStorage);
  if(fresh.key!==stored.key||fresh.raw!==stored.raw||JSON.stringify(values())!==JSON.stringify(captured)||operation||attempt&&!['success','rejected'].includes(outcome))throw Error('入力または保存済みAが変わりました。切替を中止します。');
  H.store(sessionStorage,H.make('B','A',captured,Date.now(),stamp));location.assign('./index.html?switch=1');
 }catch(e){status('inputStatus','方式切替：'+e.message,'error');}
 finally{busy=false;reviewedA=null;sync();}
}
$('modeB').onclick=()=>{};
$('modeA').onclick=()=>{if(switchBlocked())return;try{reviewedA=H.savedA(window.localStorage);if(H.savedHasInput(reviewedA)||H.aBusy(reviewedA.data)){
 $('modeDialogText').textContent=H.aBusy(reviewedA.data)?'保存済みAに作成結果未確認の案件があります。既存Aを開いて確認してください。':'Aに保存された案件があります。Bの入力で開始すると保存済みAの入力・回答が置き換わります。';
 $('modeUseB').disabled=H.aBusy(reviewedA.data);$('modeDialog').showModal();
 }else goA(true);}catch(e){status('inputStatus','方式切替：'+e.message,'error');}};
$('modeUseB').onclick=()=>{$('modeDialog').close();goA(true);};
$('modeUseSaved').onclick=()=>{$('modeDialog').close();goA(false);};
$('modeCancel').onclick=()=>{reviewedA=null;$('modeDialog').close();};
$('modeDialog').addEventListener('cancel',()=>{reviewedA=null;});
function receiveHandoff(){
 if(window.top!==window||location.origin!==A.ORIGIN)return false;
 const explicit=H.isSwitch(location.search);let x=null;
 try{x=H.take(sessionStorage,'B',Date.now(),explicit);if(explicit)history.replaceState(null,'',location.pathname);if(x){for(const [k,v] of Object.entries(x.input)){if(k==='no_official_website')$(k).checked=v;else $(k).value=v;}status('inputStatus','Aの共通入力を引き継ぎました。','ok');}}
 catch(e){if(explicit)try{history.replaceState(null,'',location.pathname)}catch{}status('inputStatus','方式切替：'+e.message,'error');}
 return explicit;
}
$('research_date').value=A.jstDate(new Date());
const wasSwitch=receiveHandoff();
if(!wasSwitch&&location.search&&window.top===window&&location.origin===A.ORIGIN){
 const original=location.href;
 try{history.replaceState(null,'',location.pathname);resumeTarget=F.parseLink(original);
  $('connectionDetails').open=true;
  status('resumeStatus',enabled?'前回のBのGoogle Sheetsを指定しました。接続キーを確認して読み込んでください。':'B再分析の接続は現在未稼働です。');
 }catch{resumeTarget=null;status('inputStatus','再分析リンクを確認できません。元のGoogle SheetsのBリンクから開いてください。','error');}
}
sync();boot();
})();