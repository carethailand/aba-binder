// ── Phase lines: one Edit, one Save (lessons, SDs, targets) ──────────────────────────────────
// Every edit of a lesson, SD or target is RECORDED (who, when, old and new text) in `edits`. The tick box in the edit form only decides
// whether a phase line is drawn: a line = one entry in `modHistory` with the SAME id. An unticked edit must NEVER go into modHistory
// (every reader, and every device on an older version, draws each modHistory entry as a line).
// Where they live: target edit = on the target; SD edit = on the SD; lesson edit = the same entry (same id) on EVERY SD of the lesson,
// so no new database column is needed and older versions draw it too.
// Place of a line = right after the edit: `date` + `ts` (time of the edit). A point is after the line when its date is later, or it is the
// same date and its session was SAVED after ts (_sessSavedAt). Lines without ts (made before this version) keep the old place: before the
// first point on or after their date. With no later point the line stands after the last point.
// A line with ts also restarts the criteria count (_plReset, read by js/82): only sessions after it count.
var _PL_F={ // key: [name, short label for the graph, plain words for parents / school, may draw a line]
  lname:['Lesson name','Name','name',0],purpose:['Purpose / Goal','Purpose','goal',1],rule:['Mastery','Mastery','level needed to move on',1],
  sd:['SD text','SD','instruction',1],r:['Response','R','expected response',1],style:['Teaching style','Style','teaching style',1],steps:['Teaching steps','Steps','teaching steps',1],
  name:['Name','Name','name',0],trials:['Trial count','Trials','number of tries',1],status:['Status','Status','status',0],scale:['Rating labels / mastery','Rating','rating scale',1],
  goal:['Tally goal','Goal','goal',1],note:['Target notes','Notes','teaching notes',1],tasteps:['TA steps','TA steps','steps of the task',1],taov:['Focus step','Focus step','step being taught',1],chain:['Chaining label','Chaining','way of teaching the steps',1],stim:['Stimulus list','Stimuli','teaching items',1],
  // behaviour plans (BIP)
  bname:['Behavior name','Name','name',0],bdef:['Definition','Definition','what is counted as this behavior',1],bfn:['Functions','Functions','reason for the behavior',1],bmeas:['Measurement','Measurement','way of measuring',1],
  bgoal:['Goal','Goal','goal',1],bgval:['Goal value','Goal','goal',1],bgdl:['Goal deadline','Deadline','goal date',0],bbase:['Baseline','Baseline','starting level',0],bctx:['Appears in','Setting','setting',0],
  competing:['Environment Setup','Environment','set-up of the room and materials',1],antecedent:['Antecedent Modification','Antecedent','ways to prevent the behavior',1],replacement:['Replacement Behavior','Replacement','skill taught instead',1],
  consequence:['Consequence Manipulation','Consequence','way of responding to the behavior',1],safety:['Safety Plan','Safety','safety plan',1]};
var _PL=null;
function _plVal(id){var e=document.getElementById(id);return e?String(e.value==null?'':e.value).trim():'';}
function _plLines(id){return _plVal(id).split('\n').map(function(s){return s.trim();}).filter(Boolean);}
function _plSup(){return ['supervisor','director'].includes(currentUser&&currentUser.role);}
function _plCan(){return _plSup()&&!isViewOnly()&&!_coverSupLimited();}
function _plJoin(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];}
function _plWords(keys){var s=_plJoin(keys.map(function(k){return _PL_F[k][2];}).filter(function(w,i,a){return a.indexOf(w)===i;}));return s?s.charAt(0).toUpperCase()+s.slice(1)+' changed':'Teaching plan changed';}
function _plLabel(keys){return keys.map(function(k){return _PL_F[k][1];}).filter(function(w,i,a){return a.indexOf(w)===i;}).join(' + ')+' changed';}
function _plKeys(ch){return ch.map(function(x){return x.k;}).filter(function(k){return _PL_F[k]&&_PL_F[k][3];});}

// ---------- the box above Save ----------
function _plBox(){return _plCan()?'<div id="pl-box" class="pl-box" hidden><div><strong>Changed:</strong> <span id="pl-what"></span></div>'
  +'<label class="pl-tick"><input type="checkbox" id="pl-on" onchange="_plDraw()"> Draw a phase line</label>'
  +'<div id="pl-more" hidden><label style="margin-top:8px">Label on the graph<input type="text" id="pl-lab" maxlength="40" oninput="if(_PL)_PL.typed=true"></label><p class="pl-h" id="pl-where"></p><p class="pl-h">Parents and school read: <strong id="pl-par"></strong></p></div>'
  +'<p class="pl-h" id="pl-no">Fixing a typo? Leave it unticked. The edit is still kept in Changes.</p></div>':'';}
// ctx {lv:'lesson'|'sd'|'target',lid,sid,tid}; get {key:function -> text on screen now}. Call right after modal().
function _plOpen(ctx,get){
  _PL={ctx:ctx,get:get,o:{},typed:false};Object.keys(get).forEach(function(k){_PL.o[k]=get[k]();});
  var b=document.getElementById('modal-area');
  if(b&&b.firstElementChild){b.firstElementChild.addEventListener('input',_plDraw);b.firstElementChild.addEventListener('change',_plDraw);}
}
function _plCh(){return _PL?Object.keys(_PL.get).map(function(k){return {k:k,o:_PL.o[k],n:_PL.get[k]()};}).filter(function(x){return x.o!==x.n;}):[];}
function _plTargets(l,c){ // the targets a line at this level is drawn on
  if(!l)return [];
  return (l.sds||[]).filter(function(s){return c.lv==='lesson'||s.id===c.sid;}).reduce(function(a,s){return a.concat((s.targets||[]).filter(function(t){return c.lv!=='target'||t.id===c.tid;}));},[]);
}
function _plNewType(){var e=document.getElementById('et-dtype');return !!(e&&_PL&&_PL.type&&e.value!==_PL.type);}
function _plDraw(){
  var b=document.getElementById('pl-box');if(!b||!_PL)return;
  var ks=_plNewType()?[]:_plKeys(_plCh());b.hidden=!ks.length;if(!ks.length)return;
  var on=document.getElementById('pl-on').checked,lab=document.getElementById('pl-lab');
  document.getElementById('pl-what').textContent=ks.map(function(k){return _PL_F[k][0];}).join(', ');
  document.getElementById('pl-more').hidden=!on;document.getElementById('pl-no').hidden=on;
  if(!_PL.typed)lab.value=_plLabel(ks).slice(0,40);
  document.getElementById('pl-par').textContent=_plWords(ks);
  if(_PL.ctx.lv==='bip'){document.getElementById('pl-where').textContent='Goes on the graphs of this plan, before the next saved log.';return;}
  var c=_PL.ctx,T=_plTargets(DB.lessons.find(function(x){return x.id===c.lid;}),c),n=T.length,ta=n>0&&T.every(function(t){return t.dataType==='ta';}),f=T.filter(function(t){return t.status==='flagged'&&t.dataType!=='ta';}).length;
  document.getElementById('pl-where').textContent='Goes on '+(c.lv==='target'?'this target':(n===1?'the 1 target':'all '+n+' targets')+' in this '+(c.lv==='sd'?'SD':'lesson'))+', before the next saved session. '+(ta?'The step counts go on.':'The criteria count starts again from there.')+(f?' '+(f===1&&c.lv==='target'?'It':f)+(f===1?' goes':' go')+' from Ready to master back to teaching.':'');
}

// ---------- saving ----------
// One save for the whole form, on a FRESH copy of the lesson (_arcLessonEdit), so another person's change is never overwritten.
// set(srv,sd,t,changedKeys) changes the fresh copy (only what was edited); return false = refuse. The box stays open when a save fails.
async function _plSave(btn,set,opt){
  if(!_PL)return;opt=opt||{};
  var c=_PL.ctx,ch=_plCh(),ks=_plKeys(ch),box=document.getElementById('pl-on');
  if(!ch.length&&!opt.force){closeModal();return;}
  var line=!!(box&&box.checked&&ks.length&&!_plNewType()&&_plCan()),lab=line?(_plVal('pl-lab')||_plLabel(ks)):'';
  var base={id:uid(),kind:_workKind(),date:_workDate(),ts:Date.now(),by:currentUser.id,byName:currentUser.name,lv:c.lv},has={};
  ch.forEach(function(x){has[x.k]=1;});
  if(btn){if(btn.disabled)return;btn.disabled=true;btn.textContent='Saving…';}
  _plKeepTaps();
  var res=await _arcLessonEdit(c.lid,function(srv){
    var sd=c.sid?(srv.sds||[]).find(function(x){return x.id===c.sid;}):null,t=c.tid&&sd?(sd.targets||[]).find(function(x){return x.id===c.tid;}):null;
    if((c.sid&&!sd)||(c.tid&&!t))return false;
    if(set(srv,sd,t,has,base)===false)return false;
    if(ch.length)_plPut(srv,c,'edits',Object.assign({},base,{ch:ch.map(function(x){return {k:x.k,o:x.o.slice(0,1500),n:x.n.slice(0,1500)};})}));
    if(line){_plPut(srv,c,'modHistory',Object.assign({},base,{label:lab,w:_plWords(ks)}));_plTargets(srv,c).forEach(function(x){if(x.status==='flagged'&&x.dataType!=='ta')x.status='in_progress';});}
  });
  if(btn){btn.disabled=false;btn.textContent='Save';}
  if(res==='ok'){closeModal();render();toast(opt.msg||(line?'Saved ✓ Phase line drawn':'Saved ✓'));return true;}
  if(res==='gone'){closeModal();render();toast('This was removed on another device. Nothing was changed.','error',6000);return false;}
  toast('⚠ Could not save. Nothing was changed, and your text is still here. Check the connection and press Save again.','error',6000);return false;
}
// a redraw on the Session tab must not lose this session's taps (same as Meet criteria)
function _plKeepTaps(){if(selectedTab==='session'&&typeof saveSessionDraft==='function'){saveSessionDraft();try{if(typeof _draftInputTimer!=='undefined'&&_draftInputTimer){clearTimeout(_draftInputTimer);_draftInputTimer=null;}}catch(e){}}}
function _plHolders(l,c){
  if(c.lv==='lesson')return l.sds||[];
  var sd=(l.sds||[]).find(function(x){return x.id===c.sid;});if(!sd)return [];
  if(c.lv==='sd')return [sd];
  var t=(sd.targets||[]).find(function(x){return x.id===c.tid;});return t?[t]:[];
}
function _plPut(l,c,k,e){_plHolders(l,c).forEach(function(h){if(!Array.isArray(h[k]))h[k]=[];h[k]=h[k].filter(function(x){return x.id!==e.id;});h[k].push(JSON.parse(JSON.stringify(e)));});}

// ---------- where a line stands ----------
function _plAfter(date,at,m){return date>m.date||(date===m.date&&at>m.ts);}
function _plOwn(sd,t){return ((sd&&sd.modHistory)||[]).concat((t&&t.modHistory)||[]).filter(function(m){return m&&m.date;});}
// the newest line or step move (with a time) of a target: only sessions after it count toward criteria
function _plReset(lesson,t){
  var sd=((lesson&&lesson.sds)||[]).find(function(s){return (s.targets||[]).some(function(x){return x.id===t.id;});}),b=null;
  _plOwn(sd,t).concat(t.dtStepChanges||[]).forEach(function(m){if(m&&m.date&&m.ts&&(!b||m.date>b.date||(m.date===b.date&&m.ts>b.ts)))b=m;});return b;
}
// a first trial result has no time of its own: use its session's. Session not in the binder any more (archived) = before.
function _plFtAt(f){var a=0;(DB.sessions||[]).forEach(function(s){if(s.clientId===selectedClientId&&s.date===f.date&&s.txId===f.txId)a=Math.max(a,_sessSavedAt(s));});return a;}
// all lines of one target: changes (SD + target) and teaching step moves
function _plAll(sd,t){
  var st=(t.teachingSteps&&t.teachingSteps.length)?t.teachingSteps:((sd&&sd.teachingSteps)||[]);
  return _plOwn(sd,t).map(function(m){return {k:'c',date:m.date,ts:m.ts,label:m.label||'Plan changed',w:m.w||'Teaching plan changed'};})
    .concat((t.dtStepChanges||[]).filter(function(c){return c&&c.date;}).map(function(c){var i=c.to||0;return {k:'s',date:c.date,ts:c.ts,sc:c.sessionCount,label:'Step '+(i+1)+(st[i]?': '+st[i]:''),w:'Next teaching step'};}));
}
// how many points stand before line m. pts = [{date,at}] oldest first; whole = pts are ALL points (older step moves then use their stored count)
function _plIdx(m,pts,whole){
  var n=pts.length,i;
  if(m.ts){for(i=0;i<n;i++)if(_plAfter(pts[i].date,pts[i].at||0,m))return i;return n;}
  if(m.k==='s'&&whole&&m.sc!=null&&m.sc<=n&&(m.sc===0||pts[m.sc-1].date<=m.date)&&(m.sc===n||pts[m.sc].date>=m.date))return m.sc;
  for(i=0;i<n;i++)if(pts[i].date>=m.date)return i;return n;
}
// lines grouped by place: [{idx,label,w,col}], one label for each place. from / to = dates on show ('' = everything).
function _plGroups(lines,pts,o){
  o=o||{};if(!pts.length)return [];
  var by={},n=pts.length,add=function(i,col,m){(by[i]=by[i]||[]).push({col:col,m:m});};
  lines.slice().sort(function(a,b){return a.date.localeCompare(b.date)||((a.ts||0)-(b.ts||0));}).forEach(function(m){
    if(o.to&&m.date>o.to)return;if(o.from&&m.date<o.from)return;
    add(_plIdx(m,pts,o.whole),m.k==='s'?'#b7791f':'#7c3aed',m);});
  if(by[0])by[0]=by[0].slice(-1); // before the first point there is nothing to separate: only the newest one
  if(o.brk)_brkList().forEach(function(b){for(var i=0;i<n;i++)if(pts[i].date>=b.date){if(i)add(i,'#64748b',{date:b.date,label:_brkTxt(b),w:_brkTxt(b)});return;}});
  return Object.keys(by).map(Number).sort(function(a,b){return a-b;}).map(function(i){var a=by[i],u=function(k){return a.map(function(x){return x.m[k];}).filter(function(v,j,z){return v&&z.indexOf(v)===j;}).join(' · ');};
    var c=a.filter(function(x){return x.col==='#7c3aed';})[0]||a.filter(function(x){return x.col==='#b7791f';})[0]||a[0];return {idx:i,label:u('label'),w:u('w'),col:c.col,items:a.map(function(x){return x.m;})};});
}

// ---------- graphs on screen (Session tab + Program Edit) ----------
function _plChart(sd,t,dates,ats){
  var pts=dates.map(function(d,i){return {date:d,at:ats[i]};}),mo=graphMonth||'';
  return _plGroups(_plAll(sd,t),pts,{whole:!mo,from:mo?mo+'-01':'',to:mo?mo+'-31':'',brk:true});
}
function _plEdge(G,n){return G.some(function(g){return g.idx===0||g.idx===n;});} // a line at an edge needs half a step of room (x.offset)
// getPixelForValue, never getPixelForTick: a small screen leaves out some dates, and a tick number is then not a point number
function _makePhaseLines(pid,G,n){
  return {id:pid,afterDraw:function(ch){
    if(!G.length)return;var c=ch.ctx,xA=ch.scales.x,yA=ch.scales.y,px=function(i){return xA.getPixelForValue(i);},half=n>1?(px(1)-px(0))/2:xA.width/2,last=-1e9,up=0;
    G.forEach(function(g){
      var x=g.idx===0?px(0)-half:g.idx>=n?px(n-1)+half:(px(g.idx-1)+px(g.idx))/2;x=Math.min(Math.max(x+(g.dx||0),xA.left+1),xA.right-1);
      var s=g.label.length>30?g.label.slice(0,29)+'…':g.label;c.save();c.font='bold 10px sans-serif';
      var w=c.measureText(s).width+10,bx=Math.min(Math.max(x-w/2,xA.left),xA.right-w);
      up=bx<last+3&&!up?1:0;last=Math.max(last,bx+w);var y=yA.top-17-up*16;
      c.strokeStyle=g.col;c.lineWidth=2;c.setLineDash([5,4]);c.beginPath();c.moveTo(x,y+14);c.lineTo(x,yA.bottom);c.stroke();c.setLineDash([]);
      c.fillStyle=g.col;c.fillRect(bx,y,w,14);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(s,bx+w/2,y+7.5);c.restore();
    });
  }};
}
// the list under a graph: date + full label (a label on the graph can be cut short; nothing to hover on a phone)
function _plRoom(canvas,G,h){var w=canvas.closest('.chart-wrap');if(w)w.style.height=(h+(G.length>1?36:G.length?18:0))+'px';} // labels never squash the graph
function _plKey(canvas,G,t){
  if((t.firstTrialData||[]).length)G=[]; // its strip already lists the same lines
  var s=canvas.closest('.chw-sc'),p=s?s.parentElement:canvas.parentElement;if(!p)return;
  var a=p.nextElementSibling,h=a&&a.classList.contains('chw-hint')?a:null,k=h?h.nextElementSibling:a;if(k&&!k.classList.contains('pl-key'))k=null;
  var L=[];G.forEach(function(g){g.items.forEach(function(m){L.push('<span><b style="color:'+g.col+'">'+_drFmtD(m.date)+'</b> '+esc(m.label)+'</span>');});});
  if(!L.length){if(k)k.remove();return;}
  if(!k){k=document.createElement('div');k.className='pl-key';(h||p).insertAdjacentElement('afterend',k);}
  k.innerHTML=L.slice(-6).join('');
}
// ---------- printed graphs (_svgChart, js/40): lines as columns between the points ----------
function _plTwo(s){s=String(s||'');if(s.length>46)s=s.slice(0,45)+'…';if(s.length<24)return s;var m=s.lastIndexOf(' ',Math.ceil(s.length/2)+3);return m>0?s.slice(0,m)+'\n'+s.slice(m+1):s;}
function _plCols(pts,G,k){var out=[];pts.concat([null]).forEach(function(p,i){G.forEach(function(g){if(g.idx===i)out.push({brk:true,ph:true,label:_plTwo(g[k||'label']),title:g[k||'label'],col:g.col});});if(p)out.push(p);});return out;}

// ---------- the Changes list (supervisors and directors only) ----------
// every edit and line of a lesson, once each: {id,date,ts,byName,lv,sid,tid,where,ch,line}
function _plRecs(l,sid){
  var by={},ord=[];
  var put=function(h,k,sd,t,si){(h[k]||[]).forEach(function(e){if(!e||!e.date)return;var id=e.id||(k+e.date+(e.label||''));var r=by[id];
    if(!r){r=by[id]={id:id,date:e.date,ts:e.ts||0,byName:e.byName||'',lv:e.lv||(t?'target':'sd'),sid:sd.id,tid:t?t.id:'',si:si,where:e.lv==='lesson'?'Lesson':t?t.name:'SD'+(si+1)};ord.push(r);}
    if(k==='edits')r.ch=e.ch||[];else{r.line=e;r.date=e.date;r.ts=e.ts||0;}});};
  (l.sds||[]).forEach(function(sd,si){if(sid&&sd.id!==sid)return;put(sd,'edits',sd,null,si);put(sd,'modHistory',sd,null,si);(sd.targets||[]).forEach(function(t){put(t,'edits',sd,t,si);put(t,'modHistory',sd,t,si);});});
  return ord.sort(function(a,b){return b.date.localeCompare(a.date)||b.ts-a.ts;});
}
function _plNames(ch){return ch.map(function(x){return (_PL_F[x.k]||[x.k])[0];}).join(', ');}
function _plDiff(ch){return ch.map(function(x){return (ch.length>1?(_PL_F[x.k]||[x.k])[0]+': ':'')+'“'+(x.o||'(empty)')+'” → “'+(x.n||'(empty)')+'”';}).join('\n');}
function showChanges(lid,sid){
  if(!_plSup())return;
  var l=DB.lessons.find(function(x){return x.id===lid;}),sd=l&&(l.sds||[]).find(function(x){return x.id===sid;});if(!sd)return;
  var can=_plCan(),R=_plRecs(l,sid);
  modal('<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><h3 style="flex:1">Changes</h3>'+(can?'<button class="btn btn-sm btn-outline" onclick="_plForm(\''+lid+'\',\''+sid+'\',\'\')">+ Add a line</button>':'')+'</div>'
    +'<p class="pl-h" style="margin:0 0 8px">'+esc(l.name)+' · '+esc(sd.sd||'SD')+'. Only supervisors and directors see this list.</p>'
    +(R.length?R.map(function(r){var a='\''+lid+'\',\''+sid+'\',\''+esc(r.id)+'\'';
      return '<div class="pl-li"><div><strong>'+esc(fmtDateShort(r.date))+'</strong> · '+esc(r.where)+' · '+esc(r.ch?_plNames(r.ch):(r.line.label||'Plan changed'))
        +(r.ch?'<small>'+esc(_plDiff(r.ch))+'</small>':'')+'<small>'+(r.line&&r.ch?'Label: '+esc(r.line.label||'')+' · ':'')+esc(r.byName||'')+'</small></div>'
        +'<span class="pl-tag'+(r.line?' on':'')+'">'+(r.line?'Line on graph':'No line')+'</span>'
        +(can?(r.line?'<span class="pl-bt"><button class="btn btn-xs btn-outline" onclick="_plForm('+a+')">Edit line</button> <button class="btn btn-xs pl-rm" onclick="_plRemove('+a+',this)">Remove line</button></span>'
          :(_plKeys(r.ch||[]).length?'<button class="btn btn-xs btn-outline" onclick="_plForm('+a+')">Draw a line</button>':'')):'')+'</div>';}).join('')
      :'<p class="pl-h">No changes recorded yet.</p>')
    +'<div style="margin-top:14px;text-align:right"><button class="btn btn-outline" onclick="closeModal()">Close</button></div>');
}
// add a line, draw one for an earlier edit, or change the label / place of a line
function _plForm(lid,sid,id){
  if(!requireActiveSession()||!_plCan())return;
  var l=DB.lessons.find(function(x){return x.id===lid;}),sd=l&&(l.sds||[]).find(function(x){return x.id===sid;});if(!sd)return;
  var r=id?_plRecs(l,sid).find(function(x){return x.id===id;}):null;if(id&&!r)return;
  var ids={};(sd.targets||[]).forEach(function(t){ids[t.id]=1;});
  var S=DB.sessions.filter(function(s){return s.clientId===selectedClientId&&(s.lessonData||[]).some(function(d){return d.lessonId===lid&&(d.targets||[]).some(function(t){return ids[t.targetId];});});}).sort(function(a,b){return _sessCmp(b,a);}).slice(0,40);
  modal('<h3 style="margin-bottom:10px">'+(r?(r.line?'Edit line':'Draw a line'):'Add a line')+'</h3>'
    +(r?'':'<label>For<select id="pl-lv"><option value="sd|">This SD, all its targets</option><option value="lesson|">Whole lesson, all targets</option>'+(sd.targets||[]).filter(function(t){return t.status!=='mastered';}).map(function(t){return '<option value="target|'+esc(t.id)+'">Only: '+esc(t.name)+'</option>';}).join('')+'</select></label>')
    +'<label style="margin-top:8px">Label on the graph<input type="text" id="pl-flab" maxlength="40" placeholder="e.g. new room" value="'+esc(r?(r.line?(r.line.label||''):_plLabel(_plKeys(r.ch||[])).slice(0,40)):'')+'"></label>'
    +'<label style="margin-top:8px">Place<select id="pl-pl">'+(r?'<option value="keep">'+(r.line?'Where it is now':'When the edit was made, '+esc(fmtDateShort(r.date)))+'</option>':'')+'<option value="now">After the last saved session, before the next one</option>'
      +S.map(function(s){return '<option value="'+esc(s.id)+'">Before '+esc(fmtDateShort(s.date))+(s.txName?', '+esc(s.txName.split(' ')[0]):'')+'</option>';}).join('')+'</select></label>'
    +'<p class="pl-h">'+(r&&(r.ch||(r.line&&r.line.w))?'':'Parents and school read this label on the Progress Report. Use plain words, no names. ')+'The criteria count starts again after the line.</p>'
    +'<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" onclick="_plFormSave(\''+lid+'\',\''+sid+'\',\''+esc(id)+'\',this)">Save</button><button class="btn btn-outline" onclick="showChanges(\''+lid+'\',\''+sid+'\')">Back</button></div>');
}
async function _plFormSave(lid,sid,id,btn){
  if(!requireActiveSession()||!_plCan())return;
  var l=DB.lessons.find(function(x){return x.id===lid;}),r=id&&l?_plRecs(l,sid).find(function(x){return x.id===id;}):null;if(!l||(id&&!r))return;
  var lab=_plVal('pl-flab'),pl=_plVal('pl-pl');if(!lab){toast('Type a short label first','error');return;}
  var lv=r?[r.lv,r.tid]:_plVal('pl-lv').split('|'),c={lv:lv[0],lid:lid,sid:sid,tid:lv[1]||''};
  var e=r&&r.line?JSON.parse(JSON.stringify(r.line)):{id:r?r.id:uid(),kind:_workKind(),by:currentUser.id,byName:currentUser.name,lv:c.lv};
  if(r&&!r.line){e.date=r.date;e.ts=r.ts;e.w=_plWords(_plKeys(r.ch||[]));}
  if(!r)e.w=lab;else if(r.line&&!r.ch&&r.line.w)e.w=lab;
  e.label=lab;
  if(pl==='now'){e.date=_workDate();e.ts=Date.now();}
  else if(pl!=='keep'){var s=DB.sessions.find(function(x){return x.id===pl;});if(!s)return;e.date=s.date;e.ts=_sessSavedAt(s)-1;}
  if(!e.id)e.id=id;
  btn.disabled=true;
  var ok=await _plWrite(lid,function(srv){if(!_plHolders(srv,c).length)return false;
    if(r&&r.line)_plDrop(srv,id);_plPut(srv,c,'modHistory',e);
    if(e.ts)_plTargets(srv,c).forEach(function(x){if(x.status==='flagged'){var b=_plReset(srv,x);if(b&&b.id===e.id&&!(DB.sessions||[]).some(function(s){return s.clientId===selectedClientId&&_plAfter(s.date,_sessSavedAt(s),e)&&(s.lessonData||[]).some(function(d){return (d.targets||[]).some(function(z){return z.targetId===x.id;});});}))x.status='in_progress';}});});
  btn.disabled=false;if(ok)showChanges(lid,sid);
}
function _plDrop(l,id){(l.sds||[]).forEach(function(sd){[sd].concat(sd.targets||[]).forEach(function(h){if(Array.isArray(h.modHistory))h.modHistory=h.modHistory.filter(function(m){return (m.id||('modHistory'+m.date+(m.label||'')))!==id;});});});}
async function _plRemove(lid,sid,id,btn){
  if(!requireActiveSession()||!_plCan())return;
  if(!confirm('Remove this line from the graphs and reports?\n\nThe sessions before it count toward criteria again.'))return;
  btn.disabled=true;var ok=await _plWrite(lid,function(srv){_plDrop(srv,id);});btn.disabled=false;if(ok)showChanges(lid,sid);
}
async function _plWrite(lid,fn){
  _plKeepTaps();var res=await _arcLessonEdit(lid,fn);
  if(res==='ok'){render();toast('Saved ✓');return true;}
  toast(res==='gone'?'This was removed on another device. Nothing was changed.':'⚠ Could not save. Nothing was changed. Check the connection and try again.','error',6000);return false;
}
// supervision visit list (js/30): edits and lines that were not there when the visit started, once each
function _plVisit(l,seen){return _plRecs(l).filter(function(r){return seen.indexOf(r.id)<0;}).map(function(r){return {_sd:r.lv==='lesson'?-1:r.si,label:(r.lv==='lesson'?'Lesson':'SD'+(r.si+1)+(r.lv==='target'?' · '+r.where:''))+(r.ch?': edited '+_plNames(r.ch):': line added'),value:[r.ch?_plDiff(r.ch):'',r.line?'Phase line: '+(r.line.label||''):''].filter(Boolean).join('\n')};});}

// ── Behaviour plans (BIP): the same Edit, Save, tick box and Changes list ──────────────────────────────────
// A plan keeps its own `edits` and `modHistory` (js/10: both inside sup_note). `{sds:[bip]}` lets the lesson helpers above work on a plan as if it were one SD.
// Point = one date + therapist. Its place against a line uses the time a log was SAVED (_bLogTs); logs of one day before / after a line are two points (_bipSplit),
// the same rule as Implement. A behaviour plan has no criteria, so a line restarts nothing. Break / sick lines and the Implement line are NOT drawn here (js/90, unchanged).
function _bipP(b){return {sds:[b]};}
function _bipLines(b){return ((b&&b.modHistory)||[]).filter(function(m){return m&&m.date;}).map(function(m){return {k:'c',date:m.date,ts:m.ts,label:m.label||'Plan changed',w:m.w||'Behavior plan changed'};});}
function _bipSplit(b,x){var t=_bLogTs(x),n=0;((b&&b.modHistory)||[]).forEach(function(m){if(m&&m.ts&&m.date===x.date&&t>m.ts)n++;});return n;}
// column of a line: before session point i, and before a dated break that is later than the line
function _bipCol(cols,i,isPt,date){var k=0,c=cols.length;for(var j=0;j<cols.length;j++)if(isPt(cols[j])){if(k===i){c=j;break;}k++;}while(c>0&&!isPt(cols[c-1])&&cols[c-1].date&&cols[c-1].date>date)c--;return c;}
// one save for a plan form: a fresh copy of the plan (_bipFreshEdit), only the changed fields. The box stays open when a save fails.
var _bipSaveBusy=false;
async function _bipSave(set){
  if(!_PL||_PL.ctx.lv!=='bip'||_bipSaveBusy)return;
  var bid=_PL.ctx.bid,ch=_plCh(),ks=_plKeys(ch),box=document.getElementById('pl-on'),btn=document.getElementById('bed-save');
  if(!ch.length){closeModal();return;}
  var line=!!(box&&box.checked&&ks.length&&_plCan()),lab=line?(_plVal('pl-lab')||_plLabel(ks)):'',has={};ch.forEach(function(x){has[x.k]=1;});
  var base={id:uid(),kind:_workKind(),date:_workDate(),ts:Date.now(),by:currentUser.id,byName:currentUser.name,lv:'bip'},c={lv:'sd',sid:bid},res='fail';
  if(btn){btn.disabled=true;btn.textContent='Saving…';}
  _bipSaveBusy=true;
  try{res=await _bipFreshEdit(bid,function(srv){
    set(srv,has);
    _plPut(_bipP(srv),c,'edits',Object.assign({},base,{ch:ch.map(function(x){return {k:x.k,o:x.o.slice(0,1500),n:x.n.slice(0,1500)};})}));
    if(line)_plPut(_bipP(srv),c,'modHistory',Object.assign({},base,{label:lab,w:_plWords(ks)}));
  });}finally{_bipSaveBusy=false;}
  if(btn){btn.disabled=false;btn.textContent='Save';}
  if(res==='ok'){closeModal();render();toast(line?'Saved ✓ Phase line drawn':'Saved ✓');return true;}
  if(res==='gone'){closeModal();render();toast('This was removed on another device. Nothing was changed.','error',6000);return false;}
  toast('⚠ Could not save. Nothing was changed, and your text is still here. Check the connection and press Save again.','error',6000);return false;
}
function showBipChanges(bid){
  if(!_plSup())return;
  var b=(DB.bips||[]).find(function(x){return x.id===bid;});if(!b)return;
  var can=_plCan(),R=_plRecs(_bipP(b)),plain=function(s){return String(s).replace(/\[\/?[bugy]\]/gi,'');};
  modal('<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><h3 style="flex:1">Changes</h3>'+(can?'<button class="btn btn-sm btn-outline" onclick="_bipLnForm(\''+bid+'\',\'\')">+ Add a line</button>':'')+'</div>'
    +'<p class="pl-h" style="margin:0 0 8px">'+esc(b.name)+'. Only supervisors and directors see this list. Breaks and Implement plan have their own buttons.</p>'
    +(R.length?R.map(function(r){var a='\''+bid+'\',\''+esc(r.id)+'\'';
      return '<div class="pl-li"><div><strong>'+esc(fmtDateShort(r.date))+'</strong> · '+esc(r.ch?_plNames(r.ch):(r.line.label||'Plan changed'))
        +(r.ch?'<small>'+esc(plain(_plDiff(r.ch)))+'</small>':'')+'<small>'+(r.line&&r.ch?'Label: '+esc(r.line.label||'')+' · ':'')+esc(r.byName||'')+'</small></div>'
        +'<span class="pl-tag'+(r.line?' on':'')+'">'+(r.line?'Line on graph':'No line')+'</span>'
        +(can?(r.line?'<span class="pl-bt"><button class="btn btn-xs btn-outline" onclick="_bipLnForm('+a+')">Edit line</button> <button class="btn btn-xs pl-rm" onclick="_bipLnRemove('+a+',this)">Remove line</button></span>'
          :(_plKeys(r.ch||[]).length?'<button class="btn btn-xs btn-outline" onclick="_bipLnForm('+a+')">Draw a line</button>':'')):'')+'</div>';}).join('')
      :'<p class="pl-h">No changes recorded yet.</p>')
    +'<div style="margin-top:14px;text-align:right"><button class="btn btn-outline" onclick="closeModal()">Close</button></div>');
}
function _bipLnForm(bid,id){
  if(!requireActiveSession()||!_plCan())return;
  var b=(DB.bips||[]).find(function(x){return x.id===bid;});if(!b)return;
  var r=id?_plRecs(_bipP(b)).find(function(x){return x.id===id;}):null;if(id&&!r)return;
  var seen={},S=(DB.behaviors||[]).filter(function(x){return x.bipId===bid&&x.date;}).sort(function(p,q){return p.date.localeCompare(q.date)||_bLogTs(p)-_bLogTs(q);}).filter(function(x){var k=x.date+'|'+(x.txName||'')+'|'+_ctx(x.setting);if(seen[k])return false;return seen[k]=1;}).reverse().slice(0,40);
  modal('<h3 style="margin-bottom:10px">'+(r?(r.line?'Edit line':'Draw a line'):'Add a line')+'</h3>'
    +'<label>Label on the graph<input type="text" id="pl-flab" maxlength="40" placeholder="e.g. new room" value="'+esc(r?(r.line?(r.line.label||''):_plLabel(_plKeys(r.ch||[])).slice(0,40)):'')+'"></label>'
    +'<label style="margin-top:8px">Place<select id="pl-pl">'+(r?'<option value="keep">'+(r.line?'Where it is now':'When the edit was made, '+esc(fmtDateShort(r.date)))+'</option>':'')+'<option value="now">After the last saved log, before the next one</option>'
      +S.map(function(x){return '<option value="'+esc(x.id)+'">Before '+esc(fmtDateShort(x.date))+(x.txName?', '+esc(x.txName.split(' ')[0]):'')+'</option>';}).join('')+'</select></label>'
    +(r&&(r.ch||(r.line&&r.line.w))?'':'<p class="pl-h">Parents and school read this label on the Progress Report. Use plain words, no names.</p>')
    +'<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" onclick="_bipLnSave(\''+bid+'\',\''+esc(id)+'\',this)">Save</button><button class="btn btn-outline" onclick="showBipChanges(\''+bid+'\')">Back</button></div>');
}
async function _bipLnSave(bid,id,btn){
  if(!requireActiveSession()||!_plCan())return;
  var b=(DB.bips||[]).find(function(x){return x.id===bid;}),r=id&&b?_plRecs(_bipP(b)).find(function(x){return x.id===id;}):null;if(!b||(id&&!r))return;
  var lab=_plVal('pl-flab'),pl=_plVal('pl-pl');if(!lab){toast('Type a short label first','error');return;}
  var e=r&&r.line?JSON.parse(JSON.stringify(r.line)):{id:r?r.id:uid(),kind:_workKind(),by:currentUser.id,byName:currentUser.name,lv:'bip'};
  if(r&&!r.line){e.date=r.date;e.ts=r.ts;e.w=_plWords(_plKeys(r.ch||[]));}
  if(!r)e.w=lab;else if(r.line&&!r.ch&&r.line.w)e.w=lab;
  e.label=lab;
  if(pl==='now'){e.date=_workDate();e.ts=Date.now();}
  else if(pl!=='keep'){var x=DB.behaviors.find(function(q){return q.id===pl;});if(!x)return;e.date=x.date;e.ts=_bLogTs(x)-1;}
  if(!e.id)e.id=id;
  btn.disabled=true;var ok=await _bipLnWrite(bid,function(srv){if(r&&r.line)_plDrop(_bipP(srv),id);_plPut(_bipP(srv),{lv:'sd',sid:bid},'modHistory',e);});btn.disabled=false;
  if(ok)showBipChanges(bid);
}
async function _bipLnRemove(bid,id,btn){
  if(!requireActiveSession()||!_plCan())return;
  if(!confirm('Remove this line from the graphs and reports?'))return;
  btn.disabled=true;var ok=await _bipLnWrite(bid,function(srv){_plDrop(_bipP(srv),id);});btn.disabled=false;if(ok)showBipChanges(bid);
}
async function _bipLnWrite(bid,fn){
  var res=await _bipFreshEdit(bid,fn);
  if(res==='ok'){render();toast('Saved ✓');return true;}
  toast(res==='gone'?'This was removed on another device. Nothing was changed.':'⚠ Could not save. Nothing was changed. Check the connection and try again.','error',6000);return false;
}
