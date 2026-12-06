/* F workflow candidate, not connected to the production entry. */
(function(){
'use strict';
const F=window.Followup,M=window.FollowupModes,$=id=>document.getElementById(id),GEMINI='https://gemini.google.com/app';
const modeIds={auto:'modeAuto',free:'modeFree',report:'modeReport',lens:'modeLens'};
const warnText={unsupported:'現在の接続先は営業メモの取得に未対応です。前回分析だけで続行できます。',limit:'営業メモが取得上限を超えています。帳票を修正して再読み込みするか、除外して続行してください。',invalid:'営業メモの形式を確認できません。帳票を修正して再読み込みするか、除外して続行してください。',read_error:'営業メモを取得できませんでした。再読み込みするか、除外して続行してください。'};
let target=null,raw=null,memo=null,items=[],mode='auto',pending=null,template='',endpoint='',booted=false,active=true,connectionOpen=false,revision=0,copyBusy=false;
function status(id,text,tone=''){const e=$(id);e.textContent=text;e.dataset.tone=tone;}
function same(a,b){return !!(a&&b&&a.id===b.id&&a.token===b.token);}
function parse(value){let u;try{u=new URL(String(value).trim());}catch{return F.parseLink(value);}
 if(u.origin===F.ORIGIN&&u.pathname===F.ROOT+'followup-preview.html')u.pathname=F.ROOT+'followup.html';
 return F.parseLink(u.href);}
function selection(){return mode==='report'?$('reportChoice').value:mode==='lens'?$('lensChoice').value:'';}
function opts(){return {mode,selection:selection(),question:mode==='free'?$('question').value:$('supplement').value,extra:$('extra').value,web:$('allowWeb').checked,useMemo:!!(memo&&memo.status==='ok'&&$('useMemo').checked),ackMemoUnavailable:$('ackMemo').checked};}
function ready(){return active&&booted&&!pending&&!!raw&&!copyBusy&&(mode!=='free'||!!$('question').value.trim())&&(mode!=='report'||items.some(x=>x.id===selection()))&&(mode!=='lens'||M.LENSES.some(x=>x.id===selection()))&&(!warnText[memo.status]||$('ackMemo').checked);}
function update(){
 const busy=!!pending,has=!!raw,keyOK=$('key').value.trim().length>=24;
 $('emptyHint').hidden=!!target||!active;$('connection').hidden=!active||!target||busy||!(connectionOpen||!keyOK);
 $('loadReport').hidden=!active||!target||busy||has;$('loadReport').disabled=!active||busy||!target||!booted||!keyOK;
 $('cancelRead').hidden=!busy;$('cancelRead').disabled=!active||!busy;
 $('changeTarget').disabled=!active||busy||copyBusy;$('changeKey').hidden=!target||busy||!active;$('changeKey').disabled=copyBusy;
 $('reloadReport').hidden=!has||busy||!active;$('reloadReport').disabled=copyBusy;
 $('reportSummary').hidden=!has;$('thinking').hidden=!has;$('output').hidden=!has;
 $('modeReport').disabled=!items.length;$('freePanel').hidden=mode!=='free';$('supplementPanel').hidden=mode==='free';$('reportPanel').hidden=mode!=='report';$('lensPanel').hidden=mode!=='lens';
 $('selectedMode').textContent=mode==='report'?'｜'+(items.find(x=>x.id===selection())?.label||'項目未選択'):mode==='lens'?'｜'+(M.LENSES.find(x=>x.id===selection())?.label||'切り口未選択'):'';
 const ok=!!ready();for(const id of ['start','copyPrompt','downloadPrompt'])$(id).disabled=!ok;
 $('outputMemo').textContent=has?(opts().useMemo?'営業メモ '+memo.count+'件を含みます。':'営業メモは含みません。'):'';
}
function invalidate(){revision++;$('preview').value='';$('previewDetails').hidden=true;$('previewDetails').open=false;status('outputStatus','');update();}
function setMode(next){mode=next;for(const [k,id] of Object.entries(modeIds))$(id).checked=k===mode;invalidate();}
function fillSelect(id,entries){const e=$(id);e.textContent='';const first=document.createElement('option');first.value='';first.textContent='選択してください';e.appendChild(first);for(const x of entries){const o=document.createElement('option');o.value=x.id;o.textContent=x.label;e.appendChild(o);}e.value='';}
function fillItems(keep=''){const visible=$('showAll').checked?items:['strength','proposal'].flatMap(k=>items.filter(x=>x.group===k).slice(0,5));fillSelect('reportChoice',visible.map(x=>({...x,label:(x.group==='strength'?'強み｜':'提案｜')+x.label})));if(visible.some(x=>x.id===keep))$('reportChoice').value=keep;$('allLabel').hidden=items.length===visible.length&&!$('showAll').checked;}
function clearData(){
 raw=null;memo=null;items=[];$('useMemo').checked=false;$('ackMemo').checked=false;$('memoPanel').hidden=true;$('memoWarning').hidden=true;$('memoEntries').textContent='';$('memoDetails').open=false;$('reportDetails').open=false;$('showAll').checked=false;fillItems();$('lensChoice').value='';
 for(const id of ['company','job','location','analysisRoute','countStrength','countPriority','countMemo','detailsCount','warnings','memoMessage'])$(id).textContent='';
 invalidate();
}
function clearConsultation(){for(const id of ['question','supplement','extra'])$(id).value='';$('allowWeb').checked=true;$('advanced').open=false;$('extraDetails').open=false;setMode('auto');}
function hasDraft(){return ['question','supplement','extra'].some(id=>$(id).value.trim());}
function dispose(){const p=pending;if(!p)return;pending=null;clearTimeout(p.timer);p.frameElement.remove();update();}
function failRead(message,tone='error'){dispose();clearData();status('readStatus',message,tone);update();}
function showData(result){
 try{
  const parsed=M.readData(result),d=parsed.data,i=d.input,c=d.counts;
  items=M.listCandidates(result,true);raw=result;memo=parsed.memo;
  $('company').textContent=i.target_company_name;$('job').textContent=i.job_title;$('location').textContent=[i.work_location,i.employment_type_hint].filter(Boolean).join(' ／ ');$('analysisRoute').textContent=d.analysis_route==='B'?'B｜企業強み集中型':'A｜総合分析';
  $('countStrength').textContent=c.strength;$('countPriority').textContent=c.priority;$('countMemo').textContent=memo.status==='ok'?memo.count:['empty','absent'].includes(memo.status)?'0':'未取得';
  $('detailsCount').textContent='元原稿 '+i.job_text.length.toLocaleString('ja-JP')+'文字 ／ 原稿診断 '+(d.analysis_route==='B'?'対象外':c.analysis+'件')+' ／ 参照ソース '+c.sources+'件 ／ 未確認事項 '+c.unresolved+'件';
  $('warnings').textContent=d.warnings.join('\n');$('memoPanel').hidden=memo.status!=='ok';$('useMemo').checked=memo.status==='ok';$('ackMemo').checked=false;
  $('memoWarning').hidden=!warnText[memo.status];$('memoMessage').textContent=warnText[memo.status]||'';$('memoEntries').textContent='';
  for(const e of memo.entries){const div=document.createElement('div');div.className='memo-entry';const label=document.createElement('small');label.textContent=[e.date,e.kind,'行 '+e.row].filter(Boolean).join(' ／ ');div.appendChild(label);const body=document.createElement('div');body.textContent=e.text;div.appendChild(body);$('memoEntries').appendChild(div);}
  fillItems();if(mode==='report'&&!items.length)setMode('auto');connectionOpen=false;status('readStatus','分析結果を取得しました。','success');invalidate();
 }catch(e){failRead(e.message);}
}
function load(){
 if(!active||pending||!booted||!target||copyBusy)return;
 let nonce,fields;try{nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');fields=M.requestFields(target,$('key').value,nonce);}catch(e){connectionOpen=true;status('readStatus',e.message,'error');update();return;}
 clearData();let iframe,form;
 try{
  iframe=document.createElement('iframe');iframe.name='jae_f_preview_'+nonce;iframe.hidden=true;iframe.title='深掘りデータの取得';iframe.referrerPolicy='no-referrer';document.body.appendChild(iframe);
  const p={nonce,frame:iframe.contentWindow,frameElement:iframe,timer:null};pending=p;p.timer=setTimeout(()=>{if(pending===p)failRead('読み込みがタイムアウトしました。接続状況や元帳票を確認して再試行してください。');},45000);
  form=document.createElement('form');form.hidden=true;form.method='POST';form.action=endpoint;form.target=iframe.name;form.acceptCharset='UTF-8';
  for(const [name,value] of Object.entries(fields)){const x=document.createElement('input');x.type='hidden';x.name=name;x.value=value;form.appendChild(x);}
  document.body.appendChild(form);status('readStatus','元帳票から分析結果を取得しています…');update();form.submit();
 }catch{if(iframe&&!pending)iframe.remove();failRead('読み取り要求を送信できませんでした。');}finally{if(form)form.remove();}
}
function selectTarget(next){const changed=!same(target,next);if(changed&&hasDraft()&&!window.confirm('別の帳票を指定すると今回の相談・追加情報は消去されます。続けますか？'))return false;dispose();clearData();if(changed)clearConsultation();target=next;connectionOpen=$('key').value.trim().length<24;status('readStatus','対象を指定しました。'+(connectionOpen?'接続キーを入力してください。':''));update();if(booted&&!connectionOpen)load();return true;}
window.addEventListener('message',e=>{if(!active||!F.acceptMessage(e,pending))return;const r=e.data.result;dispose();if(r.success!==true){if(r.error_code==='F_ACCESS_DENIED'||r.error_code==='ACCESS_DENIED')connectionOpen=true;failRead(typeof r.message==='string'?r.message:'元帳票を取得できませんでした。');return;}showData(r.data);});
function generate(){if(!ready())throw Error('思考方式・営業メモの利用設定を確認してください。');return M.buildPrompt(template,raw,opts());}
function preview(text){$('preview').value=text;$('previewDetails').hidden=false;}
async function copy(openGemini){
 let text,popup=null,rev=revision;
 try{text=generate();preview(text);}catch(e){status('outputStatus',e.message,'error');return;}
 copyBusy=true;update();
 const close=()=>{try{popup?.close();}catch{}};
 try{
  if(!navigator.clipboard||!navigator.clipboard.writeText)throw Error('clipboard');
  // Start clipboard permission/activation checks before a popup can take focus.
  // Both calls still occur synchronously in the user's click; navigation waits for copy.
  const copying=Promise.resolve(navigator.clipboard.writeText(text)).then(()=>true,()=>false);
  if(openGemini){try{popup=window.open('about:blank','_blank');if(popup){popup.opener=null;if(popup.opener!==null){popup.close();popup=null;}}}catch{close();popup=null;}}
  if(!await copying)throw Error('clipboard');
  if(!active||revision!==rev){close();return;}
  let opened=false;if(popup){try{if(!popup.closed){popup.location.replace(GEMINI);opened=true;}}catch{close();}}
  if(openGemini&&!opened){$('outputOptions').open=true;status('outputStatus','コピーしました。Geminiを自動で開けなかったため、下のリンクから開いて貼り付けてください。','success');}
  else status('outputStatus','コピーしました（'+text.length.toLocaleString('ja-JP')+'文字）。Geminiの新規チャットに貼り付けてください。','success');
 }catch{close();if(active&&revision===rev){$('previewDetails').open=true;$('outputOptions').open=true;$('preview').focus();$('preview').select();status('outputStatus','自動コピーできませんでした。全文を手動コピーするかTXT保存してください。','error');}}
 finally{copyBusy=false;update();}
}
function download(){try{const text=generate();preview(text);const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='F_followup_v1.1_input.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status('outputStatus','TXTを生成しました。','success');}catch(e){status('outputStatus',e.message,'error');}}
for(const [k,id] of Object.entries(modeIds))$(id).addEventListener('change',()=>{if($(id).checked)setMode(k);});
for(const id of ['question','supplement','extra','allowWeb','useMemo','ackMemo','reportChoice','lensChoice'])$(id).addEventListener('input',invalidate);
$('showAll').addEventListener('change',()=>{fillItems($('reportChoice').value);invalidate();});
$('key').addEventListener('input',()=>{if(raw)clearData();$('keyState').textContent='このページ限りの接続キーです。';update();});
function closeDialog(){ $('reportLink').value='';status('linkError','');$('linkDialog').close(); }
$('changeTarget').onclick=()=>{if(!active||pending||copyBusy)return;$('reportLink').value='';status('linkError','');$('linkDialog').showModal();$('reportLink').focus();};
$('closeLink').onclick=closeDialog;$('linkDialog').addEventListener('cancel',()=>{$('reportLink').value='';status('linkError','');});
$('applyLink').onclick=()=>{if(!active||pending||copyBusy)return;let next;try{next=parse($('reportLink').value);}catch(e){status('linkError',e.message,'error');return;}if(selectTarget(next))closeDialog();};
$('changeKey').onclick=()=>{connectionOpen=true;update();$('key').focus();};
$('loadReport').onclick=load;$('reloadReport').onclick=load;$('cancelRead').onclick=()=>failRead('読み取り待ちを中止しました。サーバー側の読み取り自体は終了する場合があります。','');
$('start').onclick=()=>copy(true);$('copyPrompt').onclick=()=>copy(false);$('downloadPrompt').onclick=download;
fillSelect('lensChoice',M.LENSES);
if(window.top!==window||location.origin!==F.ORIGIN){active=false;status('readStatus','正規のページをトップレベルで開いてください。','error');update();return;}
if(location.search){const original=location.href;try{history.replaceState(null,'',location.pathname);}catch{active=false;status('readStatus','URLを安全に初期化できませんでした。','error');update();return;}try{target=parse(original);}catch(e){status('readStatus',e.message,'error');}}
try{const key=F.storedKey(window.localStorage);if(key){$('key').value=key;$('keyState').textContent='通常分析Aの保存済みキーを使用します。';}}catch{}
connectionOpen=$('key').value.trim().length<24;
window.addEventListener('pagehide',()=>{active=false;dispose();target=null;clearData();clearConsultation();$('key').value='';$('keyState').textContent='';$('reportLink').value='';if($('linkDialog').open)closeDialog();status('readStatus','元の帳票から開き直してください。');update();});
window.addEventListener('pageshow',e=>{if(e.persisted){active=true;booted=!!template&&!!endpoint;connectionOpen=true;status('readStatus','元の帳票から開き直すか、有効なリンクを指定してください。');update();}});
update();
Promise.all([fetch('./index.html',{cache:'no-store',credentials:'same-origin',referrerPolicy:'no-referrer'}),fetch('./lab/followup-analysis-v1.1-candidate.md',{cache:'no-store',credentials:'same-origin',referrerPolicy:'no-referrer'})]).then(async rs=>{
 if(rs.some(r=>!r.ok))throw Error('準備失敗');const [a,p]=await Promise.all(rs.map(r=>r.text()));if(!active)return;endpoint=F.endpointFromA(a);M.instructionPrefix(p);template=p;booted=true;
 if(target){status('readStatus',connectionOpen?'接続キーを入力してください。':'対象を指定しました。');update();if(!connectionOpen)load();}
 else{if(!$('readStatus').textContent||$('readStatus').textContent==='準備しています…')status('readStatus','元帳票から開いてください。');update();}
}).catch(()=>{if(active){status('readStatus','接続先またはF v1.1候補を準備できませんでした。ページを再読み込みしてください。','error');update();}});
})();
