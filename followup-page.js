(function(){
'use strict';
const F=window.Followup,$=id=>document.getElementById(id);
let target=null,data=null,pending=null,template='',endpoint='',booted=false,active=true;
const controls=['reportLink','forgetLink','key','loadReport','cancelRead','question','extra','allowWeb','copyPrompt','downloadPrompt'];
function status(id,text,tone=''){const e=$(id);e.textContent=text;e.dataset.tone=tone;}
function update(){const busy=!!pending,ready=active&&!!data&&!!template&&!!$('question').value.trim()&&!busy;
 $('reportLink').disabled=!active||busy;$('forgetLink').disabled=!active||busy||(!target&&!$('reportLink').value);$('key').disabled=!active||busy;
 $('loadReport').disabled=!active||busy||(!target&&!$('reportLink').value.trim())||!booted||$('key').value.trim().length<24;
 $('cancelRead').disabled=!active||!busy;$('copyPrompt').disabled=!ready;$('downloadPrompt').disabled=!ready;}
function invalidatePreview(){$('preview').value='';$('previewDetails').hidden=true;status('outputStatus',data?'相談を入力し、コピーまたはTXT保存を選択してください。':'分析結果の取得と相談入力が必要です。');update();}
function clearData(){data=null;$('reportSummary').hidden=true;['company','job','location','analysisRoute','countAnalysis','countStrength','countSources','detailsCount','warnings'].forEach(id=>{$(id).textContent='';});invalidatePreview();}
function clearConsultation(){$('question').value='';$('extra').value='';$('allowWeb').checked=true;invalidatePreview();}
function dispose(){const p=pending;if(!p)return;pending=null;clearTimeout(p.timer);p.frameElement.remove();update();}
function select(value){target=null;clearData();try{target=F.parseLink(value);$('reportLink').value='';$('targetState').textContent='対象を指定済み';status('readStatus','対象を指定しました。');return true;}catch(e){$('targetState').textContent='対象未指定';status('readStatus',e.message,'error');return false;}finally{update();}}
function showData(result){try{data=F.validateData(result);const i=data.input,c=data.counts;$('company').textContent=i.target_company_name;$('job').textContent=i.job_title;$('location').textContent=[i.work_location,i.employment_type_hint].filter(Boolean).join(' ／ ');$('countAnalysis').textContent=data.analysis_route==='B'?'対象外':c.analysis;$('analysisRoute').textContent=data.analysis_route==='B'?'B｜企業強み集中型':'A｜総合分析';$('countStrength').textContent=c.strength;$('countSources').textContent=c.sources;$('detailsCount').textContent='元原稿 '+i.job_text.length.toLocaleString('ja-JP')+'文字 ／ 改善提案 '+c.proposals+'件 ／ 確認事実 '+c.facts+'件 ／ 未確認事項 '+c.unresolved+'件'+(data.analysis_route==='B'?' ／ ターゲット '+c.targets+'件 ／ 比較対象 '+c.benchmarks+'件 ／ 商談質問 '+c.questions+'件':'');$('warnings').textContent=data.warnings.join('\n');$('reportSummary').hidden=false;status('readStatus','前回の分析結果を読み込みました。','success');invalidatePreview();}catch(e){clearData();status('readStatus',e.message,'error');}update();}
function load(){
 if(!active||pending||!booted)return;
 if($('reportLink').value.trim()&&!select($('reportLink').value))return;
 if(!target)return;clearData();
 let nonce,fields;try{nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');fields=F.requestFields(target,$('key').value,nonce);}catch(e){status('readStatus',e.message,'error');return;}
 const iframe=document.createElement('iframe');iframe.name='jae_f_'+nonce;iframe.hidden=true;iframe.title='深掘りデータの取得';iframe.referrerPolicy='no-referrer';document.body.appendChild(iframe);
 pending={nonce,frame:iframe.contentWindow,frameElement:iframe,timer:setTimeout(()=>{dispose();clearData();status('readStatus','読み込みがタイムアウトしました。対応GASの導入状況・接続キー・元のGoogle Sheetsを確認してください。','error');},45000)};
 const form=document.createElement('form');form.hidden=true;form.method='POST';form.action=endpoint;form.target=iframe.name;form.acceptCharset='UTF-8';
 for(const [name,value] of Object.entries(fields)){const x=document.createElement('input');x.type='hidden';x.name=name;x.value=value;form.appendChild(x);}
 document.body.appendChild(form);status('readStatus','元のGoogle Sheetsから分析結果を取得しています…');update();
 try{form.submit();}catch{dispose();status('readStatus','読み取り要求を送信できませんでした。','error');}finally{form.remove();}
}
window.addEventListener('message',e=>{if(!F.acceptMessage(e,pending))return;const r=e.data.result;dispose();if(r.success!==true){clearData();status('readStatus',typeof r.message==='string'?r.message:'元のGoogle Sheetsを取得できませんでした。','error');return;}showData(r.data);});
function generate(){return F.buildPrompt(template,data,$('question').value,$('extra').value,$('allowWeb').checked);}
function preview(text){$('preview').value=text;$('previewDetails').hidden=false;}
async function copy(){let text;try{text=generate();preview(text);if(!navigator.clipboard||!navigator.clipboard.writeText)throw Error('clipboard');await navigator.clipboard.writeText(text);if($('preview').value===text)status('outputStatus','コピーしました（'+text.length.toLocaleString('ja-JP')+'文字）。Geminiの新規チャットに貼り付けてください。','success');}catch(e){if(text&&$('preview').value===text){$('previewDetails').open=true;$('preview').focus();$('preview').select();status('outputStatus','自動コピーできませんでした。表示された全文を手動コピーするかTXTで保存してください。','error');}else if(!text)status('outputStatus',e.message,'error');}}
function download(){try{const text=generate();preview(text);const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='F_followup_v1.0_input.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status('outputStatus','TXTを生成しました。Geminiの新規チャットへ添付できます。','success');}catch(e){status('outputStatus',e.message,'error');}}
$('reportLink').addEventListener('input',()=>{if(target||data)clearConsultation();target=null;clearData();$('targetState').textContent='対象未指定';status('readStatus','新しいリンクを読み込んでください。');update();});
$('forgetLink').onclick=()=>{dispose();target=null;clearData();clearConsultation();$('reportLink').value='';$('targetState').textContent='対象未指定';status('readStatus','対象をクリアしました。');update();};
$('key').addEventListener('input',()=>{clearData();$('keyState').textContent='このページ限りの入力です。Aの接続設定は変更しません。';update();});
$('loadReport').onclick=load;$('cancelRead').onclick=()=>{dispose();clearData();status('readStatus','読み取り待ちを中止しました。サーバー側の読み取り自体は終了する場合があります。');};
for(const id of ['question','extra','allowWeb'])$(id).addEventListener('input',invalidatePreview);
$('copyPrompt').onclick=copy;$('downloadPrompt').onclick=download;
function disable(){active=false;for(const id of controls)$(id).disabled=true;}
if(window.top!==window||location.origin!==F.ORIGIN){disable();status('readStatus','正規のFページをトップレベルで開いてください。','error');return;}
if(location.search){const original=location.href;try{history.replaceState(null,'',location.pathname);}catch{disable();status('readStatus','URLを安全に初期化できませんでした。','error');return;}select(original);}
try{const key=F.storedKey(window.localStorage);if(key){$('key').value=key;$('keyState').textContent='通常分析Aで保存済みのキーを読み込みました。このページでは保存・変更しません。';}}catch{}
window.addEventListener('pagehide',()=>{dispose();target=null;clearData();$('key').value='';$('reportLink').value='';$('question').value='';$('extra').value='';$('targetState').textContent='対象未指定';status('readStatus','対象を再指定してください。');update();});
update();
Promise.all([fetch('./index.html',{cache:'no-store',credentials:'same-origin',referrerPolicy:'no-referrer'}),fetch('./lab/followup-analysis-v1.0.md',{cache:'no-store',credentials:'same-origin',referrerPolicy:'no-referrer'})]).then(async rs=>{if(rs.some(r=>!r.ok))throw Error('準備ファイル取得失敗');const [a,p]=await Promise.all(rs.map(r=>r.text()));endpoint=F.endpointFromA(a);F.instructionPrefix(p);template=p;booted=true;status('readStatus',target?'対象を指定しました。分析結果を読み込んでください。':'元のGoogle Sheetsの再分析リンクを指定してください。');update();}).catch(()=>{status('readStatus','接続先またはF v1.0を準備できませんでした。ページを再読み込みしてください。','error');update();});
})();
