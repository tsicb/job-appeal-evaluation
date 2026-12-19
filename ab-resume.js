/* Report links are one-use inputs, never part of the persisted form. */
window.ABResume = (()=>{
  'use strict';
  function parse(entry){
    const url=new URL(entry.link);
    const allowed=entry.route==='B'?['b.html']:['','index.html'];
    if(!allowed.some(file=>url.pathname==='/job-appeal-evaluation/'+file))throw Error('再分析リンクの種類を確認してください。');
    if(entry.route==='B')return {...Followup.parseLink(entry.link),route:'B'};
    // Legacy A accepted opaque tokens, including punctuation. Send only to the fixed GAS endpoint.
    const id=url.searchParams.get('resume'),token=url.searchParams.get('token');
    if(url.origin!==BApp.ORIGIN||url.username||url.password||url.hash||!id?.trim()||!token?.trim()||
       url.searchParams.getAll('resume').length!==1||url.searchParams.getAll('token').length!==1)throw Error();
    return {id,token,route:'A'};
  }
  function requestA(target,callback){
    const name='__jobAppealResume_'+Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('');
    const script=document.createElement('script'),url=new URL(GAS_WEB_APP_URL);
    let active=true;
    function close(){
      active=false;clearTimeout(timeout);delete window[name];script.remove();
    }
    function finish(input){
      if(!active)return;
      close();callback(input);
    }
    const timeout=setTimeout(()=>finish(null),15000);
    window[name]=response=>finish(response?.success===true?response.data:null);
    const values={mode:'resume',spreadsheet_id:target.id,resume_token:target.token,callback:name,_:Date.now()};
    url.search=new URLSearchParams(values).toString();
    script.referrerPolicy='no-referrer';
    script.onerror=()=>finish(null);
    script.src=url.href;
    document.head.appendChild(script);
    return close;
  }
  function normalize(route,input,settings){
    if(!input||typeof input!=='object'||Array.isArray(input))throw Error();
    if(route==='B'){
      // BTransport has already checked the envelope, data types and allowed settings.
      const common=ModeHandoff.canonical('B',{...input,proposal_count:String(input.proposal_count),proposal_length:String(input.proposal_length)});
      return {common,extra:input};
    }
    if(input.analysis_route && input.analysis_route!=='A')throw Error();
    const common={...settings};
    for(const [field,source] of ModeHandoff.fields){
      if(Object.hasOwn(settings,field))continue;
      let value=input[source];
      if(field==='noOfficialWebsite'){
        if(value!=null&&typeof value!=='boolean')throw Error();
        common[field]=!!value;continue;
      }
      if(field==='companyUrls'&&Array.isArray(value)){
        if(value.some(item=>typeof item!=='string'))throw Error();
        value=value.join('\n');
      }
      if(value!=null&&typeof value!=='string')throw Error();
      common[field]=value??'';
    }
    if(!common.targetCompanyName.trim()||!(common.jobText.trim()||common.jobUrl.trim()))throw Error();
    if(!['正社員','非正規（アルバイト・パート・派遣）'].includes(common.employmentTypeHint))common.employmentTypeHint='';
    return {common:ModeHandoff.canonical('A',common)};
  }
  return {parse,requestA,normalize};
})();
