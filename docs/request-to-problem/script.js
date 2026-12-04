(function () {
  'use strict';

  var KEY = 'request-brief';
  var LEGACY_KEY = 'request-to-problem';
  var FIELDS = ['request', 'asker', 'who', 'goal', 'today', 'success', 'evidence', 'reach', 'pain', 'timing', 'reviewBy'];
  var MAXLEN = { request:160, asker:60, who:120, goal:300, today:300, success:300 };
  var EVIDENCE = [['one','Just this one request'],['few','A few people have mentioned it'],['seen','I have seen it happen myself'],['data','I have numbers or records']];
  var REACH = [['unsure','I am not sure'],['few','One or two people'],['group','A team or group'],['most','Most of our users']];
  var PAIN = [['unsure','I am not sure'],['mild','A mild annoyance'],['time','It costs them time'],['block','It blocks them completely']];
  var TIMING = [['none','No specific timing'],['planning','Within a future planning period'],['date','Before a known date or event'],['blocked','Work is blocked now']];
  var LISTS = { evidence:EVIDENCE, reach:REACH, pain:PAIN, timing:TIMING };
  var REACH_N = { few:1, group:2, most:3 };
  var PAIN_N = { mild:1, time:2, block:3 };
  var SCORE_TO_RATING = { 1:1, 2:1, 3:2, 4:3, 6:4, 9:5 };
  var RATING = ['', 'Nice to have', 'Helpful', 'Important', 'Very important', 'Critical'];
  var STEP = { explore:'Explore further', learn:'Learn before deciding', defer:'Defer' };
  var EXAMPLE = {
    request:'Can you add a dashboard to the app?', asker:'Ada',
    who:'Account managers who prepare for customer calls',
    goal:'Prepare for a customer call without opening five different tools',
    today:'They copy numbers from several tools into a spreadsheet by hand',
    success:'Account managers can start calls with the key information already assembled',
    evidence:'seen', reach:'group', pain:'time', timing:'planning', reviewBy:'', decision:''
  };

  var $ = function (id) { return document.getElementById(id); };
  var state = blank();
  function blank() { var s={decision:''}; FIELDS.forEach(function(k){s[k]='';}); return s; }
  function el(tag, cls, text) { var n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; }
  function val(k) { return (state[k]||'').trim(); }
  function labelOf(list,v) { for(var i=0;i<list.length;i++) if(list[i][0]===v)return list[i][1]; return ''; }
  function listJoin(a) { if(a.length<=1)return a.join(''); if(a.length===2)return a[0]+' and '+a[1]; return a.slice(0,-1).join(', ')+', and '+a[a.length-1]; }

  function save() { try { localStorage.setItem(KEY,JSON.stringify(state)); } catch(e) {} }
  function clean(raw) {
    var out=blank(); if(!raw||typeof raw!=='object')return out;
    FIELDS.forEach(function(k){var v=typeof raw[k]==='string'?raw[k]:''; if(LISTS[k])out[k]=LISTS[k].some(function(p){return p[0]===v;})?v:''; else out[k]=v.slice(0,MAXLEN[k]||0);});
    out.decision=STEP[raw.decision]?raw.decision:''; return out;
  }
  function load() {
    var raw=null; try {raw=localStorage.getItem(KEY); if(raw===null)raw=localStorage.getItem(LEGACY_KEY);} catch(e){}
    if(raw===null){state=clean(EXAMPLE);return;} try{state=clean(JSON.parse(raw));}catch(e){state=clean(EXAMPLE);}
  }

  function analyze() {
    var evOk=['few','seen','data'].indexOf(state.evidence)>-1;
    var reachOk=!!REACH_N[state.reach], painOk=!!PAIN_N[state.pain];
    var checks=[
      {key:'who',label:'Who has the problem',short:'who has the problem',ok:!!val('who'),q:'Who runs into this problem most often?'},
      {key:'goal',label:'What they are trying to get done',short:'what they are trying to get done',ok:!!val('goal'),q:'What are they trying to get done when it comes up?'},
      {key:'today',label:'What they do today',short:'what they do today',ok:!!val('today'),optional:true,q:'What do they do today when it comes up?'},
      {key:'success',label:'What success looks like',short:'what success looks like',ok:!!val('success'),optional:true,q:'How would we know the problem is solved?'},
      {key:'evidence',label:'Evidence this matters',short:'real evidence',ok:evOk,q:'Have you seen this happen, heard about it from others, or found numbers or records?'},
      {key:'reach',label:'How many people are affected',short:'how many people are affected',ok:reachOk,q:'Roughly how many people run into this?'},
      {key:'pain',label:'How bad it is',short:'how bad it is',ok:painOk,q:'How much does it get in their way?'},
      {key:'timing',label:'Timing context',short:'timing context',ok:!!val('timing'),optional:true,q:'Is there a date, event, or blocked work that creates urgency?'}
    ];
    var suggestion,reason;
    if(!val('who')||!val('goal')){suggestion='learn';reason='We cannot describe the problem yet. We still need to know who has it and what they are trying to get done.';}
    else if(state.reach==='few'&&state.pain==='mild'){suggestion='defer';reason='Only one or two people are affected, and it is a mild annoyance. Consider deferring, unless timing or other context changes the priority.';}
    else if(evOk&&reachOk&&painOk){suggestion='explore';reason='The problem is understandable and there is evidence of reach and impact. Explore the problem or test assumptions before making any delivery commitment.';}
    else{suggestion='learn';var gaps=checks.filter(function(c){return !c.ok&&!c.optional;}).map(function(c){return c.short;});reason='Still unknown: '+listJoin(gaps)+'.';}
    var rating=null;if(reachOk&&painOk)rating=SCORE_TO_RATING[REACH_N[state.reach]*PAIN_N[state.pain]];
    return {hasRequest:!!val('request'),checks:checks,suggestion:suggestion,reason:reason,rating:rating,effective:state.decision||suggestion};
  }

  function briefRows(a) {
    var rows=[['Requested by',val('asker')||'Not specified'],['Original request',val('request')],['Who has the problem',val('who')||'Not known yet'],['What they are trying to get done',val('goal')||'Not known yet'],['What they do today',val('today')||'Not known yet'],['How success would be measured',val('success')||'Not known yet'],['Evidence',labelOf(EVIDENCE,state.evidence)||'Not known yet'],['Reach',labelOf(REACH,state.reach)||'Not known yet'],['Impact',labelOf(PAIN,state.pain)||'Not known yet'],['Timing',labelOf(TIMING,state.timing)||'Not known yet'],['Review by',val('reviewBy')||'Not set'],['Next step',STEP[a.effective]]];
    if(a.effective==='explore'&&a.rating)rows.push(['Suggested rating for The Cut Line',RATING[a.rating]]); return rows;
  }
  function briefText(a) {
    var lines=['REQUEST BRIEF','']; briefRows(a).forEach(function(r){lines.push(r[0]+': '+r[1]);});
    var unknown=a.checks.filter(function(c){return !c.ok&&!c.optional;}).map(function(c){return c.label;});
    if(unknown.length)lines.push('','Unknowns to learn','- '+unknown.join('\n- ')); return lines.join('\n');
  }
  function replyText(a) {
    var L=[val('asker')?'Hi '+val('asker')+',':'Hi,',''];
    if(a.effective==='explore'){
      L.push('Thanks for bringing this to me. Here is how I understand it:','- What you asked for: '+val('request'));
      if(val('who'))L.push('- Who it affects: '+val('who')); if(val('goal'))L.push('- What they are trying to get done: '+val('goal')); if(val('success'))L.push('- How we would know it is solved: '+val('success'));
      L.push('','I would like to explore this further and test the assumptions behind the request before making a delivery commitment. I will include it in the next prioritization discussion and keep you updated.');
    } else if(a.effective==='learn'){
      L.push('Thanks for bringing this to me. I want to make sure we understand the problem before deciding what to do.','');
      var qs=a.checks.filter(function(c){return !c.ok&&!c.optional;}).map(function(c){return c.q;}); if(!qs.length)qs=['Can you share one recent example of when this came up?','What would be different if the problem were solved?'];
      L.push('Could you help with these questions?'); qs.forEach(function(q,i){L.push((i+1)+'. '+q);});
    } else {
      L.push('Thanks for the suggestion ("'+val('request')+'"). I have recorded it for a later review.','');
      var reach={few:'one or two people',group:'a team or group of people',most:'most of our users'}[state.reach];
      var pain={mild:'it is a mild annoyance',time:'it costs them time',block:'it blocks them completely'}[state.pain];
      if(reach&&pain)L.push('From what I know, it affects '+reach+', and '+pain+'.');
      L.push('','I am deferring it for now, not ruling it out. We can revisit it at the next planning discussion'+(val('reviewBy')?' (currently noted for '+val('reviewBy')+')':'')+'.');
    }
    L.push('','Thanks,'); return L.join('\n');
  }
  function render() {
    var a=analyze(); $('resultPrompt').hidden=a.hasRequest; $('resultBody').hidden=!a.hasRequest; if(!a.hasRequest)return;
    var ul=$('checks'); ul.textContent=''; a.checks.forEach(function(c){var li=el('li',c.ok?'ok':'gap'),mark=el('span','mark',c.ok?'✓':'?'),text=el('span','text');mark.setAttribute('aria-hidden','true');text.appendChild(el('span','label',c.label));text.appendChild(el('span','status',c.ok?'Known':(c.optional?'Not known yet (optional)':'Not known yet')));li.appendChild(mark);li.appendChild(text);ul.appendChild(li);});
    $('suggestTitle').textContent='Suggested next step: '+STEP[a.suggestion]; $('suggestReason').textContent=a.reason;
    ['explore','learn','defer'].forEach(function(k){$('dec-'+k).checked=a.effective===k;$('tag-'+k).textContent=a.suggestion===k?'Suggested':'';}); $('useSuggestion').hidden=!(state.decision&&state.decision!==a.suggestion);
    var dl=$('summary');dl.textContent='';briefRows(a).forEach(function(r){dl.appendChild(el('dt',null,r[0]));dl.appendChild(el('dd',r[1]?null:'unknown',r[1]||'Not known yet'));}); $('reply').textContent=replyText(a);
    var nextText;if(a.effective==='explore')nextText=a.rating?'Add this brief to The Cut Line as a triage item. The suggested rating is "'+RATING[a.rating]+'"; review it with your team. Effort is left blank because this tool cannot estimate delivery work.':'Add this brief to The Cut Line once reach and impact are known.';else if(a.effective==='learn')nextText='Send the questions, then update the brief as you learn. The suggested next step will update.';else nextText='Copy the brief and keep it with deferred work so it can be revisited.';
    $('nextText').textContent=nextText; $('nextLink').hidden=a.effective!=='explore'; var nl=$('nextLink').querySelector('a'); if(nl) nl.href=handoffUrl(a);
  }
  function handoffUrl(a){var url=new URL('../the-cut-line/',window.location.href);url.searchParams.set('request',val('goal')||val('request'));if(a.rating)url.searchParams.set('rating',String(a.rating));return url.toString();}
  function fillForm(){FIELDS.forEach(function(k){$(k).value=state[k];});}
  function anyAnswers(){return FIELDS.some(function(k){return !!val(k);});}
  FIELDS.forEach(function(k){var node=$(k),event=(node.tagName==='SELECT'||node.type==='date')?'change':'input';node.addEventListener(event,function(){state[k]=node.value;save();render();});});
  document.querySelectorAll('input[name="decision"]').forEach(function(r){r.addEventListener('change',function(){if(r.checked){state.decision=r.value===analyze().suggestion?'':r.value;save();render();}});});
  $('useSuggestion').addEventListener('click',function(){state.decision='';save();render();});
  $('loadExample').addEventListener('click',function(){if(anyAnswers()&&!window.confirm('Replace what you have written with the example?'))return;state=clean(EXAMPLE);fillForm();save();render();});
  $('startOver').addEventListener('click',function(){if(anyAnswers()&&!window.confirm('Clear everything and start a new request?'))return;state=blank();fillForm();save();render();$('request').focus();});
  function copy(text){var status=$('copyStatus');function ok(){status.style.color='';status.textContent='Copied.';}function fallback(){var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();var done=false;try{done=document.execCommand('copy');}catch(e){}document.body.removeChild(t);if(done)ok();else{status.style.color='';status.textContent='Could not copy. Select the text and copy it by hand.';}}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,fallback);else fallback();}
  $('copyBrief').addEventListener('click',function(){copy(briefText(analyze()));}); $('copyReply').addEventListener('click',function(){copy(replyText(analyze()));});
  function fillSelect(id,list,placeholder){var s=$(id),p=el('option',null,placeholder);p.value='';s.appendChild(p);list.forEach(function(pair){var o=el('option',null,pair[1]);o.value=pair[0];s.appendChild(o);});}
  fillSelect('evidence',EVIDENCE,'Choose one');fillSelect('reach',REACH,'Choose one');fillSelect('pain',PAIN,'Choose one');fillSelect('timing',TIMING,'Choose one');load();fillForm();render();
  window.__requestBrief={analyze:analyze,briefText:briefText,replyText:replyText,getState:function(){return state;}};
})();
