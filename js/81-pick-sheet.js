/* ══ Recording values + the ONE pick sheet (v-EF, redesign step B3) ══
   Every first trial, last trial and task-analysis step is ONE pick pair: a Result box (C / I / NR) and a Prompt box (a short code).
   Only one of the two holds a value (picking one clears the other), so a pair is a single short string:
     ''  not recorded      'C' correct      'I' incorrect      'NR' no response      one prompt code (FP PP EP VD G M LD AC PX WP)
     'P' a prompted result that has NO code (only from older saved data / drafts)      'N/A' only kept for older saved data.
   WHAT IS STORED (additive, old data is never rewritten, new fields default to empty):
     NR is stored as an I plus a no-response tag (first trial: firstNR:true, last trial: lastNR:true, task-analysis step: nr:true), so every
     mastery rule, graph and percentage that already reads I counts it as incorrect without any change.
     A prompt is stored as the old P plus the short code (firstPrompt / lastPrompt / step pc), so everything that reads P keeps working.
     The last trial (lastTrial / lastNR / lastPrompt on the session entry) is NEW data for fading prompts only: it never feeds mastery or percentages.
   The code is stored, never the full name; the full names live only in _PK_PROMPTS (one line to add a prompt, old records never change).
   Look + screen state only: nothing in this file saves to the database. The on-screen value of a pair is the data-pkv attribute of
   <span class="pk-pair" id="pk_<key>">; saveSession (js/82) and the Edit session pop-up (js/20) read it with _pkGet. */
var _PK_PROMPTS=[['FP','Full physical'],['PP','Partial physical'],['EP','Echoic'],['VD','Vocal directive'],['G','Gesture'],['M','Model'],['LD','Leading question'],['AC','Acting confused'],['PX','Proximity'],['WP','Within-stimulus']];
function _pkCodes(){return _PK_PROMPTS.map(function(x){return x[0];});}
function _pkIsCode(v){return _pkCodes().indexOf(v)>=0;}
// pick value -> what is stored. r is 'C' / 'I' / 'P' / 'N/A' / '' ; NR gives r 'I' + nr:true ; a code gives r 'P' + pc.
function _pkParse(v){
  v=(v==null)?'':String(v);
  if(!v)return {r:'',nr:false,pc:''};
  if(v==='NR')return {r:'I',nr:true,pc:''};
  if(v==='C'||v==='I'||v==='P'||v==='N/A')return {r:v,nr:false,pc:''};
  if(_pkIsCode(v))return {r:'P',nr:false,pc:v};
  return {r:'',nr:false,pc:''};
}
// stored result (+ - C I P N/A), no-response tag, prompt code -> pick value
function _pkVal(r,nr,pc){
  r=(r==='+')?'C':(r==='-')?'I':(r||'');
  if(r==='I')return nr?'NR':'I';
  if(r==='P')return _pkIsCode(pc)?pc:'P';
  if(r==='C'||r==='N/A')return r;
  return '';
}
// short label + colours for history dots, reports and lists (NR gets its own purple; a prompt shows its code)
function _trLab(r,nr,pc){var v=_pkVal(r,nr,pc);return v||normFT(r);}
function _trCol(r,nr,pc){return (r==='I'||r==='-')&&nr?{c:'#5b4a9c',bg:'#ece8f7'}:normFTCol(r);}
function _pkCls(v){return v==='C'?'bC':v==='I'?'bI':v==='NR'?'bNR':v==='N/A'?'bN':'bP';}

// small - / + box with a number box (the same markup as the Behaviour count, js/90 _bipStep; the number box keeps its id so drafts, coverage and saving read it as before)
function _pkStep(id,val,after,min){
  return '<div class="bip-step"><button type="button" class="cpi-btn minus" aria-label="One less" onclick="adjustTally(\'dec_'+id+'\',\''+id+'\');'+(after||'')+'">\u2212</button>'
    +'<input type="number" id="'+id+'" min="'+(min||0)+'" inputmode="numeric" placeholder="0" value="'+(val==null?'':esc(String(val)))+'"'+(after?' oninput="'+after+'"':'')+'>'
    +'<button type="button" class="cpi-btn plus" aria-label="One more" onclick="adjustTally(\'inc_'+id+'\',\''+id+'\');'+(after||'')+'">+</button></div>';
}

// ── the two boxes of a pair ──
function _pkBoxes(v){
  v=v||'';var p=_pkParse(v);var out='';
  ['res','prm'].forEach(function(slot){
    var res=slot==='res';
    var show=res?(v==='C'||v==='I'||v==='NR'||v==='N/A'):(p.r==='P');
    var txt=res?v:(p.pc||'P');
    out+='<button type="button" class="pk pk-'+slot+(show?' on '+_pkCls(res?v:txt):'')+'" data-slot="'+slot+'" onclick="_pkOpen(this)" aria-label="'+(res?'Result':'Prompt used')+(show?': '+esc(txt):'')+'">'
      +(show?esc(txt):'<span class="pk-ph">'+(res?'C / I':'Prompt')+'</span>'+ic('chevron-down',14))+'</button>';
  });
  return out;
}
// key = 'ft_<id>' first trial, 'lt_<id>' last trial, 'ta_<id>_<step>' one step, 'e_...' inside the Edit session pop-up
function _pkPair(key,v,title,big){
  return '<span class="pk-pair'+(big?' big':'')+'" id="pk_'+key+'" data-pk="'+key+'" data-pkv="'+esc(v||'')+'" data-title="'+esc(title||'')+'">'+_pkBoxes(v)+'</span>';
}
function _pkGet(key){var el=document.getElementById('pk_'+key);return el?(el.getAttribute('data-pkv')||''):'';}
function _pkSet(key,v,quiet){
  var el=document.getElementById('pk_'+key);if(!el)return false;
  v=v||'';
  el.setAttribute('data-pkv',v);el.innerHTML=_pkBoxes(v);
  if(!quiet)_pkChanged(key);
  return true;
}
// after a real tap: refresh the step count and let the session draft + coverage bar follow (the Edit session pop-up never touches the session draft)
function _pkChanged(key){
  var el=document.getElementById('pk_'+key);
  var g=el&&el.closest?el.closest('.pk-group'):null;
  if(g)_pkTaCount(g);
  if(String(key).indexOf('e_')===0)return;
  if(typeof _scheduleDraftSave==='function')_scheduleDraftSave();
}
function _pkTaCount(g){
  if(!g)return;
  var all=g.querySelectorAll('.pk-pair'),n=0;
  for(var i=0;i<all.length;i++){if(all[i].getAttribute('data-pkv'))n++;}
  var c=g.querySelector('.pk-cnt');if(c)c.textContent=n+' of '+all.length+' steps recorded';
}
// "Same as first": copy the first-trial value into the last trial (for a target run only once)
function _pkSame(id){
  var v=_pkGet('ft_'+id);
  if(!v){toast('Pick the first trial first.');return;}
  _pkSet('lt_'+id,v);
}
// Mark every EMPTY step in one go (steps that already have a value are never touched). A prompt never goes on a focus or met step
// (.pk-own, js/80) unless all steps are in focus: those are tried by the child and recorded one by one. Clear all has a one-tap Undo.
var _pkUndo={};
function _pkMarkAll(gk,v){
  var g=document.getElementById('pkg_'+gk);if(!g||!v)return;
  g.querySelectorAll('.pk-pair').forEach(function(p){if(!p.getAttribute('data-pkv')&&!(_pkIsCode(v)&&p.closest('.pk-own')))_pkSet(p.getAttribute('data-pk'),v,true);});
  _pkTaCount(g);
  if(typeof _scheduleDraftSave==='function'&&gk.indexOf('e_')!==0)_scheduleDraftSave();
}
function _pkClearAll(gk,btn){
  var g=document.getElementById('pkg_'+gk);if(!g)return;
  if(_pkUndo[gk]){
    var snap=_pkUndo[gk];delete _pkUndo[gk];
    Object.keys(snap).forEach(function(k){_pkSet(k,snap[k],true);});
    if(btn)btn.textContent='Clear all steps';
  } else {
    var snap2={},any=false;
    g.querySelectorAll('.pk-pair').forEach(function(p){var v=p.getAttribute('data-pkv');if(v){snap2[p.getAttribute('data-pk')]=v;any=true;}});
    if(!any)return;
    _pkUndo[gk]=snap2;
    Object.keys(snap2).forEach(function(k){_pkSet(k,'',true);});
    if(btn)btn.textContent='Undo clear';
  }
  _pkTaCount(g);
  if(typeof _scheduleDraftSave==='function'&&gk.indexOf('e_')!==0)_scheduleDraftSave();
}

// ── the ONE pick sheet (bottom sheet, one tap picks and closes) ──
var _pkCur=null;
function _pkOpen(btn){
  var pr=btn&&btn.closest?btn.closest('.pk-pair'):null;if(!pr)return;
  _pkShow({key:pr.getAttribute('data-pk'),slot:btn.getAttribute('data-slot'),title:pr.getAttribute('data-title')||'Choose'});
}
function _pkOpenMark(gk,mode,title){_pkShow({key:gk,slot:'mark'+mode,title:title||'Mark every empty step'});}
function _pkChips(arr,n){return '<div class="pk-sg c'+n+'">'+arr.map(function(c){return '<button type="button" class="pk-chip '+_pkCls(c)+'" onclick="_pkPick(\''+c+'\')">'+esc(c)+'</button>';}).join('')+'</div>';}
function _pkShow(c){
  _pkCur=c;
  var host=document.getElementById('pk-sheet');
  if(!host){host=document.createElement('div');host.id='pk-sheet';document.body.appendChild(host);}
  var clr='<button type="button" class="pk-chip clr" onclick="_pkPick(\'\')">Clear</button>';
  var body;
  if(c.slot==='res')body='<div class="pk-sl">Result</div>'+_pkChips(['C','I','NR'],3)+clr;
  else if(c.slot==='prm')body='<div class="pk-sl">Prompt used</div>'+_pkChips(_pkCodes(),5)+clr;
  else if(c.slot==='markres')body='<div class="pk-sl">Mark every empty step</div>'+_pkChips(['C','I'],2);
  else body='<div class="pk-sl">Mark every empty step as prompted with</div>'+_pkChips(_pkCodes(),5);
  host.className='unlock-exempt on';
  host.innerHTML='<div class="pk-bk" onclick="_pkClose()"></div><div class="pk-pan" role="dialog" aria-label="'+esc(c.title)+'"><div class="pk-pt"><span>'+esc(c.title)+'</span><button type="button" class="pk-x" onclick="_pkClose()" aria-label="Close">'+ic('x',18)+'</button></div>'+body+'</div>';
}
function _pkClose(){var host=document.getElementById('pk-sheet');if(host){host.className='unlock-exempt';host.innerHTML='';}_pkCur=null;}
function _pkPick(v){
  var c=_pkCur;if(!c)return;
  _pkClose();
  if(c.slot==='res'||c.slot==='prm')_pkSet(c.key,v);
  else if(v)_pkMarkAll(c.key,v);
}
try{document.addEventListener('keydown',function(e){if(e.key==='Escape'&&_pkCur)_pkClose();});}catch(e){}

// ── Session draft helpers (js/82 calls these) ──
// The on-screen pairs that hold a value, for the session draft on this device
function _pkCollect(){
  var o={};
  document.querySelectorAll('#tab-content .pk-pair').forEach(function(p){var v=p.getAttribute('data-pkv');if(v)o[p.getAttribute('data-pk')]=v;});
  return o;
}
function _pkRestore(picks){
  Object.keys(picks||{}).forEach(function(k){if(String(k).indexOf('e_')===0)return;_pkSet(k,picks[k],true);});
  document.querySelectorAll('#tab-content .pk-group').forEach(_pkTaCount);
}
// A draft saved by the older version (buttons) -> the same value in the new boxes, so an update in the middle of a session loses nothing
function _pkLegacyDraft(dataId,dataVal){
  var v=null;
  if(/^ft_/.test(dataId)){v=(dataVal==='C'||dataVal==='I'||dataVal==='P'||dataVal==='N/A')?dataVal:null;}
  else if(/^ta_.+_\d+$/.test(dataId)){v=(dataVal==='+')?'C':(dataVal==='P')?'P':(dataVal==='-'||dataVal==='−')?'I':null;}
  if(v===null)return false;
  return _pkSet(dataId,v,true);
}

// ── "Last trial last session" and "last session prompts" notes (read only: the saved session records are the source) ──
var _pkLastIdx=null;
function _pkBuildLast(){
  var idx={};
  var ss=(DB.sessions||[]).filter(function(s){return s.clientId===selectedClientId&&!_sessIsSchool(s);}).sort(function(a,b){return _sessCmp(b,a);});
  ss.forEach(function(s){
    (s.lessonData||[]).forEach(function(ld){
      (ld.targets||[]).forEach(function(te){
        if(!te||te.na||te.dataType==='maintenance')return;
        var o=idx[te.targetId]||(idx[te.targetId]={});
        if(!o.last&&te.lastTrial){var _lv=_pkVal(te.lastTrial,te.lastNR,te.lastPrompt);if(te.lastTrial==='P'&&_lv!=='P')_lv='P ('+_lv+')';o.last={v:_lv,date:s.date,tx:s.txName||''};} // v-EL: C / I / NR / P / P (code)
        if(!o.ta&&te.steps){
          var pr=[];te.steps.forEach(function(st,i){if(st&&st.result==='P'&&(!Array.isArray(te.focus)||st.isTeaching||st.mastered))pr.push('step '+(i+1)+' <b>'+esc(st.pc||'P')+'</b>');});
          if(pr.length)o.ta={txt:pr.join(' · '),date:s.date,tx:s.txName||''};
        }
      });
    });
  });
  _pkLastIdx=idx;
}
function _pkLastNote(targetId,isTa){
  if(!_pkLastIdx)_pkBuildLast();
  var o=_pkLastIdx[targetId];if(!o)return '';
  var who=function(x){return x.tx?' · '+esc(String(x.tx).split(' ')[0]):'';};
  if(isTa&&o.ta)return '<div class="pk-lastn">'+ic('undo',16)+' <span>Last time: '+o.ta.txt+'</span></div>'; // v-EM: short, no date or TX name
  if(!isTa&&o.last&&o.last.v)return '<div class="pk-lastn">'+ic('undo',16)+' <span>Last trial was <b>'+esc(o.last.v)+'</b></span></div>'; // v-EL: short, no date or TX name
  return '';
}

// ── closeable prompt cheat-sheet (only place the full names are shown; the choice to hide it is kept on this device only) ──
function _pkCheatOpen(){try{return localStorage.getItem('care_pk_cheat')!=='0';}catch(e){return true;}}
function _pkCheatInner(){
  if(_pkCheatOpen()){
    return '<div class="pk-cheat"><div class="pk-ch"><span>Prompt cheat-sheet</span><button type="button" class="pk-x" onclick="_pkCheat(false)" aria-label="Close the cheat-sheet">'+ic('x',18)+'</button></div>'
      +'<div class="pk-keyg">'+_PK_PROMPTS.map(function(x){return '<span><b>'+x[0]+'</b> '+esc(x[1])+'</span>';}).join('')+'</div>'
      +'<div class="pk-keyn"><b>C</b> correct · <b>I</b> incorrect · <b>NR</b> no response (counts as I)</div></div>';
  }
  return '<button type="button" class="pk-cheato" onclick="_pkCheat(true)">Show prompt cheat-sheet</button>';
}
function _pkCheatHtml(){return '<div id="pk-cheat-wrap" class="pk-cheat-wrap unlock-exempt">'+_pkCheatInner()+'</div>';}
function _pkCheat(on){
  try{localStorage.setItem('care_pk_cheat',on?'1':'0');}catch(e){}
  var w=document.getElementById('pk-cheat-wrap');if(w)w.innerHTML=_pkCheatInner();
}
