// ── v-CZ: breaks (sick / absent / holiday / other) ──────────────────────────────────────────
// One entry per client, stored in sup_notif._breaks as {'bk-<date back>':{id,date,label,days,prev,by,byId,ts}}.
// `date` = the first session back. A break draws a dashed, labelled line on every graph between the last session before
// and the session back, and the data line stops there (like the paper graph). A break needs a point before AND a point
// on/after its date to be drawn. Merged one by one (_ssMergeMap), so two people adding at once keep both.
function _brkClient(cid){return (DB.clients||[]).find(function(x){return x.id===(cid||selectedClientId);});}
function _brkList(cid){var c=_brkClient(cid);var m=(c&&c.breaks)||{};return Object.keys(m).map(function(k){return m[k];}).filter(function(b){return b&&b.date;}).sort(function(a,b){return a.date.localeCompare(b.date);});}
function _brkTxt(b){var d=+b.days;return (b.label||'Break')+(d>0?' · '+d+' day'+(d===1?'':'s'):'');}
function _brkApply(points){
  var L=_brkList();if(!L.length||!points||!points.length)return points;
  if(!points.some(function(p){return p&&!p.brk&&typeof p.date==='string';}))return points;
  var out=points.slice();
  L.forEach(function(b){
    var idx=-1;for(var i=0;i<out.length;i++){var p=out[i];if(p&&!p.brk&&typeof p.date==='string'&&p.date>=b.date){idx=i;break;}}
    if(idx<1)return;
    var hasBefore=false;for(var j=0;j<idx;j++){if(out[j]&&!out[j].brk){hasBefore=true;break;}}
    if(!hasBefore)return;
    if(out[idx-1]&&out[idx-1].brk&&!out[idx-1].ph){out[idx-1]=Object.assign({},out[idx-1],{label:_brkTxt(b)});return;}
    out.splice(idx,0,{brk:true,label:_brkTxt(b)});
  });
  return out;
}
function _brkChartLines(dates){var out=[];_brkList().forEach(function(b){var idx=-1;for(var i=0;i<dates.length;i++){if(dates[i]>=b.date){idx=i;break;}}if(idx>=1)out.push({idx:idx,label:_brkTxt(b)});});return out.filter(function(v,i,a){return a.findIndex(function(x){return x.idx===v.idx;})===i;});}
function _makeClientBreakPlugin(pid,lines){
  return {id:pid,afterDraw:function(chart){
    if(!lines||!lines.length)return;var c2=chart.ctx,xA=chart.scales.x,yA=chart.scales.y;
    lines.forEach(function(bk){if(bk.idx>=xA.ticks.length)return;
      var x=(xA.getPixelForTick(bk.idx-1)+xA.getPixelForTick(bk.idx))/2;
      c2.save();c2.strokeStyle='#64748b';c2.lineWidth=1.5;c2.setLineDash([4,3]);c2.beginPath();c2.moveTo(x,yA.top);c2.lineTo(x,yA.bottom);c2.stroke();c2.setLineDash([]);
      c2.font='bold 9px sans-serif';c2.fillStyle='#475569';c2.textAlign='center';c2.fillText(bk.label,x,yA.top-4);c2.restore();});
  }};
}
function _brkSegment(lines){var skip={};(lines||[]).forEach(function(l){skip[l.idx]=1;});return {borderColor:function(c){return skip[c.p1DataIndex]?'rgba(0,0,0,0)':undefined;},backgroundColor:function(c){return skip[c.p1DataIndex]?'rgba(0,0,0,0)':undefined;}};}
function _brkDays(a,b){return Math.round((new Date(b+'T00:00')-new Date(a+'T00:00'))/864e5);}
function _brkPrev(date){var best='';(DB.sessions||[]).forEach(function(x){if(x.clientId===selectedClientId&&x.sessType!=='maintenance'&&x.date&&x.date<date&&x.date>best)best=x.date;});return best;}
function _brkCanAdd(){var r=currentUser&&currentUser.role;return !!(r&&['junior','senior','qcd','supervisor','director'].includes(r)&&selectedClientId&&!isViewOnly()&&!_coverSupLimited());}
function _brkCanDel(){var r=currentUser&&currentUser.role;return !!(r&&['supervisor','director'].includes(r)&&selectedClientId&&!isViewOnly()&&!_coverSupLimited());}
var _brkSel='Sick';
async function _brkAdd(date,label){
  var c=_brkClient();if(!c)return false;
  if(!_brkCanAdd()){toast('You can mark a break on cases you work on.','error');return false;}
  label=String(label||'').trim().slice(0,40);if(!label){toast('Choose what the break was.','error');return false;}
  if(!date||date>_todayLocal()){toast('Pick the date of the first session back (not in the future).','error');return false;}
  var prev=_brkPrev(date),id='bk-'+date;
  var old=(c.breaks&&c.breaks[id])?JSON.parse(JSON.stringify(c.breaks[id])):null;
  c.breaks=Object.assign({},c.breaks||{});
  c.breaks[id]={id:id,date:date,label:label,days:prev?_brkDays(prev,date):0,prev:prev||'',by:currentUser.name,byId:currentUser.id,ts:new Date().toISOString()};
  var ok=false;try{ok=await sbSaveClient(c);}catch(e){}
  if(!ok){var m=Object.assign({},c.breaks);if(old)m[id]=old;else delete m[id];c.breaks=m;toast('Couldn’t save the break. Nothing has been changed. Check the connection and try again.','error',6000);return false;}
  toast('Break added ✓');return true;
}
async function _brkDel(id){
  if(!_brkCanDel())return;var c=_brkClient();var old=c&&c.breaks&&c.breaks[id];if(!old){closeModal();return;}
  var m=Object.assign({},c.breaks);delete m[id];c.breaks=m;
  var ok=false;try{ok=await sbSaveClient(c);}catch(e){}
  if(!ok){c.breaks=Object.assign({},c.breaks,{[id]:old});toast('Couldn’t delete the break. Nothing has been changed. Check the connection and try again.','error',6000);return;}
  closeModal();toast('Break deleted');render();
}
function _brkChipsHtml(){return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">'+['Sick','Absent','Holiday','Other'].map(function(l){return '<button type="button" class="btn btn-sm brk-chip '+(l===_brkSel?'btn-primary':'btn-outline')+'" data-l="'+l+'" onclick="_brkPick(this)" style="border-radius:999px">'+l+'</button>';}).join('')+'</div><div id="brk-oth" style="display:'+(_brkSel==='Other'?'block':'none')+';margin-bottom:8px"><input id="brk-oth-in" type="text" maxlength="40" placeholder="What was it? (short)"></div>';}
function _brkPick(btn){_brkSel=btn.dataset.l;document.querySelectorAll('.brk-chip').forEach(function(b){b.className='btn btn-sm brk-chip '+(b===btn?'btn-primary':'btn-outline');});var o=document.getElementById('brk-oth');if(o)o.style.display=_brkSel==='Other'?'block':'none';}
function _brkLabelNow(){if(_brkSel==='Other'){var i=document.getElementById('brk-oth-in');return i?i.value.trim():'';}return _brkSel;}
// pop-up on the first session back after 7+ days (asked once; once a break exists for that stretch nobody is asked again)
function _brkAfterStart(d){
  try{_ssArchAfterStart(d);}catch(e){} // v-DU: warning when a School session starts inside an archived term
  try{
    if(!_brkCanAdd()||!d)return;
    var prev=_brkPrev(d);if(!prev)return;var gap=_brkDays(prev,d);if(gap<7)return;
    if(_brkList().some(function(b){return b.date>prev&&b.date<=d;}))return;
    try{if(localStorage.getItem('care_bkno:'+selectedClientId+':'+prev+':'+d))return;}catch(e){}
    _brkSel='Sick';
    modal('<h3 style="margin-bottom:4px">It has been '+gap+' days since the last session</h3><p style="font-size:.85rem;color:var(--muted);margin-bottom:2px">Last session '+_drFmtD(prev)+'. This session '+_drFmtD(d)+'. Mark a break so every graph shows a line here?</p>'+_brkChipsHtml()+'<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="_brkPromptAdd(\''+d+'\')">Add the line</button><button class="btn btn-outline" onclick="_brkPromptNo(\''+d+'\',\''+prev+'\')">No break, carry on</button></div><p style="font-size:.76rem;color:var(--muted);margin-top:10px">Anyone on the case can add it. Once it is added, nobody else is asked.</p>');
  }catch(e){}
}
async function _brkPromptAdd(d){var l=_brkLabelNow();if(!l){toast('Choose what the break was.','error');return;}if(await _brkAdd(d,l)){closeModal();render();}}
function _brkPromptNo(d,prev){try{localStorage.setItem('care_bkno:'+selectedClientId+':'+prev+':'+d,'1');}catch(e){}closeModal();}
function _brkOpen(){
  var c=_brkClient();if(!c)return;_brkSel='Sick';
  var L=_brkList().slice().reverse();
  var rows=L.length?L.map(function(b){return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--border);font-size:.86rem"><span style="flex:1"><b>'+esc(_brkTxt(b))+'</b> <span style="color:var(--muted)">back '+_drFmtD(b.date)+(b.by?' · added by '+esc(String(b.by).split(' ')[0]):'')+'</span></span>'+(_brkCanDel()?'<button type="button" class="btn btn-outline btn-xs" style="color:#a3392b;border-color:#e6b3aa" data-id="'+esc(b.id)+'" onclick="_brkDelAsk(this.dataset.id)">Delete</button>':'')+'</div>';}).join(''):'<p style="font-size:.84rem;color:var(--muted)">No breaks marked yet.</p>';
  var add=_brkCanAdd()?('<div style="border-top:1px solid var(--border);padding-top:10px;margin-top:6px"><div style="font-weight:600;font-size:.86rem">Mark a break</div><label style="margin:8px 0 0">Date of the first session back<input id="brk-date" type="date" value="'+_todayLocal()+'" max="'+_todayLocal()+'"></label>'+_brkChipsHtml()+'<button type="button" class="btn btn-primary" onclick="_brkMenuAdd()">Add the line</button></div>'):'';
  modal('<h3 style="margin-bottom:6px">Breaks</h3><p style="font-size:.82rem;color:var(--muted);margin-bottom:8px">A break draws a dashed line on every graph, between the last session and the session back.</p>'+rows+add+'<div style="text-align:right;margin-top:12px"><button class="btn btn-outline" onclick="closeModal()">Close</button></div>',{tall:true});
}
async function _brkMenuAdd(){var d=(document.getElementById('brk-date')||{}).value;var l=_brkLabelNow();if(!l){toast('Choose what the break was.','error');return;}if(await _brkAdd(d,l)){closeModal();render();}}
function _brkDelAsk(id){
  var c=_brkClient();var b=c&&c.breaks&&c.breaks[id];if(!b)return;
  modal('<h3 style="margin-bottom:6px">Delete this break?</h3><p style="font-size:.9rem;margin-bottom:4px"><b>'+esc(_brkTxt(b))+'</b> · back '+_drFmtD(b.date)+'</p><p style="font-size:.82rem;color:var(--muted);margin-bottom:12px">The line disappears from every graph. This can’t be undone.</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" onclick="_brkOpen()">Cancel</button><button class="btn btn-danger" data-id="'+esc(id)+'" onclick="_brkDel(this.dataset.id)">Delete</button></div>');
}
