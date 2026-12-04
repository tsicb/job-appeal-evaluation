/* B candidate page. No network except pinned prompt fetch. No storage or GAS writes. */
(function(){
'use strict';
const A=globalThis.BApp,V=globalThis.BResponse,$=id=>document.getElementById(id);
const inputFields=$('inputFields'),raw=$('raw'),prepare=$('prepare'),edit=$('edit'),copy=$('copy'),validate=$('validate');
let snapshot=null,validated=null,validationRaw='',busy=false,epoch=0;
function status(id,message,kind=''){const el=$(id);el.textContent=message;el.className='status'+(kind?' '+kind:'');}
function values(){const out={};for(const k of A.keys)out[k]=$(k).value;out.proposal_count=$('proposal_count').value;out.proposal_length=$('proposal_length').value;out.no_official_website=$('no_official_website').checked;return out;}
function syncOfficial(){ $('target_company_url').disabled=!!snapshot||$('no_official_website').checked; }
function clearValidation(){validated=null;validationRaw='';$('result').hidden=true;$('caseConfirm').checked=false;$('caseConfirmRow').hidden=true;$('counts').replaceChildren();$('issues').replaceChildren();$('summaryText').textContent='';status('validationStatus','');status('readyStatus','');}
function sync(){inputFields.disabled=!!snapshot||busy;prepare.disabled=!!snapshot||busy;edit.disabled=!snapshot||busy;copy.disabled=!snapshot||busy;validate.disabled=!snapshot||!raw.value.trim()||busy;syncOfficial();$('create').disabled=true;}
function ready(){const ok=validated&&validationRaw===raw.value&&validated.ok&&(validated.canGenerate||validated.requiresCaseConfirmation&&$('caseConfirm').checked);status('readyStatus',ok?'帳票化用データの検証が完了しました。GAS接続待ちです。':'',ok?'ok':'');}
async function copyPrompt(){
 if(!snapshot)return;
 const current=snapshot,attempt=epoch;
 try{await navigator.clipboard.writeText(current.prompt);if(snapshot===current&&epoch===attempt)status('inputStatus','プロンプトをコピーしました。新規Geminiチャットに貼り付けてください。','ok');}
 catch{if(snapshot!==current||epoch!==attempt)return;$('promptDetails').open=true;$('prompt').focus();$('prompt').select();status('inputStatus','自動コピーできませんでした。表示された全文を手動でコピーしてください。');}
}
async function preparePrompt(){
 if(snapshot||busy)return;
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
 epoch++;busy=false;snapshot=null;$('prompt').value='';$('snapshotLabel').textContent='';$('promptDetails').open=false;clearValidation();
 if(resetAll){for(const k of A.keys)$(k).value='';$('no_official_website').checked=false;$('benchmark_mode').value=A.modes[0];$('web_research_mode').value=A.webModes[1];$('research_date').value=A.jstDate(new Date());$('proposal_count').value='5';$('proposal_length').value='100';raw.value='';}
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
$('reset').addEventListener('click',()=>{if(confirm('このBページの入力・回答を消去して新規案件にしますか？'))unlock(true);});
$('no_official_website').addEventListener('change',()=>{if($('no_official_website').checked&&$('target_company_url').value.trim()){$('no_official_website').checked=false;status('inputStatus','公式URLを消してから指定してください。','error');}syncOfficial();});
raw.addEventListener('input',()=>{clearValidation();sync();});validate.addEventListener('click',renderValidation);$('caseConfirm').addEventListener('change',ready);
$('research_date').value=A.jstDate(new Date());sync();
})();