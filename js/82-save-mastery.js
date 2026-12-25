// ── Session draft: save/restore in-progress form data when switching tabs ──
const SESS_DRAFT_KEY='sess_draft_v1';
const BIP_DRAFT_KEY='bip_draft_v1';

function getBIPDraft(){try{return JSON.parse(localStorage.getItem(BIP_DRAFT_KEY))||{};}catch(e){return{};}}
function saveBIPDraft(entry){
  const draft=getBIPDraft();
  if(!draft.pending)draft.pending=[];
  draft.pending.push(entry);
  try{localStorage.setItem(BIP_DRAFT_KEY,JSON.stringify(draft));}catch(e){console.warn('BIP draft save failed',e);}
}
function clearBIPDraft(clientId,date){
  const draft=getBIPDraft();
  if(!draft.pending){localStorage.removeItem(BIP_DRAFT_KEY);return;}
  draft.pending=draft.pending.filter(function(e){return!(e.clientId===clientId&&e.date===date);});
  if(!draft.pending.length)localStorage.removeItem(BIP_DRAFT_KEY);
  else localStorage.setItem(BIP_DRAFT_KEY,JSON.stringify(draft));
}
function getPendingBIPLogs(clientId,date){
  const draft=getBIPDraft();
  return(draft.pending||[]).filter(function(e){return e.clientId===clientId&&e.date===date;});
}
// v-DK: a waiting (not yet sent) BIP log leaves this device ONLY after the database has confirmed THAT log.
// Before v-DK one log sent OK removed every waiting log of the same child + date (clearBIPDraft), so on a day
// with a School and a Home session a School log could silently wipe an unsent Home log. clearBIPDraft is no
// longer called anywhere; never go back to clearing waiting logs by child + date.
function _bipDraftDrop(id){
  const draft=getBIPDraft();if(!draft.pending)return;
  draft.pending=draft.pending.filter(function(e){return e.id!==id;});
  try{if(!draft.pending.length)localStorage.removeItem(BIP_DRAFT_KEY);else localStorage.setItem(BIP_DRAFT_KEY,JSON.stringify(draft));}catch(e){console.warn('BIP draft update failed',e);}
}
function _bipPendingCount(){return (getBIPDraft().pending||[]).length;}
// Send ONE waiting log. A new log is only ADDED: if it already reached the database (e.g. the first send
// timed out but arrived, then a supervisor corrected it) the database copy is kept. A log whose rate was redone
// for new session hours (_rr, from _bipRerateSession) replaces its row.
async function _bipSendOne(pe,quiet){
  var r=await sbUpsert('behaviors',_bipRow(pe),{quiet:!!quiet,ignoreDup:!pe._rr});
  if(r===null)return false;
  _bipDraftDrop(pe.id);
  try{if(DB&&DB.behaviors&&_clientLoaded[pe.clientId]&&!DB.behaviors.some(function(x){return x.id===pe.id;})){var c=JSON.parse(JSON.stringify(pe));delete c._rr;DB.behaviors.push(c);}}catch(e){}
  return true;
}
// Send every waiting log on this device (any child, any date), quietly. Runs by itself: 20 s after the page
// opens, every 2 minutes, when the connection comes back, when the app is opened again, and after a log is
// sent OK. Nobody has to log out, log in or press anything.
var _bipSending=false;
async function _bipSendPending(){
  if(_bipSending)return null;
  if(typeof currentUser==='undefined'||!currentUser)return null;
  var list=(getBIPDraft().pending||[]).slice();
  if(!list.length){_bipPendingNote();return {sent:0,left:0};}
  if(typeof navigator!=='undefined'&&navigator.onLine===false){_bipPendingNote();return {sent:0,left:list.length};}
  _bipSending=true;var sent=0;
  try{for(const pe of list){if(await _bipSendOne(pe,true))sent++;}}
  catch(e){console.warn('BIP re-send',e);}
  finally{_bipSending=false;}
  var left=_bipPendingCount();
  if(sent)showSaveStatus(left?'pending':'saved',left?(sent+' BIP log'+(sent>1?'s':'')+' sent, '+left+' still waiting'):(sent+' waiting BIP log'+(sent>1?'s':'')+' sent \u2713'));
  _bipPendingNote();
  return {sent:sent,left:left};
}
async function _bipSendNow(){
  var r=await _bipSendPending();
  if(r&&r.left)toast('Still waiting \u2014 no connection yet. The app keeps trying by itself.','error',6000);
  else if(r&&!r.left)toast('All BIP logs sent \u2713');
}
// The "waiting to send" line (BIP tab). Look only: it never changes the waiting logs.
function _bipWaitTxt(n){return '\u23F3 <strong>'+n+' BIP log'+(n>1?'s are':' is')+' waiting to send</strong> from this device (no connection when '+(n>1?'they were':'it was')+' logged). '+(n>1?'They send':'It sends')+' by '+(n>1?'themselves':'itself')+' when the connection is back \u2014 no need to log out or do anything. <button class="btn btn-xs btn-outline" onclick="_bipSendNow()">Send now</button>';}
function _bipWaitHtml(){var n=_bipPendingCount();return '<div id="bip-wait-note" class="no-print" style="'+(n?'':'display:none;')+'font-size:.8rem;color:#8a3a2e;background:#fdeae4;border:1px solid #f3c6b8;border-radius:8px;padding:8px 10px;margin-bottom:12px;line-height:1.5">'+(n?_bipWaitTxt(n):'')+'</div>';}
function _bipPendingNote(){try{var el=document.getElementById('bip-wait-note');if(!el)return;var n=_bipPendingCount();el.style.display=n?'':'none';el.innerHTML=n?_bipWaitTxt(n):'';}catch(e){}}
try{
  window.addEventListener('online',function(){setTimeout(_bipSendPending,1500);});
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')setTimeout(_bipSendPending,1500);});
  setInterval(function(){_bipSendPending();},120000);
  setTimeout(function(){_bipSendPending();},20000);
}catch(e){}

// ── Save status indicator ──
function showSaveStatus(state,msg){
  let el=document.getElementById('save-status-badge');
  if(!el){
    el=document.createElement('div');
    el.id='save-status-badge';
    el.style.cssText='position:fixed;top:66px;left:50%;transform:translateX(-50%);padding:12px 26px;border-radius:26px;font-size:1.05rem;font-weight:700;z-index:9999;transition:opacity .35s;cursor:default;box-shadow:0 6px 20px rgba(0,0,0,.22);white-space:nowrap;text-align:center';
    document.body.appendChild(el);
  }
  // v-DH: a hidden badge never blocks the buttons under it; a warning can be tapped away and a failed-save
  // message fades by itself after 20 s (or as soon as a later save works). Look only: saving is unchanged.
  clearTimeout(el._t);
  var _hide=function(){el.style.opacity='0';el.style.pointerEvents='none';};
  var _show=function(){el.style.opacity='1';el.style.pointerEvents='auto';};
  var _tap=function(){el.style.cursor='pointer';el.title='Tap to close';el.onclick=function(){clearTimeout(el._t);_hide();};};
  el.style.cursor='default';el.title='';el.onclick=null;
  var _m=function(d){return String(msg||d).replace(/^\s*✓\s*/,'').replace(/\s*✓\s*$/,'');};
  if(state==='saving'){
    el.style.background='#c98a12';el.style.color='#fff';
    el.textContent='⟳ Saving…';_show();
  } else if(state==='saved'){
    el.style.background='#4fa14a';el.style.color='#fff';
    el.textContent='✓ '+_m('Saved');_show();
    el._t=setTimeout(_hide,5000);
  } else if(state==='pending'){
    el.style.background='#c98a12';el.style.color='#fff';
    el.textContent='⚠ '+(msg||'Unsaved logs — will sync at End Session')+'  ✕';_show();_tap();
  } else if(state==='error'){
    el.style.background='#d84a3a';el.style.color='#fff';
    el.textContent='⚠ '+(msg||'Save failed — check connection')+'  ✕';_show();_tap();
    el._t=setTimeout(_hide,20000);
  } else {
    _hide();
  }
}

function showUnsavedBanner(msg){
  let b=document.getElementById('unsaved-banner');
  if(!b){
    b=document.createElement('div');
    b.id='unsaved-banner';
    b.style.cssText='position:fixed;top:0;left:0;right:0;background:#e11d2e;color:#fff;z-index:10000;padding:16px 20px;display:flex;align-items:center;justify-content:center;gap:16px;font-weight:800;font-size:1.15rem;letter-spacing:.01em;box-shadow:0 4px 18px rgba(0,0,0,.35);text-align:center;flex-wrap:wrap;animation:unsavedPulse 1.3s ease-in-out infinite';
    document.body.appendChild(b);
  }
  b.innerHTML='<span style="font-size:1.35rem">\u26A0</span><span>NOT SAVED \u2014 '+(msg||'your session data has not saved yet')+'</span><button onclick="retrySaveSession()" style="background:#fff;color:#c0221f;border:none;padding:11px 26px;border-radius:10px;font-weight:800;font-size:1.05rem;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)">Save again</button>';
  b.style.display='flex';
}
function hideUnsavedBanner(){const b=document.getElementById('unsaved-banner');if(b)b.remove();}
function retrySaveSession(){
  if(currentView==='client'&&selectedTab==='session'){saveSession();}
  else{toast('Go back to the session screen, then press End & Save.','error',4000);}
}
// v-FC: true only when the 1:1 session form of the selected child is on screen AND its saved draft has already been put back after
// the last redraw. Otherwise a draft write would copy another tab, or a fresh empty form, over the real draft.
var _sessRestorePending=false;
function _sessFormOnScreen(){
  if(_sessRestorePending)return false;
  var m=document.getElementById('sess-form-mark');
  return !!(m&&selectedClientId&&m.getAttribute('data-cid')===selectedClientId&&m.closest('#tab-content'));
}
// v-FC: the stored draft belongs to a 1:1 session that is still running on this device (so it holds unsaved taps).
function _sessDraftRunning(d){try{var ss=getSessState();return !!(d&&d.clientId&&ss&&ss.started&&ss.clientId===d.clientId);}catch(e){return false;}}
function _sessDraftStored(){try{return JSON.parse(localStorage.getItem(SESS_DRAFT_KEY)||'null');}catch(e){return null;}}
// v-FC: write a draft that is still waiting from a tap (less than a second ago) right now, while the tap is on screen.
function _sessDraftFlush(){if(typeof _draftInputTimer!=='undefined'&&_draftInputTimer){clearTimeout(_draftInputTimer);_draftInputTimer=null;try{saveSessionDraft();}catch(e){console.warn('Draft flush failed',e);}}}
// v-FC: opening another child keeps the draft of a session still running (after a page reload nothing is selected yet,
// and before v-FC the first tap on the child deleted every unsaved tap); a draft of a session that is not running goes as before.
function _sessDraftDropIfStale(){if(_sessDraftRunning(_sessDraftStored()))return;clearSessionDraft();}
function saveSessionDraft(){
  if(!selectedClientId)return;
  if(!_clientLoaded[selectedClientId])return; // client still loading — the session form isn't on screen
  if(!_sessFormOnScreen())return; // v-FC: never take a draft from another tab or from a redrawn form not yet filled back in
  var _oldD=_sessDraftStored();if(_oldD&&_oldD.clientId&&_oldD.clientId!==selectedClientId&&_sessDraftRunning(_oldD))return; // v-FC: never write over the draft of another child whose session is running
  const draft={clientId:selectedClientId,inputs:{},buttons:{},checkboxes:{},picks:{}};

  // text inputs + number inputs
  document.querySelectorAll('#tab-content input[type=text],#tab-content input[type=number]').forEach(el=>{
    if(el.id)draft.inputs[el.id]=el.value;
  });
  // textareas (session notes, parent note)
  document.querySelectorAll('#tab-content textarea').forEach(el=>{
    if(el.id)draft.inputs[el.id]=el.value;
  });
  // selected CPI/FT/rating buttons (have .sel or .ft-sel or .rating-sel)
  document.querySelectorAll('#tab-content button.sel,#tab-content button.ft-sel,#tab-content button.rating-sel').forEach(el=>{
    const key=(el.dataset.id||'')+'__'+(el.dataset.val||el.textContent.trim());
    draft.buttons[key]=true;
  });
  // v-EF: first trial / last trial / task-analysis pick pairs (one short value each)
  try{draft.picks=_pkCollect();}catch(e){}
  // N/A checkboxes
  document.querySelectorAll('#tab-content input[type=checkbox]').forEach(el=>{
    if(el.id)draft.checkboxes[el.id]=el.checked;
  });
  // open/closed <details> (expanded lessons)
  const opens=[];
  document.querySelectorAll('#tab-content details').forEach(el=>{
    if(el.open&&el.querySelector('summary'))opens.push(el.querySelector('h3,summary')&&(el.querySelector('h3')||el.querySelector('summary')).textContent.trim());
  });
  draft.openDetails=opens;

  try{localStorage.setItem(SESS_DRAFT_KEY,JSON.stringify(draft));var _dts=document.getElementById('draft-ts');if(_dts){var _n=new Date(),_p=function(x){return(x<10?'0':'')+x;};_dts.textContent='\u2713 Draft saved '+_p(_n.getHours())+':'+_p(_n.getMinutes())+':'+_p(_n.getSeconds());_dts.style.color='#4fa14a';}}catch(e){console.warn('Draft save failed',e);}
}

function restoreSessionDraft(){
  if(!selectedClientId)return;
  let draft;
  try{const raw=localStorage.getItem(SESS_DRAFT_KEY);if(!raw)return;draft=JSON.parse(raw);}catch(e){return;}
  if(!draft||draft.clientId!==selectedClientId)return;

  // inputs / textareas
  Object.keys(draft.inputs||{}).forEach(id=>{
    const el=document.getElementById(id);
    if(el&&el.value!==draft.inputs[id])el.value=draft.inputs[id];
  });
  // restore selected buttons
  Object.keys(draft.buttons||{}).forEach(key=>{
    const parts=key.split('__');const dataId=parts[0];const dataVal=parts.slice(1).join('__');
    // try data-val match
    let btn=document.querySelector('button[data-id="'+dataId+'"][data-val="'+dataVal+'"]');
    if(!btn){
      // fallback: match by text content for CPI buttons
      document.querySelectorAll('button[data-id="'+dataId+'"]').forEach(b=>{if(b.textContent.trim()===dataVal)btn=b;});
    }
    if(!btn){try{_pkLegacyDraft(dataId,dataVal);}catch(e){}} // v-EF: a draft made before the pick boxes existed
    if(btn){
      if(btn.classList.contains('ft-btn'))btn.classList.add('ft-sel');
      else if(btn.dataset.id&&btn.dataset.id.startsWith('rt_'))btn.classList.add('rating-sel');
      else btn.classList.add('sel');
      btn.style.background='var(--primary)';btn.style.color='#fff';
    }
  });
  // v-EF: pick pairs
  try{_pkRestore(draft.picks);}catch(e){}
  // checkboxes
  Object.keys(draft.checkboxes||{}).forEach(id=>{
    const el=document.getElementById(id);
    if(el)el.checked=draft.checkboxes[id];
  });
  // re-open details
  if(draft.openDetails&&draft.openDetails.length){
    document.querySelectorAll('#tab-content details').forEach(el=>{
      const h=el.querySelector('h3')||el.querySelector('summary');
      if(h&&draft.openDetails.includes(h.textContent.trim()))el.open=true;
    });
  }
  // recalculate any % labels
  document.querySelectorAll('[id^="cor_"],[id^="tot_"]').forEach(el=>{
    const id=el.id.replace(/^(cor_|tot_)/,'');
    calcPct(id);
  });
}

function clearSessionDraft(){
  // v-EF: a tap made less than a second before End & Save has its draft write still waiting; cancel it so it cannot bring the saved session back as a draft
  try{if(typeof _draftInputTimer!=='undefined'&&_draftInputTimer){clearTimeout(_draftInputTimer);_draftInputTimer=null;}}catch(e){}
  localStorage.removeItem(SESS_DRAFT_KEY);
}

async function saveSession(){
  const ssEl=document.getElementById('ss-date');
  const stEl=document.getElementById('ss-time');
  const ss3=getSessState();
  const date=(ssEl&&ssEl.value)||ss3.date||_todayLocal();
  const sessTime=_hrsOk(stEl?stEl.value:ss3.sessTime); // v-DI: never a guessed default
  if(!sessTime){_hrsNeed('ss-time','Type the session hours before End & Save');return;}
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId);
  const lessonData=[];

  lessons.forEach(lesson=>{
    const ld={lessonId:lesson.id,lessonName:lesson.name,targets:[]};
    const lnote=(document.getElementById('lnote_'+lesson.id)||{}).value||'';
    ld.note=lnote;

    if(lesson.phase==='acquisition'){
      lesson.sds.forEach(sd=>{
        sd.targets.filter(t=>t.status!=='mastered'&&!_isStimT(t)).forEach(target=>{
          const id=lesson.id+'_'+sd.id+'_'+target.id;
          const entry={targetId:target.id,targetName:target.name,sdId:sd.id,dataType:target.dataType};

          if(target.dataType==='percent'){
            const corEl=document.getElementById('cor_'+id);
            const totEl=document.getElementById('tot_'+id);
            // Only record if Tx explicitly typed in the correct field (non-empty)
            const corTyped=corEl&&corEl.value.trim()!=='';
            if(corTyped){
              const tot=parseInt((totEl||{}).value)||target.trialCount;
              const cor=Math.min(parseInt(corEl.value)||0,tot);
              entry.correct=cor;entry.total=tot;entry.pct=Math.round(cor/tot*100);
            } else {entry._skipped=true;}
          } else if(target.dataType==='rating'){
            const sel=document.querySelector('.cpi-btn[data-id="rt_'+id+'"].rating-sel');
            if(sel){entry.rating=parseInt(sel.dataset.val);entry.pct=_rsPct(target,entry.rating);}
            else {entry._skipped=true;}
          } else if(target.dataType==='ta'){
            const mode=target.chainingMode||'total';
            const teachIdx=getCurrentStepIndex(target);
            entry.chainingMode=mode;entry.teachIdx=teachIdx;
            entry.steps=target.taSteps.map((s,i)=>{
              const isMastered=isStepMastered(target,i);
              if(isMastered)return{step:s,stepIdx:i,mastered:true};
              // v-EF: the step's pick pair. C = '+', I and NR = '-' (NR also gets nr:true), a prompt = 'P' (also pc:<code>)
              const pk=_pkParse(_pkGet('ta_'+id+'_'+i));
              const res=pk.r==='C'?'+':pk.r==='I'?'-':pk.r==='P'?'P':'';
              const st={step:s,stepIdx:i,result:res,isTeaching:mode!=='total'&&i===teachIdx};
              if(pk.nr)st.nr=true;
              if(pk.pc)st.pc=pk.pc;
              return st;
            });
            // percent = C steps / total — only record if at least one step was scored
            const cCount=entry.steps.filter(x=>x.result==='+').length;
            const anyScored=entry.steps.some(x=>!!x.result); // a mastered step has no result of its own: alone it is not data (it used to save a false 0%)
            if(anyScored&&target.taSteps.length>0)entry.pct=Math.round(cCount/target.taSteps.length*100);
            else entry._skipped=true;
            // update chaining records
            if(mode!=='total'&&teachIdx>=0){
              const teachRes=entry.steps[teachIdx]&&entry.steps[teachIdx].result;
              if(teachRes==='+'){
                if(!target.stepMasteryRecords)target.stepMasteryRecords={};
                if(!target.stepMasteryRecords[teachIdx])target.stepMasteryRecords[teachIdx]=[];
                target.stepMasteryRecords[teachIdx].push({txId:currentUser.id,date,result:'+'});
                if(isStepMastered(target,teachIdx)){
                  const allDone=target.taSteps.every((_,i)=>isStepMastered(target,i));
                  if(allDone&&!_keepActiveHold(target))target.status='flagged';
                }
              }
            }
          } else if(target.dataType==='tally'){
            const tallyEl=document.getElementById('tally_'+id);
            const tallyRaw=tallyEl?tallyEl.value.trim():'';
            const tallyVal=tallyRaw!==''?parseInt(tallyRaw):NaN;
            if(!isNaN(tallyVal)){entry.count=tallyVal;entry.pct=null;}
            else{entry._skipped=true;}
          } else if(target.dataType==='checklist'){
            // checklist = First Trial only — mark as skipped until FT button is selected
            entry._skipped=true; // will be unset below if FT is selected
          }
          // First Trial result (percent + checklist)
          // v-EF: first trial (feeds mastery exactly as before) and last trial (NEW, fading prompts only: never feeds mastery or percentages)
          const _ftPk=_pkParse(_pkGet('ft_'+id)),_ltPk=_pkParse(_pkGet('lt_'+id));
          if(_ftPk.r){
            entry.firstTrial=_ftPk.r;               // C / I / P (or an old N/A), same values as before
            if(_ftPk.nr)entry.firstNR=true;         // no response: stored as I + this tag
            if(_ftPk.pc)entry.firstPrompt=_ftPk.pc; // prompted: stored as P + the short code
            if(target.dataType==='checklist')entry._skipped=false;else if(target.dataType==='percent')delete entry._skipped; // a first trial alone is data (a % target then has no percent)
          }
          if(_ltPk.r&&target.dataType==='percent'){ // v-EK: last trial only on % correct targets
            entry.lastTrial=_ltPk.r;
            if(_ltPk.nr)entry.lastNR=true;
            if(_ltPk.pc)entry.lastPrompt=_ltPk.pc;
            delete entry._skipped; // a last trial alone is still data (never dropped)
          }

          if(!entry._skipped){
            ld.targets.push(entry);
            // check mastery for percent/rating
            if(entry.pct!=null)checkMastery(lesson,target,date,entry.pct,entry.rating);
          }
        });
        // maintenance checklist
        sd.targets.filter(t=>t.status==='mastered'&&!_isStimT(t)).forEach(target=>{
          const sel=document.querySelector('.cpi-btn[data-id="mc_'+lesson.id+'_'+target.id+'"].sel');
          if(sel)ld.targets.push({targetId:target.id,targetName:target.name,sdId:sd.id,dataType:'maintenance',result:sel.classList.contains('plus')?'+':sel.classList.contains('minus')?'-':'P'});
        });
      });
    } else if(lesson.phase==='dt'){
      const dtId='dt_'+lesson.id;
      const ftSel=document.querySelector('.cpi-btn[data-id="dtft_'+dtId+'"].sel');
      const cor=parseInt((document.getElementById('dtcor_'+dtId)||{}).value)||0;
      const tot=parseInt((document.getElementById('dttot_'+dtId)||{}).value)||0;
      const pct=tot>0?Math.round(cor/tot*100):null;
      const ftResult=ftSel?(ftSel.classList.contains('plus')?'+':'-'):null;
      if(ftResult||pct!=null){
        ld.dtData={stepIndex:lesson.dtStepIndex,stepName:(lesson.dtType==='successive'?DT_SUCCESSIVE:DT_SIMULTANEOUS)[lesson.dtStepIndex||0],firstTrial:ftResult,correct:cor,total:tot,pct};
        // check DT step advancement: 80% first trial unprompted x2 consecutive x2 Tx
        checkDTStepAdvance(lesson,date,ftResult,pct);
      }
    }

    // Stimuli Checklist marks (kept in a local draft while on the Stimuli tab) go into this session record
    // Guarded: a problem with stimulus marks must never stop the rest of the session from saving
    let _stm=null;try{_stm=_stimForLesson(lesson.id,date,ss3.date);}catch(e){console.warn('stimuli skipped',e);}
    if(_stm)ld.stim=_stm;
    if(ld.targets.length||ld.dtData||ld.stim)lessonData.push(ld);
  });

  const txNotes=((document.getElementById('tx-sess-notes')||document.getElementById('ss-sess-notes')||{}).value)||(getSessState()._ssNote||'')||'';
  const ss_save=getSessState();
  // Save parent note to sessState so it persists until End Session
  const _pnEl=document.getElementById('parent-note-input');
  if(_pnEl)updateSessState('parentNote',_pnEl.value.trim());
  const _pnVal=(document.getElementById('parent-note-input')||{}).value||ss_save.parentNote||'';
  // Systemic empty-save guard: never silently save a session with no real data (catches wrong-tab/lost-draft/accidental ends and rating ghosts)
  var _hasRealData=lessonData.some(function(ld){
    if(ld.dtData)return true;
    try{if(_stimHasMarks(ld.stim))return true;}catch(e){}
    return (ld.targets||[]).some(function(t){return (t.dataType!=='maintenance'&&(t.pct!=null||t.count!=null||t.rating!=null||t.steps!=null||t.firstTrial!=null||t.lastTrial!=null))||(t.dataType==='maintenance'&&t.result!=null);});
  });
  if(!_hasRealData&&(ss_save.setting||'therapy')!=='shadow'){
    if(!confirm('\u26A0 This session has NO data recorded yet.\n\nSave it empty anyway?\n\nTap Cancel to go back and enter data — nothing you typed will be lost.'))return;
  }
  const newSess={id:(ss_save._sid||uid()),clientId:selectedClientId,date,txId:currentUser.id,txName:currentUser.name,sessTime,sessType:ss_save.sessType||'overlap',setting:ss_save.setting||'therapy',parentNote:_pnVal,notes:txNotes,lessonData};
  // Save to Supabase FIRST — only commit to local state if it succeeds
  toast('Saving session…');
  showSaveStatus('saving','Saving session...');
  let _sessCommitted=false;
  try{
    const saveResult=await sbSaveSession(sessionToRow(newSess));
    if(saveResult===null){
      showSaveStatus('error','Session save failed — check connection');
      toast('⚠ Session save failed — check your connection and try again','error',6000);
      showUnsavedBanner('press \u201CSave again\u201D to retry \u2014 your data is still here');
      // Do NOT clear state — TX can retry by pressing End Session again
      return;
    }
    // Supabase confirmed save — now commit to local state
    DB.sessions.push(newSess);_sessCommitted=true;
    hideUnsavedBanner();
    // Persist first trial results onto target.firstTrialData[]
    lessonData.forEach(function(ld){
      const lesson2=DB.lessons.find(function(l){return l.id===ld.lessonId;});
      if(!lesson2)return;
      (ld.targets||[]).forEach(function(te){
        if(te.na||!te.firstTrial)return;
        lesson2.sds.forEach(function(sd2){
          const tgt=sd2.targets.find(function(t){return t.id===te.targetId;});
          if(!tgt)return;
          if(!tgt.firstTrialData)tgt.firstTrialData=[];
          const _fti={date:date,result:te.firstTrial,txId:currentUser.id,txName:currentUser.name};
          if(te.firstNR)_fti.nr=true;if(te.firstPrompt)_fti.pc=te.firstPrompt; // v-EF
          tgt.firstTrialData.push(_fti);
          if(tgt.dataType==='checklist')checkFirstTrialCriteria(lesson2,tgt);
        });
      });
    });
    // Change 1: auto-introduce not_started targets when TX records any data
    lessonData.forEach(function(ld){
      const _lesson=DB.lessons.find(function(l){return l.id===ld.lessonId;});
      if(!_lesson)return;
      (ld.targets||[]).forEach(function(te){
        if(te.na)return;
        _lesson.sds.forEach(function(sd2){
          const tgt=sd2.targets.find(function(t){return t.id===te.targetId;});
          if(!tgt||tgt.status!=='not_started')return;
          tgt.status='in_progress';
          if(!tgt.introducedDate)tgt.introducedDate=date;
        });
      });
    });
    clearSessState();
    clearSessionDraft();
    try{_stimDraftClear(newSess.clientId);}catch(e){}
    _stopSessAutoSave();
    // Flush lesson/bip changes (mastery updates, first trial data, etc)
    await flushSave();

    // Retry any pending BIP logs that failed to save during session
    const _pendingBIP=getPendingBIPLogs(newSess.clientId,newSess.date);
    if(_pendingBIP.length){
      showSaveStatus('saving','Sending '+_pendingBIP.length+' waiting BIP log(s)...');
      let _failCount=0;
      // v-DK: each log leaves the device only when THAT log is confirmed (never by child + date)
      for(const _pe of _pendingBIP){if(!(await _bipSendOne(_pe,true)))_failCount++;}
      if(_failCount>0){showSaveStatus('pending',_failCount+' BIP log(s) still waiting \u2014 kept on this device, they send by themselves when the connection is back');}
      else{showSaveStatus('saved','All BIP logs sent \u2713');}
    } else {
      showSaveStatus('saved','Session saved ✓');
    }

    if(_pendingBIP.length)toast('Session saved ✓');   // v-FN: otherwise the green "Session saved ✓" badge above already says it (no second message)
    selectedTab='checklist';render();
  }catch(e){
    console.error('saveSession error',e);
    toast('⚠ Could not save this session. Your entries are still on screen — please check your connection and press save again.','error',8000);
    if(_sessCommitted)DB.sessions.pop();
  }
}

// A rating target is judged on the ratings themselves (_rsMet), never on a stored pct (an edited rating could leave an old pct behind).
function checkMastery(lesson,target,date,pct,rating){
  if(target.status==='mastered'||target.status==='flagged'||_keepActiveHold(target))return;
  const rule=lesson.masteryRule||{pct:80,sessions:3,therapists:2};
  const isRt=target.dataType==='rating';
  const scores=[],line=_plReset(lesson,target); // a phase line restarts the count: only sessions after it (this one is saved now)
  DB.sessions.filter(s=>s.clientId===selectedClientId&&(!line||_plAfter(s.date,_sessSavedAt(s),line))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,rule.sessions*3).forEach(s=>{
    s.lessonData&&s.lessonData.forEach(ld=>{
      if(ld.lessonId!==lesson.id)return;
      ld.targets&&ld.targets.forEach(t=>{if(t.targetId!==target.id)return;if(isRt?(t.rating!=null&&!t.na):t.pct!=null)scores.push({pct:t.pct,rating:t.rating,txId:s.txId,date:s.date});});
    });
  });
  scores.unshift({pct,rating,txId:currentUser.id,date});
  if(scores.length>=rule.sessions){
    const recent=scores.slice(0,rule.sessions);
    if(recent.every(x=>isRt?_rsMet(lesson,target,x.rating):x.pct>=rule.pct)&&new Set(recent.map(x=>x.txId)).size>=rule.therapists){
      target.status='flagged';
      // Auto-advance: activate next not_started target in same SD
      const sd=lesson.sds.find(sd=>sd.targets.some(t=>t.id===target.id));
      if(sd){
        const idx=sd.targets.findIndex(t=>t.id===target.id);
        const next=sd.targets.slice(idx+1).find(t=>t.status==='not_started');
        if(next){next.status='in_progress';next.introducedDate=date;toast('✅ '+target.name+' mastered → '+next.name+' now active',4000);}
        else{toast('✅ '+target.name+' mastered! All targets in this SD complete.',3000);}
      }
      saveData();
    }
  }
}

function _backtrackFirstTrial(){
  if(!selectedClientId||(typeof isViewOnly==='function'&&isViewOnly()))return 0;
  var changed=0;
  (DB.lessons||[]).filter(function(l){return l.clientId===selectedClientId;}).forEach(function(lesson){
    (lesson.sds||[]).forEach(function(sd){
      (sd.targets||[]).forEach(function(t){
        if(t.dataType!=='checklist'||t.status==='mastered'||t.status==='flagged'||_keepActiveHold(t))return;
        var e=_ftStepEval(lesson,t);
        if(e.met&&e.isLast){t.status='flagged';changed++;}
      });
    });
  });
  if(changed)saveData();
  return changed;
}

function _ftStepStart(target){
  const cur=target.dtStepIndex||0;
  const ch=(target.dtStepChanges||[]).filter(function(c){return c.to===cur&&c.date;});
  return ch.length?ch[ch.length-1]:null;
}
function _ftStepEval(lesson,target){
  const rule=lesson.masteryRule||{sessions:3,therapists:2};
  const steps=target.teachingSteps||[];
  const cur=target.dtStepIndex||0;
  const start=_ftStepStart(target),line=_plReset(lesson,target); // a step move or a phase line restarts the count
  const hist=(target.firstTrialData||[]).filter(function(f){
    if(start&&!(f.date>start.date||(f.date===start.date&&(!start.ts||_plFtAt(f)>start.ts))))return false;
    if(line&&!(f.date>line.date||(f.date===line.date&&_plFtAt(f)>line.ts)))return false;
    var n=normFT(f.result);return n==='C'||n==='P'||n==='I';
  });
  var streak=0;for(var i=hist.length-1;i>=0;i--){if(normFT(hist[i].result)==='C')streak++;else break;}
  const recent=hist.slice(-rule.sessions);
  const txCount=new Set(recent.map(function(f){return f.txId;})).size;
  const met=hist.length>=rule.sessions&&recent.every(function(f){return normFT(f.result)==='C';})&&txCount>=rule.therapists;
  const isLast=steps.length<=1||cur>=steps.length-1;
  return {rule:rule,steps:steps,cur:cur,streak:streak,txCount:txCount,met:met,isLast:isLast};
}
function checkFirstTrialCriteria(lesson,target){
  if(!target||target.dataType!=='checklist')return;
  if(target.status==='mastered'||target.status==='flagged'||_keepActiveHold(target))return;
  const e=_ftStepEval(lesson,target);
  if(!e.met||!e.isLast)return;
  target.status='flagged';
  const sd=lesson.sds.find(function(x){return x.targets.some(function(t){return t.id===target.id;});});
  if(sd){
    const idx=sd.targets.findIndex(function(t){return t.id===target.id;});
    const next=sd.targets.slice(idx+1).find(function(t){return t.status==='not_started';});
    const today=_workDate();
    if(next){next.status='in_progress';next.introducedDate=today;toast('✅ '+target.name+' met criteria (all steps) → '+next.name+' now active',4000);}
    else{toast('✅ '+target.name+' met criteria — all steps complete!',3000);}
  }
  saveData();
}

// v-EU: who may press Meet criteria (move a target to its next teaching step): seniors, supervisors, directors.
// Never on a view-only case or a limited cover day. Juniors / QCD see the banner but no button.
function _mcCan(){
  var r=currentUser&&currentUser.role;
  if(!['senior','supervisor','director'].includes(r))return false;
  if(typeof isViewOnly==='function'&&isViewOnly())return false;
  if(typeof _coverSupLimited==='function'&&_coverSupLimited())return false;
  return true;
}
// v-EU: a first-trial target whose CURRENT teaching step met criteria and is not the last step (else null)
function _mcStepReady(lesson,t){
  if(!lesson||!t||t.dataType!=='checklist')return null;
  if(t.status==='mastered'||t.status==='flagged'||t.status==='on_hold')return null;
  if(!(t.teachingSteps&&t.teachingSteps.length>1))return null;
  var e=_ftStepEval(lesson,t);
  return (e.met&&!e.isLast)?e:null;
}
// v-EU: the ONE criteria banner, on the Session screen (where='sess', everyone) and in Program Edit (where='edit').
// Step met -> Meet criteria button inside the banner (_mcCan). Ready to master -> waits for a supervisor;
// no Mastered button here (supervisors use Mastered beside Edit). Only reads; the buttons call the usual functions.
function _critBanner(lesson,sd,t,where){
  if(!lesson||!sd||!t||t.status==='mastered'||t.status==='on_hold')return '';
  var isSup=['supervisor','director'].includes(currentUser&&currentUser.role);
  var a='\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\'';
  if(t.status==='flagged'){
    var sub=(where==='edit'&&isSup)?'Press Mastered beside Edit when you agree, or Keep active.':'Waiting for a supervisor to check and master it.';
    var keep=(where==='edit'&&isSup)?'<button class="btn btn-xs btn-outline no-print unlock-exempt crit-btn" onclick="rejectMastery('+a+')">Keep active</button>':'';
    return '<div class="crit-b crit-m">'+ic('flag',16)+'<div class="crit-t"><strong>Ready to master</strong><span>'+sub+'</span></div>'+keep+'</div>';
  }
  var e=_mcStepReady(lesson,t);if(!e)return '';
  var btn=_mcCan()?'<button class="btn btn-xs no-print unlock-exempt crit-btn crit-go" onclick="showMeetCriteria('+a+')">'+ic('target',15)+' Meet criteria</button>':'';
  var sub2='Ready for Step '+(e.cur+2)+': '+esc(e.steps[e.cur+1]||'')+(btn?'':' — a senior therapist or supervisor moves it on.');
  return '<div class="crit-b crit-s">'+ic('flag',16)+'<div class="crit-t"><strong>Step '+(e.cur+1)+' criteria met</strong><span>'+sub2+'</span></div>'+btn+'</div>';
}
function _ftCriteriaProgress(lesson,target){
  if(!target||target.dataType!=='checklist'||target.status==='mastered')return '';
  const e=_ftStepEval(lesson,target);
  // v-EU: ready to master / step met are shown by the criteria banner (_critBanner) at the top of the target
  if(target.status==='flagged')return '';
  if(e.met&&!e.isLast)return '';
  const remain=Math.max(e.rule.sessions-e.streak,0);
  const stepLbl=(e.steps.length>1)?(' · Step '+(e.cur+1)):'';
  return '<div style="margin-top:8px;font-size:.75rem;color:var(--muted)">Toward criteria: <strong style="color:#3a5a2c">'+e.streak+'</strong> / '+e.rule.sessions+' independent in a row'+(remain>0?' — '+remain+' more':'')+' · needs '+e.rule.therapists+' therapist'+(e.rule.therapists>1?'s':'')+stepLbl+'</div>';
}

function checkDTStepAdvance(lesson,date,ftResult,pct){
  const stepIdx=lesson.dtStepIndex||0;
  const rule=lesson.masteryRule||{pct:80,sessions:2,therapists:2};
  if(!lesson.dtStepRecords)lesson.dtStepRecords={};
  if(!lesson.dtStepRecords[stepIdx])lesson.dtStepRecords[stepIdx]=[];
  if(ftResult==='+'&&pct!=null&&pct>=rule.pct){
    lesson.dtStepRecords[stepIdx].push({txId:currentUser.id,date,pct});
    const relevant=lesson.dtStepRecords[stepIdx];
    // check 2 consecutive sessions x 2 Tx
    if(relevant.length>=2){
      const last2=relevant.slice(-2);
      const uniqueTx=new Set(last2.map(x=>x.txId)).size;
      if(last2.every(x=>x.pct>=rule.pct)&&uniqueTx>=2){
        const dtSteps=lesson.dtType==='successive'?DT_SUCCESSIVE:DT_SIMULTANEOUS;
        if(stepIdx<dtSteps.length-1){
          lesson.dtStepIndex=stepIdx+1;
          toast('🎉 DT step advanced to: '+dtSteps[stepIdx+1],4000);
        } else {
          _logPhase(lesson,lesson.phase,'maintenance');lesson.phase='maintenance';
          lesson.maintenanceSchedule='once a week';
          toast('🎉 All DT steps complete! Moved to Maintenance.',4000);
        }
      }
    }
  }
  saveData();
}

