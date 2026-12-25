// ── Task Analysis steps: ONE logic for forward, backward and total task (Songg, 25 Dec 2026) ─────────────────
// Forward / backward / total task is only a LABEL. The FOCUS STEP (one, more than one, or all) is set by hand; the binder never moves it.
//   counted  = a result on a focus step or on a met step. Other steps are prompted by plan: recorded, never counted.
//   met      = N counted results in a row were all correct, from at least M therapists (N, M = Sessions, Therapists of the lesson's mastery rule).
//              Once met it stays met, until a supervisor puts the focus on it again.
//   may be lost = a met step whose last 3 counted results in a row are not correct (incorrect, no response or prompted).
//   Ready to master = every step met, none lost, AND the whole task done: the last N sessions had every step correct, from at least M therapists.
//              (Steps may be met on different days; the whole task must be correct together.) The percent of a Task Analysis target never masters it.
// Results are read from the saved sessions (lessonData[].targets[].steps), so a corrected session counts as corrected.
// On the target: taFocus = [step places] or 'all'; stepState = {place:{met:'date', metS:session id, since:{date,ts}, kept:{date,ts}}}.
//   met is written at End & Save and before a Clean up, so removing old sessions cannot take it back. metS = the session it was met in: when that
//   session is corrected to not correct, the stored met no longer counts.
//   since = the count starts after this moment (focused again); kept = "Keep as met", only later results can make it lost.
// Older targets have neither: their step then comes from the old records (stepMasteryRecords, taStepOverride), which are only read, never written.
// Saved sessions: a step with isTeaching (focus) or mastered (met) counts; before this version (no te.focus) also every step of a total task. Tests: ~/Claude/.claude/ta_steps_test.js
var _TA_LOST=3;
function _taN(t){return ((t&&t.taSteps)||[]).length;}
function _taAll(t){var a=[];for(var i=0;i<_taN(t);i++)a.push(i);return a;}
function _taSt(t,i){return ((t&&t.stepState)||{})[i]||{};}
// the rule before this version (2 correct from 2 different therapists): only to keep steps that were already met
function _taOldMet(t,i){
  var a=((t.stepMasteryRecords||{})[i])||[],n=a.length;
  return n>=2&&a[n-1].result==='+'&&a[n-2].result==='+'&&a[n-1].txId!==a[n-2].txId;
}
function _taBack(t){return t.chainingMode==='backward';}
function _taFocus(t){
  var n=_taN(t),ok=function(i){return i>=0&&i<n;};if(!n)return [];
  if(t.taFocus==='all')return _taAll(t);
  if(Array.isArray(t.taFocus)){var f=t.taFocus.filter(ok).sort(function(a,b){return a-b;});if(f.length)return f;}
  if((t.chainingMode||'total')==='total')return _taAll(t);
  if(t.taStepOverride!=null&&ok(t.taStepOverride))return [t.taStepOverride];
  var L=_taAll(t);if(_taBack(t))L.reverse();
  for(var k=0;k<n;k++)if(!_taOldMet(t,L[k]))return [L[k]];
  return [L[n-1]];
}
function _taIsAll(t){return _taN(t)>1&&_taFocus(t).length===_taN(t);}
// one step of a saved session: found by its text, because the list of steps may have been edited since
function _taOf(te,i,steps){
  var L=(te&&te.steps)||[],x=L[i];if(x&&x.step===steps[i])return x;
  var y=L.find(function(z){return z&&z.step===steps[i];});if(y)return y;
  return x&&steps.indexOf(x.step)<0?x:null; // same place, new wording
}
// the saved entries of a target, oldest first (read once for all its steps)
function _taRecs(lesson,t){
  var out=[];
  (DB.sessions||[]).filter(function(s){return s.clientId===lesson.clientId;}).sort(_sessCmp).forEach(function(s){
    (s.lessonData||[]).forEach(function(ld){if(ld.lessonId===lesson.id)(ld.targets||[]).forEach(function(te){
      if(te.targetId===t.id&&!te.na&&te.steps)out.push({te:te,sid:s.id,txId:s.txId,date:s.date,at:_sessSavedAt(s)});});});
  });
  return out;
}
// counted results of step i, oldest first
function _taHist(R,t,i){
  var out=[],si=_taSt(t,i).since;
  R.forEach(function(r){
    if(si&&!_plAfter(r.date,r.at,si))return;
    var x=_taOf(r.te,i,t.taSteps);if(!x||['+','-','P'].indexOf(x.result)<0)return;
    if(x.isTeaching||x.mastered||(r.te.chainingMode==='total'&&r.te.focus===undefined))out.push({ok:x.result==='+',sid:r.sid,txId:r.txId,date:r.date,at:r.at});
  });
  return out;
}
function _taRule(lesson){var r=(lesson&&lesson.masteryRule)||{};return {n:Math.max(1,parseInt(r.sessions)||3),m:Math.max(1,parseInt(r.therapists)||2)};}
// {met,by,fixed,lost,streak,needTx} of one step. by = the session in which it met criteria, fixed = that session was corrected later
function _taStep(lesson,t,i,R){
  var st=_taSt(t,i),h=_taHist(R,t,i),r=_taRule(lesson),k=0,by=null,j;
  for(j=h.length-1;j>=0&&h[j].ok;j--)k++;
  for(j=r.n;j<=h.length&&!by;j++){
    var w0=h.slice(j-r.n,j),tx={};w0.forEach(function(x){tx[x.txId]=1;});
    if(w0.every(function(x){return x.ok;})&&Object.keys(tx).length>=r.m)by=h[j-1];
  }
  var fixed=st.metS&&h.some(function(x){return x.sid===st.metS&&!x.ok;}); // that session was corrected
  var met=!!by||(!!st.met&&!fixed)||(!st.since&&_taOldMet(t,i));
  var w=st.kept?h.filter(function(x){return _plAfter(x.date,x.at,st.kept);}):h;w=w.slice(-_TA_LOST);
  return {met:met,by:by,fixed:!!fixed,lost:met&&w.length>=_TA_LOST&&w.every(function(x){return !x.ok;}),streak:k,needTx:!met&&k>=r.n};
}
// the whole task: sessions in a row with EVERY step correct. A session with an empty step and nothing wrong changes nothing (same as a blank on a step).
function _taWhole(lesson,t,R){
  var r=_taRule(lesson),k=0,tx={},L=[];
  R.forEach(function(x){
    var v=_taAll(t).map(function(i){var y=_taOf(x.te,i,t.taSteps);return y?y.result:'';});
    if(v.some(function(z){return z==='-'||z==='P';}))L.push({ok:false});
    else if(v.length&&v.every(function(z){return z==='+';}))L.push({ok:true,txId:x.txId});
  });
  for(var j=L.length-1;j>=0&&L[j].ok;j--)k++;
  if(k)L.slice(-Math.min(k,r.n)).forEach(function(x){tx[x.txId]=1;});
  var ok=k>=r.n&&Object.keys(tx).length>=r.m;
  return {ok:ok,streak:k,needTx:!ok&&k>=r.n};
}
// everything about a target at once: {focus,all,S:[per step],lost,open,met,whole,ready}
function _taState(lesson,t){
  var R=_taRecs(lesson,t),S=_taAll(t).map(function(i){return _taStep(lesson,t,i,R);}),w=_taWhole(lesson,t,R),f=_taFocus(t),pick=function(fn){return _taAll(t).filter(function(i){return fn(S[i]);});};
  var lost=pick(function(x){return x.lost;}),open=pick(function(x){return !x.met;});
  return {focus:f,all:_taIsAll(t),S:S,lost:lost,open:open,met:S.length-open.length,whole:w,ready:S.length>0&&!open.length&&!lost.length&&w.ok,
    done:f.filter(function(i){return S[i].met&&!S[i].lost;})};
}
// what to do when a focus step met criteria: go on with the other focus steps that are not met yet, or else take the next step in the
// direction of the label. null = nothing to move (all steps in focus, nothing met, or no step left).
function _taNext(t,Z){
  if(Z.all||!Z.done.length||!Z.open.length)return null;
  var rest=Z.focus.filter(function(i){return Z.done.indexOf(i)<0;});if(rest.length)return rest;
  var d=_taBack(t)?-1:1,m=d>0?Math.max.apply(null,Z.done):Math.min.apply(null,Z.done);
  var ahead=Z.open.filter(function(i){return (i-m)*d>0;}),L=ahead.length?ahead:Z.open;
  return [d>0?L[0]:L[L.length-1]];
}
// write "met" on the target for the steps that are met now. Returns how many were written.
function _taKeep(lesson,t,date){
  var n=0,Z=_taState(lesson,t);
  _taAll(t).forEach(function(i){
    var x=Z.S[i],st=_taSt(t,i);if(!x.met||(st.met&&!x.fixed))return;
    if(!t.stepState)t.stepState={};t.stepState[i]=Object.assign({},st,x.by?{met:x.by.date,metS:x.by.sid}:{met:date});n++;
  });
  return n;
}
// after a session is saved (js/82): keep "met", and look at Ready to master. A step that may be lost takes Ready to master back.
function _taAfterSave(lesson,t,date){
  if(!_taN(t))return;
  _taKeep(lesson,t,date);var Z=_taState(lesson,t);
  if(t.status==='flagged'&&Z.lost.length)t.status='in_progress';
  if(!Z.ready||t.status==='mastered'||t.status==='flagged'||t.status==='on_hold'||_keepActiveHold(t))return;
  t.status='flagged';_critNext(lesson,t,date);
}
// before a Clean up (js/15) removes sessions: are there met steps that only those sessions can show?
function _taUnkept(lesson){var n=0;(lesson.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){if(t.dataType==='ta'&&_taN(t)&&_taKeep(lesson,JSON.parse(JSON.stringify(t)),''))n++;});});return n;}
// the target is taught again from the start (Reintroduce from Maintenance)
function _taRestart(t){
  if(t.dataType!=='ta')return;
  var n={date:_workDate(),ts:Date.now()};t.stepState={};_taAll(t).forEach(function(i){t.stepState[i]={since:n};});
  delete t.taFocus;t.taStepOverride=null;
}
// the list of steps was edited: focus and counts follow their step (same text; or same place when only the wording changed)
function _taRemap(t,old,now){
  var to=function(i){if(now[i]===old[i])return i;var j=now.indexOf(old[i]);if(j>=0)return j;return i<now.length&&old.indexOf(now[i])<0&&old.length===now.length?i:-1;};
  var mv=function(o){var r={};Object.keys(o||{}).forEach(function(k){var j=to(+k);if(j>=0&&r[j]===undefined)r[j]=o[k];});return r;};
  if(Array.isArray(t.taFocus)){t.taFocus=t.taFocus.map(to).filter(function(i,k,a){return i>=0&&a.indexOf(i)===k;});if(!t.taFocus.length)delete t.taFocus;}
  if(t.taStepOverride!=null){var v=to(t.taStepOverride);t.taStepOverride=v<0?null:v;}
  if(t.stepState)t.stepState=mv(t.stepState);
  if(t.stepMasteryRecords)t.stepMasteryRecords=mv(t.stepMasteryRecords);
}

// ── words ──
function _taNums(a){return (a.length>1?'steps ':'step ')+_plJoin(a.map(function(i){return i+1;}));}
function _taCap(s){return s.charAt(0).toUpperCase()+s.slice(1);}
function _taLabel(t){var m=t.chainingMode||'total';return m==='forward'?'Forward chaining':m==='backward'?'Backward chaining':'Total task';}
function _taFocusTxt(t){return _taIsAll(t)?'Focus: all steps':'Focus: '+_taNums(_taFocus(t));}
function _taToward(lesson,x){var r=_taRule(lesson);return x.needTx?x.streak+' in a row · needs another therapist':x.streak+' of '+r.n+' in a row';}

// ── the banners (called by _critBanner, js/82). lost = yellow, criteria met = blue ──
function _taBanner(lesson,t,a){
  var Z=_taState(lesson,t),h='',can=_plCan();
  if(Z.lost.length)h+='<div class="crit-b crit-m">'+ic('alert-triangle',16)+'<div class="crit-t"><strong>'+_taCap(_taNums(Z.lost))+' may be lost</strong><span>Not correct in '+_TA_LOST+' sessions in a row.'+(can?'':' Waiting for a supervisor.')+'</span></div>'
    +(can?'<button class="btn btn-xs no-print unlock-exempt crit-btn crit-go" onclick="showFocusStep('+a+')">'+ic('target',15)+' Focus on it again</button><button class="btn btn-xs btn-outline no-print unlock-exempt crit-btn" onclick="keepStepMet('+a+',this)">Keep as met</button>':'')+'</div>';
  var nx=t.status==='flagged'?null:_taNext(t,Z);
  if(nx)h+='<div class="crit-b crit-s">'+ic('flag',16)+'<div class="crit-t"><strong>'+_taCap(_taNums(Z.done))+' criteria met</strong><span>'
    +(Z.focus.length>Z.done.length?'Go on with '+_taNums(nx):'Ready for '+_taNums(nx)+': '+esc(t.taSteps[nx[0]]))+(_mcCan()?'':' — a senior therapist or supervisor moves it on.')+'</span></div>'
    +(_mcCan()?'<button class="btn btn-xs no-print unlock-exempt crit-btn crit-go" onclick="showFocusStep('+a+')">'+ic('target',15)+' '+(can?'Choose focus step':'Move focus')+'</button>':'')+'</div>';
  if(t.status!=='flagged'&&Z.S.length&&!Z.open.length&&!Z.lost.length&&!Z.whole.ok)h+='<div class="crit-b crit-s">'+ic('flag',16)+'<div class="crit-t"><strong>All steps met</strong><span>Now the whole task: every step correct, '+_taToward(lesson,Z.whole)+'.</span></div></div>';
  return h;
}

// ── the Focus step box ──
var _TAF=null;
function _tafPicked(){return [].slice.call(document.querySelectorAll('#taf .taf-c')).filter(function(c){return c.checked;}).map(function(c){return +c.value;});}
// ticked steps that start again from 0: a met step that comes back into focus, or one that may be lost
function _tafAgain(p,Z){return p.filter(function(i){return Z.S[i].met&&(Z.lost.indexOf(i)>=0||Z.focus.indexOf(i)<0);});}
function _tafText(t,p,ag){if(!p.length)return '';return p.length===_taN(t)&&!ag.length?'All steps':p.map(function(i){return 'Step '+(i+1)+': '+t.taSteps[i]+(ag.indexOf(i)>=0?' (count starts again)':'');}).join('\n');}
function _tafDraw(e){
  if(!_TAF)return;var all=document.getElementById('taf-all'),C=[].slice.call(document.querySelectorAll('#taf .taf-c'));
  if(e&&e.target===all)C.forEach(function(c){c.checked=all.checked;});
  var p=_tafPicked(),ag=_taIsAll(_TAF.t)||p.length===C.length?_tafAgain(p,_TAF.Z).filter(function(i){return _TAF.Z.lost.indexOf(i)>=0;}):_tafAgain(p,_TAF.Z);
  all.checked=p.length===C.length;_TAF.p=p;_TAF.ag=ag;
  var stay=_TAF.Z.focus.filter(function(i){return p.indexOf(i)>=0&&ag.indexOf(i)<0&&!_TAF.Z.S[i].met;});
  document.getElementById('taf-w').textContent=!p.length?'Tick at least one step.':(ag.length?_taCap(_taNums(ag))+(ag.length>1?' are':' is')+' taught again and the count starts from 0. ':'')+(stay.length&&stay.length<p.length?_taCap(_taNums(stay))+(stay.length>1?' continue. ':' continues. '):'')+(p.length<C.length?'Prompt the other steps. Met steps are still tried without help.':'Every step is taught.');
  document.getElementById('taf-go').disabled=!p.length;
}
function showFocusStep(lId,sId,tId){if(!requireActiveSession())return;
  if(!_mcCan()){toast('Only a senior therapist or a supervisor can move the focus step.','error',4000);return;}
  var l=DB.lessons.find(function(x){return x.id===lId;}),sd=l&&(l.sds||[]).find(function(x){return x.id===sId;}),t=sd&&(sd.targets||[]).find(function(x){return x.id===tId;});
  if(!t||!_taN(t))return;
  var Z=_taState(l,t),nx=_taNext(t,Z),head='<h3 style="margin-bottom:4px">'+ic('target',18)+' Focus step</h3><p style="font-size:.83rem;color:var(--muted);margin-bottom:10px">Target: <strong>'+esc(t.name)+'</strong> · '+_taLabel(t)+'</p>';
  if(!_plCan()){ // a senior: only the next step, only when the focus step met criteria
    if(!nx){toast('This step has not met criteria yet.','error',5000);return;}
    modal(head+'<div style="background:#e2f0f7;color:#234b63;border-radius:10px;padding:10px 12px;font-size:.88rem">Move the focus to <strong>'+nx.map(function(i){return 'Step '+(i+1)+': '+esc(t.taSteps[i]);}).join(', ')+'</strong></div>'
      +'<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" onclick="moveFocusStep(this,\''+lId+'\',\''+sId+'\',\''+tId+'\',\''+nx.join()+'\')">Confirm</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
    return;
  }
  var pre=(nx||Z.focus).concat(Z.lost).filter(function(i,k,a){return a.indexOf(i)===k;});
  modal(head+'<div id="taf">'+t.taSteps.map(function(s,i){var x=Z.S[i];
      return '<label class="taf-r"><input type="checkbox" class="taf-c" value="'+i+'"'+(pre.indexOf(i)>=0?' checked':'')+'><span>'+(i+1)+'. '+esc(s)+'</span>'+(x.lost?'<b class="ta-m ta-w">may be lost</b>':x.met?'<b class="ta-m ta-g">'+ic('check',13)+' met</b>':'')+'</label>';}).join('')
    +'<label class="taf-r taf-all"><input type="checkbox" id="taf-all"><span>All steps (total task)</span></label></div>'
    +'<p class="taf-w" id="taf-w"></p>'+_plBox()
    +'<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" id="taf-go" onclick="saveFocusStep(this)">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
  _TAF={t:t,Z:Z,p:[],ag:[]};
  document.getElementById('taf').addEventListener('change',_tafDraw);_tafDraw();
  _plOpen({lv:'target',lid:lId,sid:sId,tid:tId},{taov:function(){return _tafText(t,_TAF.p,_TAF.ag);}});
  _PL.o.taov=_tafText(t,Z.focus,[]);_plDraw(); // compared with the saved focus, not with the ticks set above
}
function _tafPut(t,p,ag,e){
  t.taFocus=p.length===_taN(t)?'all':p.slice();
  if(ag.length&&!t.stepState)t.stepState={};
  ag.forEach(function(i){t.stepState[i]={since:{date:e.date,ts:e.ts}};});
  if(ag.length&&t.status==='flagged')t.status='in_progress'; // a step is taught again: not ready any more
}
function saveFocusStep(btn){if(!requireActiveSession()||!_PL||!_TAF||!_TAF.p.length)return;
  var p=_TAF.p.slice(),ag=_TAF.ag.slice(),was=_TAF.t.taSteps.join('\n');
  return _plSave(btn,function(srv,sd,t,has,e){
    if((t.taSteps||[]).join('\n')!==was)return false; // the list of steps was changed on another device: the ticks no longer fit
    _tafPut(t,p,ag,e);
  });
}
// one record in the Changes list for the two buttons that have no form
function _taLog(srv,sId,t,o,n,e){_plPut(srv,{lv:'target',sid:sId,tid:t.id},'edits',Object.assign({},e,{ch:[{k:'taov',o:o,n:n}]}));}
function _taBase(){return {id:uid(),kind:_workKind(),date:_workDate(),ts:Date.now(),by:currentUser.id,byName:currentUser.name,lv:'target'};}
async function _taEdit(btn,lId,sId,tId,fn,ok){
  if(btn){if(btn.disabled)return;btn.disabled=true;}
  _plKeepTaps();
  var e=_taBase(),res=await _arcLessonEdit(lId,function(srv){
    var sd=(srv.sds||[]).find(function(x){return x.id===sId;}),t=sd&&(sd.targets||[]).find(function(x){return x.id===tId;});
    return t?fn(srv,t,e):false;});
  if(btn)btn.disabled=false;
  if(res==='ok'){closeModal();render();toast(ok);return true;}
  if(res==='gone'){closeModal();render();toast('This target was changed on another device. Nothing was changed here. Please look again.','error',6000);return false;}
  toast('⚠ Could not save. Nothing was changed. Check the connection and try again.','error',6000);return false;
}
function moveFocusStep(btn,lId,sId,tId,to){if(!requireActiveSession()||!_mcCan())return;
  var p=String(to).split(',').map(Number);
  return _taEdit(btn,lId,sId,tId,function(srv,t,e){
    var nx=_taNext(t,_taState(srv,t));if(!nx||nx.join()!==p.join())return false; // still met, and still the next step, on the saved copy
    var o=_tafText(t,_taFocus(t),[]);_tafPut(t,p,[],e);_taLog(srv,sId,t,o,_tafText(t,p,[]),e);
  },'✅ Focus moved to '+_taNums(p));
}
function keepStepMet(lId,sId,tId,btn){if(!requireActiveSession()||!_plCan())return;
  return _taEdit(btn,lId,sId,tId,function(srv,t,e){
    var L=_taState(srv,t).lost;if(!L.length)return false;
    if(!t.stepState)t.stepState={};
    L.forEach(function(i){var x=Object.assign({},t.stepState[i]);if(!x.met)x.met=e.date;x.kept={date:e.date,ts:e.ts};t.stepState[i]=x;});
    _taLog(srv,sId,t,_taCap(_taNums(L))+' may be lost','Kept as met',e);
  },'Kept as met ✓');
}
