const _SS_DAYS=['mon','tue','wed','thu','fri'];
const _SS_DAYLABEL={mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday'};
var _ssDate='';var _ssViewDate='';var _ssEditDay=null;var _ssSetupOpen=true;var _ssMonth='';var _ssOvFrom='',_ssOvTo=''; // v-EO: the Overview shows From date - To date (screen state only, never saved)
const _SS_CODES=[['C','C'],['P','P'],['-','−'],['/','N/A']];
// v-CX: School Shadow RATING targets (t.kind==='rating', t.scale={min:0|1,max,labels}). A target's type and scale never change after it is created.
// A rating cell stores the number as text ('0'..'5'); '/' = N/A; '' = not recorded. 0 is a real rating and counts as data.
function _ssIsRt(t){return !!(t&&t.kind==='rating');}
function _ssScale(t){var sc=(t&&t.scale)||{};var lo=(sc.min===0||sc.min==='0')?0:1;var hi=parseInt(sc.max,10);if(!(hi>lo))hi=lo===0?4:5;if(hi-lo>4)hi=lo+4;return {min:lo,max:hi,labels:sc.labels||{}};}
function _ssIsData(v){return v==='C'||v==='P'||v==='-'||/^\d+$/.test(v||'');}
// v-EO (B5): School boxes use the ONE pick sheet. A box STILL stores C / P / - / / / a number, so every old count, % and report works unchanged.
// NR (no response) and the prompt codes are an extra tag in ss.log[date].codes['<targetId>_<periodId>']: NR only on a '-' box, a prompt code only on a 'P' box.
// A tag that does not match its box is ignored (never shown, never counted), so a merge can never make the two disagree.
function _ssCodeOk(v,c){return !!c&&(c==='NR'?v==='-':(v==='P'&&typeof _pkIsCode==='function'&&_pkIsCode(c)));}
function _ssPickToStore(pv){ // pick-sheet choice -> what the box stores
  pv=(pv==null)?'':String(pv);
  if(pv==='C')return {v:'C',c:''};
  if(pv==='I')return {v:'-',c:''};
  if(pv==='NR')return {v:'-',c:'NR'};
  if(pv==='N/A')return {v:'/',c:''};
  if(/^\d+$/.test(pv))return {v:pv,c:''};
  if(typeof _pkIsCode==='function'&&_pkIsCode(pv))return {v:'P',c:pv};
  return {v:'',c:''};
}
// the on-screen boxes -> {cells, codes} exactly as they are saved (codes only where the tag matches the box)
function _ssGridCollect(){
  var cells={},codes={};
  document.querySelectorAll('#ss-grid .ss-cell').forEach(function(b){if(!b.dataset.v)return;var k=b.dataset.t+'_'+b.dataset.p;cells[k]=b.dataset.v;if(_ssCodeOk(b.dataset.v,b.dataset.c))codes[k]=b.dataset.c;});
  return {cells:cells,codes:codes};
}
function _ssCycle(isRt,lo,hi){var a=[''];if(isRt){for(var v=lo;v<=hi;v++)a.push(String(v));}else{a.push('C','P','-');}a.push('/');return a;}
function _ssFace(isRt,v,c){
  if(!v)return {c:'#94a0ae',bg:'#f5f6f8',b:'#e6e9ee',t:'·',w:600}; // v-DR: grey like the 1:1 C / P / I buttons
  if(v==='/')return {c:'#6b7280',bg:'#eef1f4',b:'#d5dae1',t:'N/A',w:700};
  if(isRt)return {c:'#1b5f86',bg:'#e3f1fa',b:'#9ccbe6',t:v,w:700};
  var m=_ssCM((c==='NR'&&_ssCodeOk(v,c))?'NR':v)||_ssCM('/');return {c:m.c,bg:m.bg,b:m.b,t:_ssLbl(v,c),w:700};
}
function _ssKeyTxt(t){var sc=_ssScale(t),p=[];for(var v=sc.min;v<=sc.max;v++){var l=String(sc.labels[v]||'').trim();p.push(v+(l?' = '+l:''));}return p.join(' · ');}
function _ssRtTag(t){if(!_ssIsRt(t))return '';var sc=_ssScale(t);return '<span class="su-b rt">RATING '+sc.min+'–'+sc.max+'</span>';}
function _ssRtLegend(list){var rows=(list||[]).filter(_ssIsRt).map(function(t){return '<div style="font-size:.76rem;color:#374151;margin-top:5px;line-height:1.5"><strong>'+esc(t.name)+'</strong> <span style="color:#6b7280">(rating)</span>: '+esc(_ssKeyTxt(t))+'</div>';}).join('');return rows;}
function _ssHeadCell(t){return '<span style="text-align:center;white-space:normal;word-break:break-word;line-height:1.2" title="'+esc(t.name)+'">'+esc(t.name)+(_ssIsRt(t)?'<span style="display:block;font-weight:400;font-size:.68rem;color:#4b5563;margin-top:2px">Rating '+_ssScale(t).min+'\u2013'+_ssScale(t).max+'</span>':'')+'</span>';}
function _ssClient(){return DB.clients.find(function(x){return x.id===selectedClientId;});}
function _ssWeekday(d){var g=new Date(d+'T00:00').getDay();return ['sun','mon','tue','wed','thu','fri','sat'][g];}
// v-DU: the timetable a past day was recorded under. A day marked with `tt` (set when a new academic year starts, see _arcCleanRun)
// reads the saved copy in ss.years[tt].tt; every other day uses the live timetable exactly as before. Display only.
function _ssTT(ss,d){var e=(ss.log||{})[d]||{},n=(ss.netLog||{})[d]||{},ref=e.tt||n.tt;var y=ref&&ss.years&&ss.years[ref];return (y&&y.tt&&Array.isArray(y.tt.slots)&&y.tt.grid)?y.tt:ss;}
function _ssSlotMap(tt){var m={};(tt.slots||[]).forEach(function(x){m[x.id]=x;});return m;}
// v-DU: archived terms (ss.years: one entry per archived term, merged entry by entry). Look + a reminder only.
function _ssYearsBanner(ss){
  return _ssMapList(ss.years).filter(function(y){return y.next==='new'&&!y.checked;}).map(function(y){
    return '<div style="background:#fff7e0;border:1px solid #f0d58a;color:#7a5a00;border-radius:8px;padding:8px 12px;font-size:.82rem;margin-bottom:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1">'+ic('calendar',16)+' <b>New academic year.</b> The timetable below is a copy of last year’s. Change the periods and subjects for the new year, then press the button. Days kept from last year keep the old timetable.</span><button type="button" class="btn btn-xs btn-outline" data-id="'+esc(y.id)+'" onclick="_ssYearChecked(this.dataset.id)">'+ic('check',14)+' Timetable checked</button></div>';}).join('');
}
function _ssYearsList(ss){
  var L=_ssMapList(ss.years).sort(function(a,b){return String(b.at||'').localeCompare(String(a.at||''));});if(!L.length)return '';
  return '<div style="margin-top:14px"><div class="section-title">Archived terms</div>'+L.map(function(y){
    return '<div class="su-yr"><b>'+esc(y.name||'Term')+'</b> · '+esc(fmtDateShort(y.from))+' '+ic('arrow-right',12)+' '+esc(fmtDateShort(y.to))+'<span style="color:#6b7280"> · archived '+esc(fmtDateShort(String(y.at||'').slice(0,10)))+(y.by?' by '+esc(String(y.by).split(' ')[0]):'')+' · '+(y.next==='new'?'new academic year':'same schedule continues')+' · '+(+y.days||0)+' school day'+((+y.days||0)===1?'':'s')+' removed, last '+((y.kept||[]).length)+' kept</span></div>';}).join('')+'</div>';
}
function _ssYearChecked(id){
  if(!_ssCanSetup())return;var ss=_ssGet();var y=(ss.years||{})[id];if(!y)return;
  y.checked=true;y.checkedBy=currentUser.name;y.checkedAt=new Date().toISOString();_ssSave();render();
}
// v-DU: gentle warning (never a block) when a School session starts on a date inside an archived term
function _ssArchAfterStart(d){
  try{var s=getSessState();if(!s||(s.setting||'therapy')!=='shadow'||!d)return;var ss=_ssGet();
    var hit=_ssMapList(ss.years).filter(function(y){return y.from&&y.to&&d>=y.from&&d<=y.to&&(y.kept||[]).indexOf(d)<0;})[0];
    if(hit)toast('⚠ '+fmtDateShort(d)+' is inside a term archived on '+fmtDateShort(String(hit.at||'').slice(0,10))+'. Its older School days were removed from the binder. Please check the date before recording.','error',9000);
  }catch(e){}
}
function _ssTimeMin(t){if(!t)return 9999;var m=(''+t).match(/(\d{1,2})[:.]?(\d{2})?/);if(!m)return 9999;return (+m[1])*60+(+(m[2]||0));}
function _ssBucket(t){var mn=_ssTimeMin(t);return mn<720?'Morning':mn<780?'Lunch':'Afternoon';}
function _ssSortSlots(a){return (a||[]).slice().sort(function(x,y){return _ssTimeMin(x.time)-_ssTimeMin(y.time);});}
function _ssGet(){var c=_ssClient();if(!c.schoolShadow)c.schoolShadow={slots:[],grid:{},targets:[],net:[],log:{},netLog:{}};var s=c.schoolShadow;
  if(s.timetable&&!s.slots){var tm={};var slots=[];var grid={};_SS_DAYS.forEach(function(d){grid[d]={};});_SS_DAYS.forEach(function(d){(s.timetable[d]||[]).forEach(function(p){var key=(p.time||'').trim();var sid;if(tm[key]){sid=tm[key];}else{sid=uid();tm[key]=sid;slots.push({id:sid,time:key});}grid[d][sid]=p.subject||'';});});s.slots=slots;s.grid=grid;delete s.timetable;}
  if(!s.slots)s.slots=[];if(!s.grid)s.grid={};_SS_DAYS.forEach(function(d){if(!s.grid[d])s.grid[d]={};});if(!s.targets)s.targets=[];if(!s.net)s.net=[];if(!s.log)s.log={};if(!s.netLog)s.netLog={};if(!s.notes)s.notes=[];
  return s;}
function _ssSave(){return sbSaveClient(_ssClient());} // v-DB: returns the save (true only when the database confirmed)
function _ssTxMode(){var s=getSessState();return ['supervisor','director','admin'].includes(currentUser.role)&&!!(s&&s.started&&s.clientId===selectedClientId);} // v-CS: a supervisor running a session as therapist
function _ssCanSetup(){return ['admin','supervisor','director'].includes(currentUser.role)&&!_coverSupLimited()&&!_ssTxMode();} // not while covering another supervisor's case, nor while acting as therapist
function _ssActive(){var isSup=['supervisor','director'].includes(currentUser&&currentUser.role||'');var se=getSessState();if(isSup){var sv=getSupState();return (sv.started&&sv.clientId===selectedClientId)||(se.started&&se.clientId===selectedClientId);}return se.started&&se.clientId===selectedClientId;}
function _ssCM(code){return {'NR':{c:'#5b4a9c',bg:'#ece8f7',b:'#cfc6ea'},'C':{c:'#2f6b2c',bg:'#e2f2df',b:'#9fce97'},'P':{c:'#8a6410',bg:'#fbeecb',b:'#e8c14e'},'-':{c:'#b23a2a',bg:'#fbe0da',b:'#e6b3aa'},'/':{c:'#6b7280',bg:'#eef1f4',b:'#d5dae1'}}[code];}
function _ssBtnStyle(active,code){var m=_ssCM(code);return active?('background:'+m.bg+';color:'+m.c+';border:1px solid '+m.b+';font-weight:700'):('background:#fff;color:#c0c7ce;border:1px solid #e6e9ee;font-weight:600');}
function _ssLbl(v,c){if(_ssCodeOk(v,c))return c;return v==='/'?'N/A':(v==='-'?'I':(v||'·'));} // v-EO: a '-' box is shown as I (same short codes as 1:1)
function _ssCellHtml(tid,pid,v,active,tg,c,title){
  var rt=_ssIsRt(tg),sc=_ssScale(tg);c=_ssCodeOk(v,c)?c:'';var f=_ssFace(rt,v,c);
  var at=' data-t="'+tid+'" data-p="'+pid+'" data-v="'+esc(v)+'" data-c="'+esc(c)+'" data-k="'+(rt?'r':'f')+'" data-lo="'+sc.min+'" data-hi="'+sc.max+'" data-title="'+esc(title||'')+'"'+(rt?' data-key="'+esc(_ssKeyTxt(tg))+'"':'');
  var st='height:'+(active?'40':'32')+'px;width:100%;display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:.95rem;background:'+f.bg+';color:'+f.c+';border:1px solid '+f.b+';font-weight:'+f.w;
  if(!active)return '<div class="ss-cell"'+at+' style="display:flex"><div style="'+st+'">'+esc(f.t)+'</div></div>';
  return '<div class="ss-cell"'+at+' style="display:flex"><button type="button" onclick="_ssPick(this)" style="'+st+';cursor:pointer;padding:0">'+esc(f.t)+'</button></div>';
}
function _ssDraftKey(){if(_ssEditOn())return _ssEditKey(selectedClientId,_ssDate);return 'care_ss_draft:'+(typeof selectedClientId!=='undefined'&&selectedClientId||'')+':'+_ssDate;}
function _ssApplyCellValue(cell,v,c){try{var rt=cell.dataset.k==='r';v=v||'';if(v&&_ssCycle(rt,+cell.dataset.lo,+cell.dataset.hi).indexOf(v)<0)return;cell.dataset.v=v;cell.dataset.c=_ssCodeOk(v,c)?c:'';var f=_ssFace(rt,v,cell.dataset.c);var b=cell.querySelector('button');if(b){b.textContent=f.t;b.style.background=f.bg;b.style.color=f.c;b.style.borderColor=f.b;b.style.fontWeight=f.w;}}catch(e){}}
function _ssSaveShadowDraft(){try{if(!((typeof _ssCanRecord==='function'&&_ssCanRecord())||_ssEditOn()))return;var grid=document.getElementById('ss-grid');var hasNet=document.querySelector('.ssn-c');if(!grid&&!hasNet)return;var d={v:2,cells:{},codes:{},net:{}};if(grid){document.querySelectorAll('#ss-grid .ss-cell').forEach(function(b){if(b.dataset.tp==='1'){var _k=b.dataset.t+'_'+b.dataset.p;d.cells[_k]=b.dataset.v||'';if(b.dataset.c)d.codes[_k]=b.dataset.c;}});}if(hasNet){document.querySelectorAll('.ssn-c').forEach(function(cel){var id=cel.dataset.nk||cel.dataset.id;var t=document.querySelector('.ssn-t[data-nk="'+id+'"]');d.net[id]={c:(cel.value||''),t:(t?(t.value||''):'')};});}try{localStorage.setItem(_ssDraftKey(),JSON.stringify(d));}catch(e){}}catch(e){}}
function _ssClearShadowDraft(){try{localStorage.removeItem(_ssDraftKey());}catch(e){}}
function _ssRestoreShadowDraft(){try{var grid=document.getElementById('ss-grid');var netc=document.querySelector('.ssn-c');var editable=(grid&&grid.querySelector('button'))||netc;if(!editable)return;var raw=null;try{raw=localStorage.getItem(_ssDraftKey());}catch(e){}if(!raw)return;var d=null;try{d=JSON.parse(raw);}catch(e){return;}if(!d)return;if(grid&&grid.querySelector('button')&&d.cells){document.querySelectorAll('#ss-grid .ss-cell').forEach(function(cell){var k=cell.dataset.t+'_'+cell.dataset.p;if(Object.prototype.hasOwnProperty.call(d.cells,k)&&(d.v===2||d.cells[k])){cell.dataset.tp='1';var _dc=(d.codes&&d.codes[k])||'';if(d.cells[k]!==(cell.dataset.v||'')||_dc!==(cell.dataset.c||''))_ssApplyCellValue(cell,d.cells[k],_dc);}});try{_ssRecalc();}catch(e){}}if(netc&&d.net){Object.keys(d.net).forEach(function(id){var c=document.querySelector('.ssn-c[data-nk="'+id+'"]');var t=document.querySelector('.ssn-t[data-nk="'+id+'"]');var dv=d.net[id]||{};if(_ssEditOn()){if(c&&dv.c!=null)c.value=dv.c;if(t&&dv.t!=null)t.value=dv.t;}else{if(c&&dv.c!=null&&dv.c!==''&&(''+(c.value||''))===''){c.value=dv.c;}if(t&&dv.t!=null&&dv.t!==''&&(''+(t.value||''))===''){t.value=dv.t;}}if(c&&typeof _ssNetCalc==='function'){try{_ssNetCalc(c);}catch(e){}}});}}catch(e){}}
document.addEventListener('input',function(ev){try{var el=ev.target;if(el&&el.classList&&(el.classList.contains('ssn-c')||el.classList.contains('ssn-t')))_ssSaveShadowDraft();}catch(e){}},true);
// the pick sheet (same panel and chips as the 1:1 recording, js/81 look): one tap chooses and closes. Look + the box value only, nothing saves here.
function _ssChip(label,cls){return '<button type="button" class="pk-chip '+cls+'" onclick="_ssSheetPick(\''+label+'\')">'+esc(label)+'</button>';}
function _ssPick(btn){
  var cell=btn&&btn.parentNode;if(!cell)return;
  window._ssSheetCell=cell;
  var rt=cell.dataset.k==='r',lo=+cell.dataset.lo,hi=+cell.dataset.hi,title=cell.dataset.title||'Choose';
  var host=document.getElementById('pk-sheet');
  if(!host){host=document.createElement('div');host.id='pk-sheet';document.body.appendChild(host);}
  var clr='<button type="button" class="pk-chip clr" onclick="_ssSheetPick(\'\')">Clear</button>',body;
  if(rt){
    var nums=[];for(var n=lo;n<=hi;n++)nums.push(String(n));
    body='<div class="pk-sl">Rating</div><div class="pk-sg c'+Math.min(nums.length,5)+'">'+nums.map(function(x){return _ssChip(x,'');}).join('')+'</div>'
      +(cell.dataset.key?'<div class="pk-keyn" style="margin-top:8px">'+esc(cell.dataset.key)+'</div>':'')
      +'<div class="pk-sg" style="margin-top:8px;grid-template-columns:1fr">'+_ssChip('N/A','bN')+'</div>'+clr;
  } else {
    body='<div class="pk-sl">Result</div><div class="pk-sg c4">'+['C','I','NR','N/A'].map(function(x){return _ssChip(x,_pkCls(x));}).join('')+'</div>'
      +'<div class="pk-sl" style="margin-top:10px">Prompt used</div><div class="pk-sg c5">'+_pkCodes().map(function(x){return _ssChip(x,'bP');}).join('')+'</div>'+clr;
  }
  _pkCur={key:'',slot:'ss'}; // so the Escape key closes it too
  host.className='unlock-exempt on';
  host.innerHTML='<div class="pk-bk" onclick="_ssSheetClose()"></div><div class="pk-pan" role="dialog" aria-label="'+esc(title)+'"><div class="pk-pt"><span>'+esc(title)+'</span><button type="button" class="pk-x" onclick="_ssSheetClose()" aria-label="Close">'+ic('x',18)+'</button></div>'+body+'</div>';
}
function _ssSheetClose(){window._ssSheetCell=null;if(typeof _pkClose==='function')_pkClose();}
function _ssSheetPick(pv){
  var cell=window._ssSheetCell;window._ssSheetCell=null;
  if(typeof _pkClose==='function')_pkClose();
  if(!cell||!document.body.contains(cell))return;
  var st=_ssPickToStore(pv);
  cell.dataset.tp='1';
  _ssApplyCellValue(cell,st.v,st.c);_ssRecalc();_ssSaveShadowDraft();
}
function _ssDayTxt(vals,rt,hi){
  if(rt){var sm=0,n=0;vals.forEach(function(v){if(/^\d+$/.test(v||'')){sm+=+v;n++;}});return n?(Math.round(sm/n*10)/10)+' / '+hi:'–';}
  var cn=0,op=0;vals.forEach(function(v){if(v==='C'){cn++;op++;}else if(v==='P'||v==='-')op++;});return op?Math.round(cn/op*100)+'%':'–';
}
function _ssRecalc(){var by={},kind={},hi={};document.querySelectorAll('#ss-grid .ss-cell').forEach(function(b){var t=b.dataset.t;if(!by[t]){by[t]=[];kind[t]=b.dataset.k==='r';hi[t]=b.dataset.hi;}by[t].push(b.dataset.v||'');});document.querySelectorAll('.ss-pct').forEach(function(el){el.textContent=by[el.dataset.t]?_ssDayTxt(by[el.dataset.t],kind[el.dataset.t],hi[el.dataset.t]):'–';});}
function _ssPct(cells,t,periods){var vals=periods.map(function(pp){return cells[t.id+'_'+pp.id]||'';});return _ssDayTxt(vals,_ssIsRt(t),_ssScale(t).max);}
function _ssSetDate(v){if(v){_ssDate=v;render();}}
function _ssSetViewDate(v){_ssViewDate=v||'';render();}
function _ssSlotTime(el){if(!_ssCanSetup())return;var ss=_ssGet();var s=(ss.slots||[]).find(function(x){return x.id===el.dataset.id;});if(s){s.time=el.value.trim();_ssSave();}}
function _ssGridSet(el){if(!_ssCanSetup())return;var ss=_ssGet();var d=el.dataset.day,sid=el.dataset.slot;if(!ss.grid[d])ss.grid[d]={};ss.grid[d][sid]=el.value.trim();_ssSave();}
function _ssSlotAdd(){if(!_ssCanSetup())return;var ss=_ssGet();ss.slots.push({id:uid(),time:''});_ssSave();render();}
function _ssSlotDel(btn){if(!_ssCanSetup())return;var ss=_ssGet();var sid=btn.dataset.id;ss.slots=(ss.slots||[]).filter(function(x){return x.id!==sid;});_SS_DAYS.forEach(function(d){if(ss.grid[d])delete ss.grid[d][sid];});_ssSave();render();}
var _ssTgtEditId='';var _ssNetEditId='';
function _ssTopOpts(lo,cur){var a=lo===0?[1,2,3,4]:[2,3,4,5];return a.map(function(x){return '<option value="'+x+'"'+(x===cur?' selected':'')+'>'+x+'</option>';}).join('');}
function _ssTypeChg(){var sl=document.getElementById('sst-type'),b=document.getElementById('sst-rt');if(sl&&b)b.style.display=sl.value==='rating'?'block':'none';_ssLabRows();}
function _ssStartChg(){var lo=+document.getElementById('sst-lo').value,hi=document.getElementById('sst-hi');var cur=+hi.value;var mn=lo===0?1:2,mx=lo===0?4:5;hi.innerHTML=_ssTopOpts(lo,Math.min(Math.max(cur,mn),mx));_ssLabRows();}
function _ssLabRows(){var el=document.getElementById('sst-labs');if(!el)return;var loE=document.getElementById('sst-lo'),hiE=document.getElementById('sst-hi');if(!loE||!hiE)return;var lo=+loE.value,hi=+hiE.value;var keep={};el.querySelectorAll('.sst-lab').forEach(function(i){keep[i.dataset.v]=i.value;});var h='';for(var v=lo;v<=hi;v++){var val=keep[v]!=null?keep[v]:((window._ssLabInit||{})[v]||'');h+='<div style="display:flex;gap:8px;align-items:center;margin-top:4px"><span style="width:20px;text-align:center;font-weight:700">'+v+'</span><input class="sst-lab" data-v="'+v+'" type="text" maxlength="60" value="'+esc(val)+'" placeholder="'+(v===0?'Required: what does 0 mean?':'Label (optional)')+'" style="flex:1"></div>';}el.innerHTML=h;}
function _ssTargetModal(id){
  if(!_ssCanSetup()){toast('Only admin/supervisor can edit setup.');return;}
  _ssTgtEditId=id||'';var ss=_ssGet();var t=id?(ss.targets||[]).find(function(x){return x.id===id;}):null;t=t||{};
  var rt=_ssIsRt(t),sc=_ssScale(t);window._ssLabInit=sc.labels||{};
  var typ=id?'<div style="margin-top:8px;font-size:.84rem;color:#4b5563">Type: <strong>'+(rt?'Rating':'First trial')+'</strong> <span style="color:#94a0ae">(fixed once created)</span></div>':'<label style="margin-top:8px">Type<select id="sst-type" onchange="_ssTypeChg()"><option value="ft">First trial (C / P / −)</option><option value="rating">Rating</option></select></label>';
  var scaleRow=id?('<div style="font-size:.84rem;color:#4b5563">Scale: <strong>'+sc.min+'–'+sc.max+'</strong> <span style="color:#94a0ae">(fixed once created; you can still change the labels)</span></div><input type="hidden" id="sst-lo" value="'+sc.min+'"><input type="hidden" id="sst-hi" value="'+sc.max+'">'):('<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center"><label style="margin:0;display:flex;align-items:center;gap:6px">Starts at <select id="sst-lo" onchange="_ssStartChg()" style="width:auto"><option value="1">1</option><option value="0">0</option></select></label><label style="margin:0;display:flex;align-items:center;gap:6px">Top number <select id="sst-hi" onchange="_ssLabRows()" style="width:auto">'+_ssTopOpts(1,5)+'</select></label></div>');
  var rtBox='<div id="sst-rt" style="display:'+(rt?'block':'none')+';margin-top:8px">'+scaleRow+'<div style="font-size:.76rem;color:#8a6410;background:#fff4d6;border-radius:8px;padding:7px 10px;margin:8px 0;line-height:1.5">Blank = not recorded. N/A = not observed. Start at 0 only when 0 is a real result: its label is then required. Summaries treat a higher number as better.</div><div style="font-size:.78rem;color:var(--muted)">Label for each number (shown under the grid)</div><div id="sst-labs"></div></div>';
  modal('<h3 style="margin-bottom:10px">'+(id?'Edit':'Add')+' school target</h3><label>Target name<input id="sst-n" type="text" value="'+esc(t.name||'')+'"></label>'+typ+rtBox+'<label style="margin-top:8px">SD (optional)<textarea id="sst-sd" rows="2">'+esc(t.sd||'')+'</textarea></label><label style="margin-top:8px">R (optional)<textarea id="sst-r" rows="2">'+esc(t.r||'')+'</textarea></label><div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" onclick="_ssSaveTarget()">'+(id?'Save':'Add')+'</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>',{tall:true});
  _ssLabRows();
}
function _ssSaveTarget(){
  if(!_ssCanSetup())return;var ss=_ssGet();var nm=((document.getElementById('sst-n')||{}).value||'').trim();if(!nm){toast('Enter a name');return;}
  var sd=((document.getElementById('sst-sd')||{}).value||'').trim();var r=((document.getElementById('sst-r')||{}).value||'').trim();
  var ex=_ssTgtEditId?(ss.targets||[]).find(function(x){return x.id===_ssTgtEditId;}):null;
  if(_ssTgtEditId&&!ex){closeModal();toast('That target no longer exists.','error');return;}
  var rt=ex?_ssIsRt(ex):((document.getElementById('sst-type')||{}).value==='rating');
  var labels={},lo=1,hi=5;
  if(rt){
    lo=+((document.getElementById('sst-lo')||{}).value);hi=+((document.getElementById('sst-hi')||{}).value);
    if(lo!==0)lo=1;if(!(hi>lo))hi=lo+1;if(hi-lo>4)hi=lo+4;
    document.querySelectorAll('#sst-labs .sst-lab').forEach(function(i){var x=(i.value||'').trim();if(x)labels[i.dataset.v]=x;});
    if(lo===0&&!labels['0']){toast('Add a label for 0 so everyone knows what it means.','error');return;}
  }
  if(ex){ex.name=nm;ex.sd=sd;ex.r=r;if(rt)ex.scale={min:lo,max:hi,labels:labels};}
  else{var nt={id:uid(),name:nm,sd:sd,r:r,status:'active',addedDate:_workDate(),addedKind:_workKind()};if(rt){nt.kind='rating';nt.scale={min:lo,max:hi,labels:labels};}ss.targets.push(nt);}
  _ssTgtEditId='';_ssSave();closeModal();render();
}
function _ssSetTargetStatus(btn){if(!_ssCanSetup())return;var ss=_ssGet();var t=(ss.targets||[]).find(function(x){return x.id===btn.dataset.id;});if(t){_ssStampStatus(t,btn.dataset.st);t.status=btn.dataset.st;}_ssSave();render();}
function _ssTargetDel(btn){if(!_ssCanSetup())return;var ss=_ssGet();ss.targets=(ss.targets||[]).filter(function(t){return t.id!==btn.dataset.id;});_ssSave();render();}
function _ssNetModal(id){if(!_ssCanSetup()){toast('Only admin/supervisor can edit setup.');return;}_ssNetEditId=id||'';var ss=_ssGet();var n=id?(ss.net||[]).find(function(x){return x.id===id;}):null;n=n||{};modal('<h3 style="margin-bottom:10px">'+(id?'Edit':'Add')+' NET target (% correct)</h3><label>Target name<input id="ssnt-n" type="text" value="'+esc(n.name||'')+'"></label><label style="margin-top:8px">SD<textarea id="ssnt-sd" rows="2">'+esc(n.sd||'')+'</textarea></label><label style="margin-top:8px">R<textarea id="ssnt-r" rows="2">'+esc(n.r||'')+'</textarea></label><div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" onclick="_ssSaveNet()">'+(id?'Save':'Add')+'</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');}
function _ssSaveNet(){if(!_ssCanSetup())return;var ss=_ssGet();var nm=((document.getElementById('ssnt-n')||{}).value||'').trim();if(!nm){toast('Enter a name');return;}var sd=((document.getElementById('ssnt-sd')||{}).value||'').trim();var r=((document.getElementById('ssnt-r')||{}).value||'').trim();if(_ssNetEditId){var n=(ss.net||[]).find(function(x){return x.id===_ssNetEditId;});if(n){n.name=nm;n.sd=sd;n.r=r;}}else{ss.net.push({id:uid(),name:nm,sd:sd,r:r,status:'active',addedDate:_workDate(),addedKind:_workKind()});}_ssNetEditId='';_ssSave();closeModal();render();}
function _ssSetNetStatus(btn){if(!_ssCanSetup())return;var ss=_ssGet();var n=(ss.net||[]).find(function(x){return x.id===btn.dataset.id;});if(n){_ssStampStatus(n,btn.dataset.st);n.status=btn.dataset.st;}_ssSave();render();}
function _ssNetDel(btn){if(!_ssCanSetup())return;var ss=_ssGet();ss.net=(ss.net||[]).filter(function(x){return x.id!==btn.dataset.id;});_ssSave();render();}
// v-EB: NET card pieces. A finished point (read only) and one editable point (Correct / Total = %).
function _ssNetPill(p){return '<div style="font-size:.82rem;color:#374151;margin:3px 0"><span style="font-weight:700;color:#1f8ec4;background:#eef6fb;border:1px solid #cfe6f5;border-radius:999px;padding:2px 11px">'+p.pct+'% correct</span> <span style="color:#6b7280;margin-left:4px">'+p.c+' of '+p.t+(p.tx?' \u00b7 '+esc((''+p.tx).split(' ')[0]):'')+'</span></div>';}
function _ssNetBox(nid,sid,p,label){var k=nid+(sid?'|'+sid:'');var a=' data-id="'+nid+'" data-sid="'+esc(sid)+'" data-nk="'+esc(k)+'" type="number" min="0" oninput="_ssNetCalc(this)" style="width:64px"';
  return '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0">'+(label?'<span style="font-size:.74rem;color:#6b7280;min-width:56px">'+esc(label)+'</span>':'')+'<label style="font-size:.78rem;margin:0;display:inline-flex;align-items:center;gap:5px">Correct <input class="ssn-c"'+a+' value="'+(p&&p.c!=null?p.c:'')+'"></label><span style="color:#c0c7ce">/</span><label style="font-size:.78rem;margin:0;display:inline-flex;align-items:center;gap:5px">Total <input class="ssn-t"'+a+' value="'+(p&&p.t!=null?p.t:'')+'"></label><span style="margin-left:auto;font-size:.85rem;font-weight:700;color:#1f8ec4;background:#eef6fb;border:1px solid #cfe6f5;border-radius:999px;padding:3px 12px;white-space:nowrap">= <span id="ssn-p-'+esc(k)+'">'+(p&&p.pct!=null?p.pct+'%':'\u2013')+'</span></span></div>';}
function _ssNetCalc(el){var id=el.dataset.nk||el.dataset.id;var c=parseFloat((document.querySelector('.ssn-c[data-nk="'+id+'"]')||{}).value);var t=parseFloat((document.querySelector('.ssn-t[data-nk="'+id+'"]')||{}).value);var p=document.getElementById('ssn-p-'+id);if(!p)return;if(t>0&&c>=0){if(c>t)c=t;p.textContent=Math.round(c/t*100)+'%';}else{p.textContent='–';}}
function _ssSaveEntry(){if(!_ssCanRecord()){toast('Start a session on this case to record school shadow data.');return;}if(!requireActiveSession())return;var ss=_ssGet();var _g=_ssGridCollect(),cells=_g.cells;var _o={tx:currentUser.name,cells:cells,ts:new Date().toISOString()};if(Object.keys(_g.codes).length)_o.codes=_g.codes;ss.log[_ssDate]=_ssWithTx(ss.log[_ssDate],_o);_ssSave();toast('Day saved ✓');render();}
function _ssSaveNetDay(){if(!_ssCanRecord()){toast('Start a session on this case to record school shadow data.');return;}if(!requireActiveSession())return;var ss=_ssGet();var day={};(ss.net||[]).forEach(function(nt){var c=parseFloat((document.querySelector('.ssn-c[data-id="'+nt.id+'"]')||{}).value);var t=parseFloat((document.querySelector('.ssn-t[data-id="'+nt.id+'"]')||{}).value);if(t>0&&c>=0){if(c>t)c=t;day[nt.id]={c:c,t:t,pct:Math.round(c/t*100)};}});ss.netLog[_ssDate]=_ssWithTx(ss.netLog[_ssDate],{tx:currentUser.name,data:day,ts:new Date().toISOString()});_ssSave();toast('NET saved ✓');render();}
function _ssCanRecord(){
  var r=currentUser.role;
  if(['junior','senior'].includes(r))return true;
  if(r==='qcd')return !isViewOnly();
  // v-CR: a supervisor/director can record like a therapist, but only inside their own as-therapist session on this case and only where the case is not view-only (own case, or a cover day)
  if(['supervisor','director'].includes(r)){var s=getSessState();return !!(s&&s.started&&s.clientId===selectedClientId&&!isViewOnly());}
  return false;
}
function _ssCaptureAll(){
  // v-DB: a day with no boxes tapped / no NET numbers is NOT written (it could replace a day already saved).
  // Returns false when nothing was written, otherwise the save (a promise: true = database confirmed).
  if(!_ssCanRecord())return false;
  if(_ssEditOn())return false; // v-DL: a past School day being edited is saved only by its own Save changes button
  var ss=_ssGet();var changed=false;
  if(document.getElementById('ss-grid')){var _g=_ssGridCollect(),cells=_g.cells;if(Object.keys(cells).length){var _o={tx:currentUser.name,cells:cells,ts:new Date().toISOString()};if(Object.keys(_g.codes).length)_o.codes=_g.codes;ss.log[_ssDate]=_ssWithTx(ss.log[_ssDate],_o);changed=true;}}
  if(document.querySelector('.ssn-c')){ // v-EB: only THIS session's NET point is written; points of other sessions are never touched
    var sid=_ssSessId(),me=currentUser.name,now=new Date().toISOString(),e=ss.netLog[_ssDate]?JSON.parse(JSON.stringify(ss.netLog[_ssDate])):{tx:me,ts:now,data:{}},nch=false;
    (ss.net||[]).forEach(function(nt){
      var cEl=document.querySelector('.ssn-c[data-id="'+nt.id+'"]'),tEl=document.querySelector('.ssn-t[data-id="'+nt.id+'"]');if(!cEl)return;
      var cv=(''+(cEl.value||'')).trim(),tv=tEl?(''+(tEl.value||'')).trim():'',c=parseFloat(cv),t=parseFloat(tv);
      if(t>0&&c>=0){_ssNetPut(e,nt.id,sid,me,now,c,t);nch=true;}
      else if(cv===''&&tv===''&&_ssNetDrop(e,nt.id,sid))nch=true; // this session cleared its own point
    });
    if(nch){e.tx=me;e.ts=now;ss.netLog[_ssDate]=_ssWithTx(ss.netLog[_ssDate],e);changed=true;}
  }
  if(changed)return _ssSave();
  return false;
}
// v-DB: a NET target with "Correct" typed but no "Total" (its % cannot be worked out)
function _ssNetMissingTotal(){var miss=false;document.querySelectorAll('.ssn-c').forEach(function(cel){var id=cel.dataset.nk||cel.dataset.id;var cv=(cel.value||'').trim();var tEl=document.querySelector('.ssn-t[data-nk="'+id+'"]');var tv=tEl?(''+tEl.value).trim():'';if(cv!==''&&(tv===''||parseFloat(tv)<=0))miss=true;});return miss;}
// v-DB: this device's unsaved-taps copy is removed only after the database confirmed the save, and only if
// nothing was tapped in the meantime (the copy still equals what was saved).
function _ssDraftSnap(){var k=_ssDraftKey(),v=null;try{v=localStorage.getItem(k);}catch(e){}return {k:k,v:v};}
function _ssClearDraftIfSaved(sn){try{if(!sn||sn.v===null)return;if(localStorage.getItem(sn.k)===sn.v)localStorage.removeItem(sn.k);}catch(e){}}
// ── v-DL: edit a past School day (grid boxes + NET numbers) on the School Shadow tab ──
// Same people as the ✏ on the Program Checklist: supervisors/directors on any day (not view-only, not a limited
// cover day); a therapist on a day they recorded. Never while a session runs on this device (End & Save reads
// this screen). Only the boxes/NET rows shown are changed; everything else saved for that day is kept.
// Unsaved edit taps are kept on the device under their own key (care_ss_edit:), never the live session's key.
function _ssEditKey(cid,d){return 'care_ss_edit:'+(cid||'')+':'+(d||'');}
function _ssEditOn(){var s=getSessState();return !!(_ssEditDay&&_ssEditDay.cid===selectedClientId&&_ssEditDay.date===_ssDate&&!(s&&s.started));}
function _ssDayHasData(d){var ss=_ssGet();var cl=(((ss.log||{})[d])||{}).cells||{},dt=(((ss.netLog||{})[d])||{}).data||{};return Object.keys(cl).some(function(k){return !!cl[k];})||Object.keys(dt).length>0;}
function _ssDayOwn(d){var ss=_ssGet();var me=currentUser||{};var lg=(ss.log||{})[d]||{},nl=(ss.netLog||{})[d]||{};if(me.name&&(_ssTxs(lg).indexOf(me.name)>=0||_ssTxs(nl).indexOf(me.name)>=0))return true;return (DB.sessions||[]).some(function(s){return s.clientId===selectedClientId&&s.date===d&&_sessIsSchool(s)&&(s.txId||'')===(me.id||'');});}
function _ssCanEditDay(d){var r=currentUser&&currentUser.role;if(isViewOnly())return false;if(['supervisor','director'].includes(r))return !_coverSupLimited();if(['junior','senior'].includes(r))return _ssDayOwn(d);return false;}
// ✏ on a School checklist day: open that day's Edit School day window (hours, School BIP logs, notes)
function _ssEditDayOpen(d){
  var list=(DB.sessions||[]).filter(function(s){return s.clientId===selectedClientId&&s.date===d&&_sessIsSchool(s);});
  if(list.length===1){_doEditSession(list[0]);return;}
  if(!list.length){_ssGridEditGo(d);return;}
  modal('<div><h3 style="margin-bottom:4px">'+ic('pencil',16)+' Edit School day — '+esc(fmtDateShort(d))+'</h3><p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">More than one School Shadow session was saved on this day. Choose one to edit its hours, School BIP logs and notes.</p>'
    +list.map(function(s){return '<div style="display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px"><div style="flex:1;font-size:.85rem"><b>'+esc(s.txName||'Unknown TX')+'</b>'+(s.sessTime?' · '+esc(String(s.sessTime))+'h':'')+'</div><button class="btn btn-sm btn-outline" onclick="closeModal();setTimeout(function(){_editSessById(\''+s.id+'\');},80)">Select</button></div>';}).join('')
    +(_ssDayHasData(d)?'<button class="btn btn-sm btn-outline" style="margin-top:4px" onclick="_ssGridEditGo(\''+d+'\')">'+ic('pencil',14)+' Edit grid &amp; NET for this day</button>':'')
    +'<div style="margin-top:12px;text-align:right"><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _ssGridEditGo(d){
  var s=getSessState();
  if(s&&s.started){modal('<div style="text-align:center;padding:10px"><div style="margin-bottom:10px;color:#c98a12">'+ic('alert-triangle',34)+'</div><h3 style="margin-bottom:8px">A session is running</h3><p style="color:var(--muted);margin-bottom:16px">End &amp; Save (or cancel) the session that is running on this device first, then edit past School days.</p><button class="btn btn-primary" onclick="closeModal()">OK</button></div>');return;}
  if(!_ssCanEditDay(d)){toast('You can edit School days you recorded. Ask a supervisor to change other days.','error',5000);return;}
  if(!_ssDayHasData(d)){toast('No School grid boxes or NET numbers were saved on this day.','error',5000);return;}
  closeModal();
  _ssEditDay={cid:selectedClientId,date:d};_ssViewDate=d;
  if(selectedTab!=='schoolshadow')setTab('schoolshadow');else render();
  setTimeout(function(){var el=document.getElementById('ss-daylog');if(el&&el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'start'});},150);
}
function _ssEditBtns(){return '<div class="no-print ss-edit-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn btn-primary" onclick="_ssSaveDayEdit()">'+ic('device-floppy',15)+' Save changes</button><button type="button" class="btn btn-outline" onclick="_ssEditCancel()">Cancel</button></div>';}
function _ssEditCancel(force){
  if(!_ssEditDay){render();return;}
  var k=_ssEditKey(_ssEditDay.cid,_ssEditDay.date),has=null;try{has=localStorage.getItem(k);}catch(e){}
  if(has&&!force){modal('<div style="text-align:center;padding:10px"><h3 style="margin-bottom:8px">Discard your changes?</h3><p style="color:var(--muted);margin-bottom:16px">The boxes and NET numbers you changed for this day will not be saved.</p><div style="display:flex;gap:8px;justify-content:center"><button class="btn btn-outline" onclick="closeModal()">Keep editing</button><button class="btn btn-primary" style="background:#a3392b;border-color:#a3392b" onclick="closeModal();_ssEditCancel(true)">Discard changes</button></div></div>');return;}
  try{localStorage.removeItem(k);}catch(e){}
  _ssEditDay=null;render();
}
var _ssEditBusy=false;
async function _ssSaveDayEdit(){
  if(_ssEditBusy)return;
  if(!_ssEditOn()){toast('Nothing to save.','error');return;}
  var d=_ssEditDay.date,cid=_ssEditDay.cid;
  if(!_ssCanEditDay(d)){toast('You can edit School days you recorded. Ask a supervisor to change other days.','error',5000);return;}
  if(_ssNetMissingTotal()){modal('<div style="text-align:center;padding:10px"><div style="margin-bottom:10px;color:#c98a12">'+ic('alert-triangle',34)+'</div><h3 style="margin-bottom:8px">NET total missing</h3><p style="color:var(--muted);margin-bottom:16px">A NET target has <strong>Correct</strong> but no <strong>Total</strong>, so its % can’t be saved.<br>Add the Total (or clear the Correct box), then press Save changes again.</p><button class="btn btn-primary" onclick="closeModal()">OK</button></div>');return;}
  var ss=_ssGet();if(!ss.log)ss.log={};if(!ss.netLog)ss.netLog={};
  var now=new Date().toISOString(),me=currentUser.name;
  var oldL=ss.log[d]||null,oldN=ss.netLog[d]||null;
  // start from everything saved for the day, then change only the boxes / NET rows on screen
  var cells=Object.assign({},(oldL&&oldL.cells)||{}),codes=Object.assign({},(oldL&&oldL.codes)||{}); // v-EO: boxes AND their NR / prompt tags
  document.querySelectorAll('#ss-grid .ss-cell').forEach(function(b){var k=b.dataset.t+'_'+b.dataset.p;if(b.dataset.v){cells[k]=b.dataset.v;if(_ssCodeOk(b.dataset.v,b.dataset.c))codes[k]=b.dataset.c;else delete codes[k];}else{delete cells[k];delete codes[k];}});
  // v-EB: NET is one point per session. Each row on screen is ONE point (data-sid); a row with sid 'new' adds a point; other
  // sessions' points and targets that are not on screen stay exactly as saved.
  var eN=oldN?JSON.parse(JSON.stringify(oldN)):{tx:me,ts:now,data:{}},W={},dirty={};
  document.querySelectorAll('.ssn-c').forEach(function(cel){
    var id=cel.dataset.id,sid=cel.dataset.sid||'',tEl=document.querySelector('.ssn-t[data-nk="'+(cel.dataset.nk||id)+'"]');
    var cv=(''+(cel.value||'')).trim(),tv=tEl?(''+(tEl.value||'')).trim():'',c=parseFloat(cv),t=parseFloat(tv);
    if(!W[id])W[id]=_ssNetPts(eN,id);
    var arr=W[id];
    if(sid==='new'){if(t>0&&c>=0){if(c>t)c=t;arr.push({sid:uid(),tx:me,ts:now,c:c,t:t,pct:Math.round(c/t*100)});dirty[id]=1;}return;}
    var i=-1;arr.forEach(function(p,ix){if((p.sid||'')===sid)i=ix;});
    if(i<0)return;
    if(cv===''&&tv===''){arr.splice(i,1);dirty[id]=1;return;}
    if(t>0&&c>=0){if(c>t)c=t;var p0=arr[i];if(p0.c!==c||p0.t!==t){arr[i]=Object.assign({},p0,{c:c,t:t,pct:Math.round(c/t*100)});dirty[id]=1;}}
  });
  Object.keys(dirty).forEach(function(id){_ssNetSet(eN,id,W[id].sort(function(x,y){return (x.ts||'').localeCompare(y.ts||'');}));});
  var data=eN.data||{};
  var J=JSON.stringify;
  var cellsCh=J(cells)!==J((oldL&&oldL.cells)||{})||J(codes)!==J((oldL&&oldL.codes)||{}),netCh=J(data)!==J((oldN&&oldN.data)||{});
  if(!cellsCh&&!netCh){try{localStorage.removeItem(_ssEditKey(cid,d));}catch(e){}_ssEditDay=null;toast('No changes to save.');render();return;}
  // keep who recorded the day; add who edited it
  if(cellsCh){var _nd=Object.assign({},oldL||{tx:me,ts:now},{cells:cells,edBy:me,edAt:now});if(Object.keys(codes).length)_nd.codes=codes;else delete _nd.codes;ss.log[d]=_nd;}
  if(netCh)ss.netLog[d]=Object.assign({},oldN||{tx:me,ts:now},{data:data,edBy:me,edAt:now});
  _ssEditBusy=true;showSaveStatus('saving','Saving School day...');
  var ok=false;try{ok=await _ssSave();}catch(e){ok=false;}
  _ssEditBusy=false;
  if(ok!==true){
    // not confirmed: put the day back as it was (so a later save can't send a change nobody confirmed);
    // the changed boxes stay on screen and on this device, so pressing Save changes again sends them
    if(cellsCh){if(oldL)ss.log[d]=oldL;else delete ss.log[d];}
    if(netCh){if(oldN)ss.netLog[d]=oldN;else delete ss.netLog[d];}
    toast('⚠ Not saved — your changes are still here. Check the connection and press Save changes again.','error',7000);
    return;
  }
  try{localStorage.removeItem(_ssEditKey(cid,d));}catch(e){}
  _ssEditDay=null;toast('School day updated ✓','success');render();
}
// ── v-DM: Delete a School day (🗑 on the School checklist) ──
// Removes that day's School Shadow session(s) with their own School BIP logs and ABC entries (_delSessCore, the same
// scoped delete as a 1:1 session), THEN the day's grid boxes and NET numbers. Sessions go first so that, if anything
// fails, the day is still on the checklist and 🗑 can be pressed again. Team notes and observation notes are kept.
// Who: supervisor/director (not view-only, not a limited cover day) any day; junior/senior only a day that is all theirs.
function _ssDaySessions(d){return (DB.sessions||[]).filter(function(s){return s.clientId===selectedClientId&&s.date===d&&_sessIsSchool(s);});}
function _ssCanDeleteDay(d){
  var r=currentUser&&currentUser.role;if(isViewOnly())return false;
  if(['supervisor','director'].includes(r))return !_coverSupLimited();
  if(!['junior','senior'].includes(r))return false;
  var me=currentUser||{},ss=_ssGet(),lg=(ss.log||{})[d]||{},nl=(ss.netLog||{})[d]||{},list=_ssDaySessions(d);
  if(_ssTxs(lg).concat(_ssTxs(nl)).some(function(n){return n!==me.name;}))return false; // v-DS: a day another therapist also recorded -> supervisor only
  if(list.some(function(s){return (s.txId||'')!==(me.id||'');}))return false;
  return list.length>0||!!(lg.tx||nl.tx);
}
function _ssDeleteDay(d){
  var s=getSessState();
  if(s&&s.started){modal('<div style="text-align:center;padding:10px"><div style="font-size:2rem;margin-bottom:10px">\u26a0\ufe0f</div><h3 style="margin-bottom:8px">A session is running</h3><p style="color:var(--muted);margin-bottom:16px">End &amp; Save (or cancel) the session that is running on this device first, then delete School days.</p><button class="btn btn-primary" onclick="closeModal()">OK</button></div>');return;}
  if(!_ssCanDeleteDay(d)){toast('You can delete only your own School days. Ask a supervisor.','error',5000);return;}
  var list=_ssDaySessions(d),grid=_ssDayHasData(d);
  var _m=function(sess,x){return x.clientId===sess.clientId&&x.date===sess.date&&(x.txId||'')===(sess.txId||'')&&(x.setting||'therapy')===(sess.setting||'therapy');};
  var nB=0,nA=0;list.forEach(function(sess){nB+=(DB.behaviors||[]).filter(function(x){return _m(sess,x);}).length;nA+=(DB.abcData||[]).filter(function(x){return _m(sess,x);}).length;});
  var names=Array.from(new Set(list.map(function(x){return x.txName||'';}).concat(_ssTxs((_ssGet().log||{})[d])).filter(Boolean)));
  var what=[];if(grid)what.push('the School grid boxes and NET numbers of this day');if(list.length)what.push(list.length+' School Shadow session'+(list.length>1?'s':'')+' (hours and session notes)');if(nB)what.push(nB+' School BIP log'+(nB>1?'s':''));if(nA)what.push(nA+' ABC entr'+(nA>1?'ies':'y'));
  if(!what.length){toast('Nothing is saved for this day.','error');return;}
  var head='<div style="max-width:460px"><h3 style="margin-bottom:6px;color:#a3392b">'+ic('trash',18)+' Delete School day</h3><p style="font-size:.85rem;color:var(--muted);margin-bottom:6px">'+esc(fmtDateShort(d))+(names.length?' \u00b7 '+esc(names.join(', ')):'')+'</p><p style="font-size:.83rem;margin-bottom:6px">This removes '+what.join(', ')+'.</p><p style="font-size:.8rem;color:var(--muted);margin-bottom:10px">Team notes and observation notes are kept. 1:1 sessions on this date are not touched. <strong style="color:#a3392b">This cannot be undone.</strong></p>';
  var easy=!grid&&!nB&&!nA&&!list.some(_sessionHasData);
  if(easy){modal(head+'<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-danger" onclick="_ssReallyDeleteDay(\''+d+'\')">Delete</button></div></div>');return;}
  modal(head+'<label style="font-weight:600;font-size:.82rem;display:block;margin-bottom:4px">Type <strong>DELETE</strong> to confirm</label><input id="ssdel-confirm" type="text" autocomplete="off" style="width:100%" placeholder="DELETE"><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-danger" onclick="var i=document.getElementById(\'ssdel-confirm\');if(!i||i.value.trim().toUpperCase()!==\'DELETE\'){toast(\'Type DELETE to confirm.\');return;}_ssReallyDeleteDay(\''+d+'\')">Delete</button></div></div>');
}
var _ssDelBusy=false;
async function _ssReallyDeleteDay(d){
  if(_ssDelBusy)return;
  if(!_ssCanDeleteDay(d)){toast('You can delete only your own School days. Ask a supervisor.','error',5000);return;}
  var s=getSessState();if(s&&s.started){toast('End & Save (or cancel) the running session first.','error',5000);return;}
  _ssDelBusy=true;showSaveStatus('saving','Deleting School day...');
  try{
    var list=_ssDaySessions(d),nB=0,nA=0,left=0;
    for(var i=0;i<list.length;i++){
      var r=await _delSessCore(list[i]);
      if(!r){closeModal();toast('\u26a0 Could not delete this School day. '+(i?'Part of it was removed \u2014 press Delete again to finish.':'Nothing was changed.')+' Check your connection and try again.','error',8000);render();return;}
      nB+=r.nB;nA+=r.nA;left+=r.left;
    }
    var ss=_ssGet(),cid=selectedClientId;if(!ss.log)ss.log={};if(!ss.netLog)ss.netLog={};
    var oldL=ss.log[d],oldN=ss.netLog[d];
    if(oldL!==undefined||oldN!==undefined){
      delete ss.log[d];delete ss.netLog[d];
      var ok=false;try{ok=await _ssSave();}catch(e){ok=false;}
      if(ok!==true){
        if(oldL!==undefined)ss.log[d]=oldL;if(oldN!==undefined)ss.netLog[d]=oldN;
        closeModal();toast('\u26a0 The School grid of this day could not be removed (connection). '+(list.length?'Its session was deleted. ':'')+'Press Delete again to finish.','error',9000);render();return;
      }
    }
    try{localStorage.removeItem(_ssEditKey(cid,d));localStorage.removeItem('care_ss_draft:'+cid+':'+d);}catch(e){}
    if(_ssEditDay&&_ssEditDay.cid===cid&&_ssEditDay.date===d)_ssEditDay=null;
    if(_ssViewDate===d)_ssViewDate='';
    closeModal();
    if(left)toast('\u26a0 School day deleted, but '+left+' linked BIP/ABC record(s) could not be removed and remain saved. Please tell your supervisor.','error',9000);
    else toast('School day deleted \u2713'+(nB?' ('+nB+' BIP log'+(nB>1?'s':'')+' removed)':'')+(nA?' ('+nA+' ABC removed)':''),'success');
    render();
  }finally{_ssDelBusy=false;}
}
// v-DB: End & Save in a School Shadow session (called on the School Shadow tab by confirmEndSession)
var _ssEndBusy=false;
async function _ssEndAndSave(){
  if(_ssEndBusy)return;
  if(document.querySelector('.ssn-c')&&_ssNetMissingTotal()){
    modal('<div style="text-align:center;padding:10px"><div style="margin-bottom:10px;color:#c98a12">'+ic('alert-triangle',34)+'</div><h3 style="margin-bottom:8px">NET total missing</h3><p style="color:var(--muted);margin-bottom:16px">A NET target has <strong>Correct</strong> but no <strong>Total</strong>, so its % can’t be saved.<br>Add the Total (or clear the Correct box), then press End &amp; Save again.</p><button class="btn btn-primary" onclick="closeModal()">OK</button></div>');
    return;
  }
  _ssEndBusy=true;
  try{
    var sn=_ssDraftSnap();var p=false;
    try{p=_ssCaptureAll();}catch(e){console.warn('school shadow capture',e);p=false;}
    if(p){
      showSaveStatus('saving','Saving School Shadow...');
      var ok=false;try{ok=await p;}catch(e){ok=false;}
      if(ok!==true){
        // Not confirmed: keep the session open and keep the device copy, so nothing is lost.
        modal('<div style="text-align:center;padding:10px"><div style="margin-bottom:10px;color:#c98a12">'+ic('alert-triangle',34)+'</div><h3 style="margin-bottom:8px">School Shadow not saved yet</h3><p style="color:var(--muted);margin-bottom:16px">The boxes could not be saved (connection).<br><strong>Your taps are still here on this device.</strong><br>Check the connection, then press End &amp; Save again.</p><button class="btn btn-primary" onclick="closeModal()">OK</button></div>');
        return;
      }
      _ssClearDraftIfSaved(sn);
    }
    await saveSession();
  }finally{_ssEndBusy=false;}
}
async function _ssSaveAll(){
  if(!_ssCanRecord()){toast('Only therapists record school shadow data.');return;}
  if(!requireActiveSession())return;
  var miss=_ssNetMissingTotal();
  var sn=_ssDraftSnap();
  var p=_ssCaptureAll();
  if(!p){toast(miss?'Add “Total” for the NET target to record its %.':'Nothing to save yet — tap a box or type a NET number first.','error');return;}
  toast('Saving…');
  var ok=false;try{ok=await p;}catch(e){ok=false;}
  if(ok!==true){toast('⚠ Not saved — your taps are still on this device. Check the connection and press Save again.','error',6000);return;}
  _ssClearDraftIfSaved(sn);
  if(miss){toast('Saved. Add “Total” for the NET target to record its %.','error');render();return;}
  toast('Saved ✓');render();
}
function _ssAddNote(){if(!['admin','supervisor','director'].includes(currentUser.role)){toast('Only supervisors can add observation notes.');return;}var ss=_ssGet();var el=document.getElementById('ssn-note-in');var t=el?el.value.trim():'';if(!t){toast('Type a note first');return;}ss.notes.push({id:uid(),kind:_workKind(),date:_workDate(),author:currentUser.name,role:currentUser.role,text:t});_noteSaved(_ssSave());_clearFieldDraft('ssn-note-in');render();}
function _ssDelNote(btn){if(!['admin','supervisor','director'].includes(currentUser.role))return;var ss=_ssGet();ss.notes=(ss.notes||[]).filter(function(n){return n.id!==btn.dataset.id;});_ssSave();render();}
function _ssSetMonth(v){if(v){_ssOvFrom=v+'-01';_ssOvTo=v+'-31';render();}} // kept for old callers; the Overview now has From / To dates
function _ssSetOv(which,v){if(!v)return;if(which==='from')_ssOvFrom=v;else _ssOvTo=v;if(_ssOvFrom>_ssOvTo){if(which==='from')_ssOvTo=_ssOvFrom;else _ssOvFrom=_ssOvTo;}render();} // v-EO
function _ssPctOf(o){return o&&o.op?Math.round(o.c/o.op*100):0;}
function _ssBar(label,pct){
  var col=pct>=80?'#3b6d11':pct>=50?'#BA7517':'#A32D2D';
  var bg=pct>=80?'#C0DD97':pct>=50?'#FAC775':'#F09595';
  return '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:.8rem;margin-bottom:2px"><span>'+esc(label)+'</span><span style="font-weight:700;color:'+col+'">'+pct+'%</span></div><div style="height:8px;background:#eef1f4;border-radius:4px;overflow:hidden"><div style="height:8px;width:'+pct+'%;background:'+bg+';border-radius:4px"></div></div></div>';
}
// v-CX: rating targets — average rating overall / by subject / by time of day (a higher number is treated as better)
function _ssRtAgg(ss,t,inRange){
  var slotById={};(ss.slots||[]).forEach(function(x){slotById[x.id]=x;});
  var a={all:{s:0,n:0},subj:{},bucket:{Morning:{s:0,n:0},Lunch:{s:0,n:0},Afternoon:{s:0,n:0}},days:[]};
  Object.keys(ss.log||{}).sort().forEach(function(d){
    if(!inRange(d))return;var _tt=_ssTT(ss,d),grid=(_tt.grid&&_tt.grid[_ssWeekday(d)])||{},_sm=_tt===ss?slotById:_ssSlotMap(_tt);var cells=((ss.log[d]||{}).cells)||{};var ds=0,dn=0;
    Object.keys(cells).forEach(function(k){var v=cells[k];if(!/^\d+$/.test(v||''))return;var u=k.indexOf('_');if(u<0||k.slice(0,u)!==t.id)return;var sid=k.slice(u+1);var x=+v;
      var add=function(o){o.s+=x;o.n++;};add(a.all);ds+=x;dn++;
      var sj=grid[sid]||'';if(sj){if(!a.subj[sj])a.subj[sj]={s:0,n:0};add(a.subj[sj]);}
      var sl=_sm[sid];if(sl&&sl.time)add(a.bucket[_ssBucket(sl.time)]);});
    if(dn)a.days.push({date:d,y:Math.round(ds/dn*100)/100});
  });
  return a;
}
function _ssAvg(o){return o&&o.n?o.s/o.n:null;}
function _ssAvgTxt(x){return x==null?'–':String(Math.round(x*10)/10);}
function _ssRBar(label,avg,sc){var frac=sc.max>sc.min?Math.max(0,Math.min(1,(avg-sc.min)/(sc.max-sc.min))):0;return '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:.8rem;margin-bottom:2px"><span>'+esc(label)+'</span><span style="font-weight:700;color:#1b5f86">'+_ssAvgTxt(avg)+' / '+sc.max+'</span></div><div style="height:8px;background:#eef1f4;border-radius:4px;overflow:hidden"><div style="height:8px;width:'+Math.round(frac*100)+'%;background:#9ccbe6;border-radius:4px"></div></div></div>';}
function _ssRtBody(a,t,graphsOn,compact){
  var sc=_ssScale(t);
  var _rb=compact?_ssRRow:_ssRBar;
  var sRows=Object.keys(a.subj).sort(function(x,y){return _ssAvg(a.subj[y])-_ssAvg(a.subj[x]);}).map(function(n){return _rb(n,_ssAvg(a.subj[n]),sc);}).join('');
  var bRows=['Morning','Lunch','Afternoon'].filter(function(b){return a.bucket[b].n>0;}).map(function(b){return _rb(b,_ssAvg(a.bucket[b]),sc);}).join('');
  var lo=null,lv=1e9;Object.keys(a.subj).forEach(function(n){var x=_ssAvg(a.subj[n]);if(x<lv){lv=x;lo=n;}});
  var lb=null,lbv=1e9;['Morning','Lunch','Afternoon'].forEach(function(b){if(a.bucket[b].n>0){var x=_ssAvg(a.bucket[b]);if(x<lbv){lbv=x;lb=b;}}});
  var ticks=[];for(var v=sc.min;v<=sc.max;v++)ticks.push(v);
  var h='';
  if(graphsOn&&a.days.length)h+=_svgChart(a.days,{min:sc.min,max:sc.max,ticks:ticks,color:'#1b6f9e'});
  if((sRows||bRows)&&compact)h+=_ssMoStack(sRows,bRows);
  else if(sRows||bRows)h+='<div style="-webkit-print-color-adjust:exact;print-color-adjust:exact;display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:8px 0;page-break-inside:avoid"><div><div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:#94a0ae;margin-bottom:6px">By subject</div>'+(sRows||'<p style="color:#94a0ae">—</p>')+'</div><div><div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:#94a0ae;margin-bottom:6px">By time of day</div>'+(bRows||'<p style="color:#94a0ae">—</p>')+'</div></div>';
  if(lo||lb)h+='<p style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#faeeda;border:1px solid #FAC775;border-radius:6px;padding:4px 10px;color:#633806">Lowest: '+(lo?'<strong>'+esc(lo)+' ('+_ssAvgTxt(lv)+' / '+sc.max+')</strong>':'')+(lo&&lb?' &amp; ':'')+(lb?'<strong>'+lb+' ('+_ssAvgTxt(lbv)+' / '+sc.max+')</strong>':'')+'</p>';
  h+='<p style="font-size:.72rem;color:#6b7280;margin:4px 0 0">Scale: '+esc(_ssKeyTxt(t))+'</p>';
  return h;
}
function _ssRtBlock(ss,t,inRange,graphsOn){
  var sc=_ssScale(t),a=_ssRtAgg(ss,t,inRange);
  if(!a.all.n)return '<div style="margin:6px 0;font-size:.85rem"><strong>'+esc(t.name)+'</strong> — <span style="color:#6b7280">no data in range</span></div>';
  return '<div style="margin:8px 0"><div style="font-weight:600;font-size:.86rem;margin-bottom:3px">'+esc(t.name)+' <span style="color:#1f8ec4">— average '+_ssAvgTxt(_ssAvg(a.all))+' / '+sc.max+'</span></div>'+_ssRtBody(a,t,graphsOn)+'</div>';
}
function _ssReportSummary(ss,fromD,toD,graphsOn){
  if(!ss)return '';
  var targets=(ss.targets||[]).filter(function(t){return (t.status||'active')==='active';});
  var netAll=(ss.net||[]).filter(function(t){return (t.status||'active')==='active';});
  var slotById={};(ss.slots||[]).forEach(function(x){slotById[x.id]=x;});
  var inRange=function(d){return (!fromD||d>=fromD)&&(!toD||d<=toD);};
  var agg={};targets.forEach(function(t){agg[t.id]={overall:{c:0,op:0},subj:{}};});
  Object.keys(ss.log||{}).forEach(function(d){
    if(!inRange(d))return;
    var wd=_ssWeekday(d);var _tt=_ssTT(ss,d);var grid=(_tt.grid&&_tt.grid[wd])||{};var cells=(ss.log[d].cells)||{};
    Object.keys(cells).forEach(function(k){
      var v=cells[k];if(v!=='C'&&v!=='P'&&v!=='-')return;
      var u=k.indexOf('_');if(u<0)return;var tid=k.slice(0,u),sid=k.slice(u+1);
      var a=agg[tid];if(!a)return;
      var subj=grid[sid]||'';
      var inc=function(o){if(v==='C'){o.c++;o.op++;}else{o.op++;}};
      inc(a.overall);
      if(subj){if(!a.subj[subj])a.subj[subj]={c:0,op:0};inc(a.subj[subj]);}
    });
  });
  var ftHtml=targets.map(function(t){
    if(_ssIsRt(t))return '';
    var a=agg[t.id];
    if(!a||a.overall.op===0)return '<div style="margin:6px 0;font-size:.85rem"><strong>'+esc(t.name)+'</strong> \u2014 <span style="color:#6b7280">no data in range</span></div>';
    var ov=_ssPctOf(a.overall);
    var subjRows=Object.keys(a.subj).sort(function(x,y){return _ssPctOf(a.subj[y])-_ssPctOf(a.subj[x]);}).map(function(nm){return _ssBar(nm,_ssPctOf(a.subj[nm]));}).join('');
    var hs=101,hSubj=null;Object.keys(a.subj).forEach(function(nm){var pp=_ssPctOf(a.subj[nm]);if(pp<hs){hs=pp;hSubj=nm;}});
    var hardest=hSubj?'<div style="font-size:.78rem;color:#633806;margin-top:2px">Hardest: <strong>'+esc(hSubj)+' ('+hs+'%)</strong></div>':'';
    return '<div style="margin:8px 0"><div style="font-weight:600;font-size:.86rem;margin-bottom:3px">'+esc(t.name)+' <span style="color:#1f8ec4">\u2014 '+ov+'% independent</span></div>'+subjRows+hardest+'</div>';
  }).join('');
  var netHtml=netAll.map(function(nn){
    var pts=Object.keys(ss.netLog||{}).filter(inRange).sort().map(function(dk){var dd=(ss.netLog[dk].data||{})[nn.id];return (dd&&dd.pct!=null)?{date:dk,y:dd.pct}:null;}).filter(Boolean);
    if(!pts.length)return '<div style="margin:6px 0;font-size:.85rem"><strong>'+esc(nn.name)+'</strong> (NET) \u2014 <span style="color:#6b7280">no data in range</span></div>';
    var last=pts[pts.length-1].y;
    var g=graphsOn?('<div style="margin:2px 0 6px">'+_svgChart(pts,{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#1f8ec4'})+'</div>'):'';
    return '<div style="margin:8px 0"><div style="font-weight:600;font-size:.86rem">'+esc(nn.name)+' (NET) <span style="color:#1f8ec4">\u2014 latest '+last+'%</span></div>'+g+'</div>';
  }).join('');
  var rtHtml=targets.filter(_ssIsRt).map(function(t){return _ssRtBlock(ss,t,inRange,graphsOn);}).join('');
  if(!ftHtml&&!netHtml&&!rtHtml)return '';
  var out='';
  if(ftHtml)out+='<p style="margin:6px 0 2px;font-weight:700;color:#234b63">School targets (first-trial, % independent by subject)</p>'+ftHtml;
  if(rtHtml)out+='<p style="margin:10px 0 2px;font-weight:700;color:#234b63">School targets (rating, average by subject)</p>'+rtHtml;
  if(netHtml)out+='<p style="margin:10px 0 2px;font-weight:700;color:#234b63">NET targets (% correct)</p>'+netHtml;
  return out;
}
// School Shadow checklist (v-BK): school + NET targets × recorded school days (last 30, newest on the right). Read-only.
function _ssChecklist(ss){
  var log=ss.log||{},nlog=ss.netLog||{},dates={};
  Object.keys(log).forEach(function(d){var cl=(log[d]||{}).cells||{};if(Object.keys(cl).some(function(k){var v=cl[k];return _ssIsData(v);}))dates[d]=1;});
  Object.keys(nlog).forEach(function(d){var dt=(nlog[d]||{}).data||{};if(Object.keys(dt).length)dates[d]=1;});
  // v-DM: a School Shadow session with no boxes saved is shown too (empty column), like every session on the 1:1 checklist
  var _sTx={};(DB.sessions||[]).forEach(function(s){if(s.clientId===selectedClientId&&_sessIsSchool(s)&&s.sessType!=='maintenance'&&s.date){dates[s.date]=1;if(!_sTx[s.date])_sTx[s.date]=s.txName||'';}});
  var cols=Object.keys(dates).sort().slice(-30);
  var cnt=function(t,d){var cl=(log[d]||{}).cells||{},n={C:0,P:0,'-':0,R:[]};Object.keys(cl).forEach(function(k){if(k.indexOf(t.id+'_')!==0)return;var v=cl[k];if(v==='C'||v==='P'||v==='-')n[v]++;else if(/^\d+$/.test(v||''))n.R.push(+v);});return n;};
  // v-DQ: only ACTIVE targets get tick boxes; mastered / on-hold targets are plain lists below (they are not practised, like the Hold lessons on the 1:1 checklist)
  var _isAct=function(t){return (t.status||'active')==='active';},_isHold=function(t){return t.status==='on_hold';};
  var _isMast=function(t){return !_isAct(t)&&!_isHold(t);};
  var tg=(ss.targets||[]).filter(_isAct);
  var net=(ss.net||[]).filter(_isAct);
  // v-DK: School days are edited here (hours, School BIP logs, notes); 1:1 sessions from the Program Checklist
  var _edBtn=(!isViewOnly()&&(DB.sessions||[]).some(function(x){return x.clientId===selectedClientId&&(x.setting==='shadow'||x.setting==='school');}))?'<button class="btn btn-outline btn-sm no-print" onclick="editLastSession(\'school\')" title="Edit a recent School Shadow day: hours, School BIP logs, notes">'+ic('pencil',14)+' Edit a School day</button>':'';
  var head='<div style="display:flex;align-items:center;gap:8px"><div class="section-title" style="flex:1;margin-bottom:0">'+ic('clipboard',16)+' School checklist</div>'+_edBtn+'</div><div style="height:8px"></div>';
  var _retHtml=function(){
    var pick=function(pred,dk){var L=[];(ss.targets||[]).forEach(function(t){if(pred(t))L.push({n:t.name,tag:'School',d:t[dk]});});(ss.net||[]).forEach(function(t){if(pred(t))L.push({n:t.name,tag:'NET',d:t[dk]});});return L;};
    var tagCss={School:'background:#e2f0f7;color:#1a6f94',NET:'background:#efe9fb;color:#5b3fa0'};
    var col=function(title,color,L){if(!L.length)return '';return '<div><div style="font-size:.8rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:'+color+';margin-bottom:6px">'+title+' ('+L.length+')</div>'
      +L.map(function(x){return '<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;margin-bottom:5px;background:#f7f9fb;border:1px solid #eef1f4;border-radius:6px;font-size:.85rem"><span style="flex:1;min-width:0">'+esc(x.n)+'</span><span style="'+tagCss[x.tag]+';border-radius:4px;padding:0 6px;font-size:.66rem;font-weight:700;white-space:nowrap">'+x.tag+'</span>'+(x.d?'<span style="color:#94a0ae;font-size:.74rem;white-space:nowrap">'+_drFmtD(x.d)+'</span>':'')+'</div>';}).join('')+'</div>';};
    var m=col(ic('check',13)+' Mastered','#2f6b2c',pick(_isMast,'masteredDate')),h=col(ic('pause',13)+' On hold','#8a6410',pick(_isHold,'heldDate'));
    if(!m&&!h)return '';
    return '<div style="border-top:1px solid var(--border);margin-top:14px;padding-top:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px">'+m+h+'</div>';
  };
  if(!cols.length||(!tg.length&&!net.length))return '<div class="card">'+head+'<p style="font-size:.82rem;color:var(--muted);margin:0">'+(cols.length?'No active targets.':'No school days recorded yet.')+'</p>'+_retHtml()+'</div>';
  var hdr='<tr><td style="background:#e2f0f7;font-weight:700;min-width:150px;padding:7px 10px;position:sticky;left:0;z-index:3">Target</td>'+cols.map(function(d){var tx=_ssByNames(log[d])||_ssByNames(nlog[d])||(''+(_sTx[d]||'')).split(' ')[0];return '<td style="text-align:center;background:#e2f0f7;padding:4px 6px;min-width:52px;vertical-align:middle"><div style="white-space:nowrap;font-size:.72rem;font-weight:600;line-height:1.5">'+_drFmtD(d)+'<br>'+esc(tx)+'</div>'+((_ssCanEditDay(d)||_ssCanDeleteDay(d))?'<div class="no-print" style="white-space:nowrap;margin-top:2px">'+(_ssCanEditDay(d)?'<span class="ss-dayic" onclick="_ssEditDayOpen(\''+d+'\')" title="Edit this School day" style="color:#1f8ec4">'+ic('pencil',14)+'</span>':'')+(_ssCanDeleteDay(d)?'<span class="ss-dayic" onclick="_ssDeleteDay(\''+d+'\')" title="Delete this School day" style="color:#a3392b">'+ic('trash',14)+'</span>':'')+'</div>':'')+'</td>';}).join('')+'</tr>';
  var cell=function(on,title,bg){return '<td style="text-align:center;background:'+bg+';padding:6px"'+(title?' title="'+esc(title)+'"':'')+'>'+(on?'<div style="width:22px;height:22px;background:#4fa14a;border-radius:4px;display:flex;align-items:center;justify-content:center;margin:0 auto;color:#fff">'+ic('check',14)+'</div>':'<div style="width:22px;height:22px;border:2px solid #d5dae1;border-radius:4px;margin:0 auto"></div>')+'</td>';};
  var sec=function(label,color){return '<tr><td style="background:#eef1f4;font-size:.72rem;font-weight:700;color:'+(color||'#6b7280')+';text-transform:uppercase;letter-spacing:.05em;padding:5px 10px;position:sticky;left:0;z-index:2">'+label+'</td><td colspan="'+cols.length+'" style="background:#eef1f4"></td></tr>';};
  var name=function(t,bg){return '<td style="padding:7px 10px;font-size:.87rem;background:'+bg+';border-right:2px solid #b8dcef;position:sticky;left:0;z-index:2;min-width:150px">'+esc(t.name)+'</td>';};
  // v-DO/DQ: active targets only get tick boxes. Same ticks, same hover counts.
  var tRow=function(t,i){var bg=i%2?'#ffffff':'#f0faed';return '<tr>'+name(t,bg)+cols.map(function(d){var n=cnt(t,d),tot=n.C+n.P+n['-']+n.R.length;var avg=n.R.length?n.R.reduce(function(x,y){return x+y;},0)/n.R.length:null;return cell(tot>0,tot?(_ssIsRt(t)?('Average '+_ssAvgTxt(avg)+' / '+_ssScale(t).max+' ('+n.R.length+' rated)'):('C '+n.C+' · P '+n.P+' · I '+n['-'])):'',bg);}).join('')+'</tr>';};
  var nRow=function(nt,i){var bg=i%2?'#ffffff':'#f0faed';return '<tr>'+name(nt,bg)+cols.map(function(d){var v=((nlog[d]||{}).data||{})[nt.id];return cell(!!v,v?_ssPtsOf(v).map(function(p){return p.pct+'% ('+p.c+'/'+p.t+')';}).join(' \u00b7 '):'',bg);}).join('')+'</tr>';}; // v-EB: one entry per session
  var rows='';
  if(tg.length){rows+=sec('School targets ('+tg.length+')','#2f6b2c');tg.forEach(function(t,i){rows+=tRow(t,i);});}
  if(net.length){rows+=sec('NET targets ('+net.length+')','#2f6b2c');net.forEach(function(t,i){rows+=nRow(t,i);});}
  return '<div class="card">'+head+'<div class="scroll-newest" style="overflow-x:auto"><table style="border-collapse:collapse;width:auto;min-width:100%">'+hdr+rows+'</table></div><p style="font-size:.72rem;color:var(--muted);margin:6px 0 0">A green tick = recorded that day (hover or long-press a tick for C / P / I counts, the average rating or NET %). Last 30 school days, newest on the right.</p>'+_retHtml()+'</div>';
}
// ── School Shadow merge, piece by piece (v-BL) ──
// School Shadow used to merge as ONE block: a therapist saving the daily log and a supervisor editing
// targets/notes at the same time could overwrite each other. Now each piece is merged on its own:
// daily logs per day, NET logs per day, targets / NET targets per target, per-target notes per note,
// everything else (timetable, observation notes…) per key. The phantom-empty guard applies to every piece.
function _ssM3(d,s,b){
  var J=function(x){return JSON.stringify(x===undefined?null:x);};
  if(J(d)===J(b))return s;                 // unchanged on this device -> server's latest (incl. someone else's delete)
  if(J(s)===J(b))return d;                 // changed only on this device -> this device's version (incl. a real delete)
  if(_ssIsEmptyish(d)&&!_ssIsEmptyish(s))return s; // both changed but this device's copy is empty -> never wipe real data
  return d;                                // both changed -> this device's genuine edit
}
function _ssMergeMap(d,s,b){
  d=d||{};s=s||{};b=b||{};var out={},keys={};
  [d,s,b].forEach(function(o){Object.keys(o).forEach(function(k){keys[k]=1;});});
  Object.keys(keys).forEach(function(k){var v=_ssM3(d[k],s[k],b[k]);if(v!==undefined&&v!==null)out[k]=v;});
  return out;
}
// ── v-DS: two shifts on one School day ──
// A School day used to merge as ONE piece, so the shift saved last could drop the other shift's boxes.
// Now, when both this device and the server changed the same day, the grid boxes (log: cells) and the NET
// targets (netLog: data) are merged one by one with _ssM3: a box changed on one side only keeps that change
// (incl. a box this device really cleared); the same box changed on both sides -> this device (saved last);
// an empty copy never wipes real data. txs keeps every therapist who recorded the day (tx = last saver, as before).
function _ssTxs(e){if(!e||typeof e!=='object')return [];var a=Array.isArray(e.txs)?e.txs.slice():[];if(e.tx&&a.indexOf(e.tx)<0)a.push(e.tx);return a.filter(function(n,i){return n&&a.indexOf(n)===i;});}
function _ssByNames(e){return _ssTxs(e).map(function(n){return (''+n).split(' ')[0];}).join(' & ');}
function _ssWithTx(old,o){var n=_ssTxs(old),me=o.tx;if(me&&n.indexOf(me)<0)n.push(me);if(n.length>1)o.txs=n;return o;}
// ── NET: one data point per session (v-EB) ──
// netLog[date].data[netId] = {c,t,pct,pts:[{sid,tx,ts,c,t,pct}]}. pts = the real points, ONE PER Start -> End & Save session
// (sid = the session's id, minted by _ssSessId and reused as the sessions row id), shown as separate dots on the graph.
// c / t / pct = the day's pooled figure, kept so everything that only needs "has data that day" (ticks, archive, edit window)
// keeps working. A day saved before v-EB has no pts: its c/t/pct count as ONE point with sid ''.
function _ssSessId(){ // id of the running session (made on its first NET save, kept in the session state, reused as the sessions row id by saveSession)
  try{var st=getSessState();if(st&&st.started){if(!st._sid){st._sid=uid();setSessState(st);}return st._sid;}}catch(e){}
  return 'u-'+_todayLocal()+'-'+((currentUser&&currentUser.id)||'');
}
function _ssPtsOf(x,tx,ts){
  if(!x||typeof x!=='object')return [];
  if(Array.isArray(x.pts)&&x.pts.length)return x.pts.filter(function(p){return p&&typeof p==='object'&&p.pct!=null;});
  return x.pct!=null?[{sid:'',tx:tx||'',ts:ts||'',c:x.c,t:x.t,pct:x.pct}]:[];
}
function _ssNetPts(e,nid){ // every point of one NET target on one day, oldest first (e = netLog[date])
  var a=_ssPtsOf(e&&e.data&&e.data[nid],e&&e.tx,e&&e.ts);
  return a.sort(function(x,y){return (x.ts||'').localeCompare(y.ts||'');});
}
function _ssNetHead(pts){var c=0,t=0;pts.forEach(function(p){c+=+p.c||0;t+=+p.t||0;});return {c:c,t:t,pct:t>0?Math.round(c/t*100):0};}
function _ssNetSet(e,nid,pts){ // writes the points and the pooled figure; no points left -> the target leaves the day
  if(!e.data)e.data={};
  if(!pts.length){delete e.data[nid];return;}
  e.data[nid]=Object.assign(_ssNetHead(pts),{pts:pts});
}
function _ssNetPut(e,nid,sid,tx,now,c,t){ // this session's point (a second save of the SAME session replaces it, keeps its first time)
  c=+c;t=+t;if(c>t)c=t;
  var all=_ssNetPts(e,nid),mine=all.filter(function(p){return p.sid===sid;})[0];
  var rest=all.filter(function(p){return p.sid!==sid;});
  rest.push({sid:sid,tx:tx,ts:(mine&&mine.ts)||now,c:c,t:t,pct:Math.round(c/t*100)});
  rest.sort(function(x,y){return (x.ts||'').localeCompare(y.ts||'');});
  _ssNetSet(e,nid,rest);
}
function _ssNetDrop(e,nid,sid){ // removes ONE session's point; true when there was one
  var all=_ssNetPts(e,nid),rest=all.filter(function(p){return p.sid!==sid;});
  if(rest.length===all.length)return false;
  _ssNetSet(e,nid,rest);return true;
}
function _ssNetGraph(netLog,nid,from,to){ // graph / report points: one per session, by date then time
  var out=[];
  Object.keys(netLog||{}).sort().forEach(function(dk){
    if((from&&dk<from)||(to&&dk>to))return;
    _ssNetPts(netLog[dk],nid).forEach(function(p){out.push({date:dk,y:p.pct,tx:p.tx||'',c:p.c,t:p.t});});
  });
  return out;
}
function _ssMergeNetT(d,s,b){ // one NET target of one day: points merge one by one (by session id)
  var J=function(x){return JSON.stringify(x===undefined?null:x);};
  if(J(d)===J(b))return s;
  if(J(s)===J(b))return d;
  if(!d||!s||typeof d!=='object'||typeof s!=='object')return _ssM3(d,s,b);
  var by=function(x){var o={};_ssPtsOf(x).forEach(function(p){o[p.sid||'0']=p;});return o;};
  var D=by(d),S=by(s),B=by(b),keys={},pts=[];
  [D,S,B].forEach(function(o){Object.keys(o).forEach(function(k){keys[k]=1;});});
  Object.keys(keys).forEach(function(k){var v=_ssM3(D[k],S[k],B[k]);if(v!==undefined&&v!==null)pts.push(v);}); // same point changed on both sides -> this device
  if(!pts.length)return undefined;
  pts.sort(function(x,y){return (x.ts||'').localeCompare(y.ts||'');});
  return Object.assign(_ssNetHead(pts),{pts:pts});
}
function _ssMergeNetDay(d,s,b){
  d=d||{};s=s||{};b=b||{};var out={},keys={};
  [d,s,b].forEach(function(o){Object.keys(o).forEach(function(k){keys[k]=1;});});
  Object.keys(keys).forEach(function(k){var v=_ssMergeNetT(d[k],s[k],b[k]);if(v!==undefined&&v!==null)out[k]=v;});
  return out;
}
function _ssMergeDay(d,s,b,f){
  var J=function(x){return JSON.stringify(x===undefined?null:x);};
  if(J(d)===J(b))return s;
  if(J(s)===J(b))return d;
  if(!d||!s||typeof d!=='object'||typeof s!=='object')return _ssM3(d,s,b);
  var bo=(b&&typeof b==='object')?b:{};
  var out=Object.assign({},s,d);
  out[f]=(f==='data')?_ssMergeNetDay(d[f],s[f],bo[f]):_ssMergeMap(d[f],s[f],bo[f]); // v-EB: NET targets merge point by point
  if(f==='cells'){var _cm=_ssMergeMap(d.codes,s.codes,bo.codes);if(Object.keys(_cm).length)out.codes=_cm;else delete out.codes;} // v-EO: NR / prompt tags merge box by box like the boxes
  var n=_ssTxs(s);_ssTxs(d).forEach(function(x){if(n.indexOf(x)<0)n.push(x);});if(n.length>1)out.txs=n;
  if(s.ts&&d.ts&&s.ts>d.ts)out.ts=s.ts;
  if(s.edAt&&(!d.edAt||s.edAt>d.edAt)){out.edBy=s.edBy;out.edAt=s.edAt;}
  return out;
}
function _ssMergeDays(d,s,b,f){
  d=d||{};s=s||{};b=b||{};var out={},keys={};
  [d,s,b].forEach(function(o){Object.keys(o).forEach(function(k){keys[k]=1;});});
  Object.keys(keys).forEach(function(k){var v=_ssMergeDay(d[k],s[k],b[k],f);if(v!==undefined&&v!==null)out[k]=v;});
  return out;
}
function _ssMergeList(d,s,b){
  var by=function(a){var o={};(a||[]).forEach(function(x){if(x&&x.id)o[x.id]=x;});return o;};
  var D=by(d),S=by(s),B=by(b),out=[],seen={};
  [].concat((d||[]).map(function(x){return x&&x.id;}),(s||[]).map(function(x){return x&&x.id;}),(b||[]).map(function(x){return x&&x.id;})).forEach(function(id){
    if(!id||seen[id])return;seen[id]=1;var v=_ssM3(D[id],S[id],B[id]);if(v!==undefined&&v!==null)out.push(v);
  });
  return out;
}
function _mergeSS(d,s,b){
  // Without all three copies we can't merge piece by piece — fall back to the section-level merge.
  if(!d||!s||!b||typeof d!=='object'||typeof s!=='object'||typeof b!=='object')return _mergeField(d,s,b);
  // A completely empty School Shadow copy can never remove real data (the app has no way to empty it on purpose).
  if(_ssIsEmptyish(d)&&!_ssIsEmptyish(s))return s;
  var out={},keys={};
  [d,s,b].forEach(function(o){Object.keys(o).forEach(function(k){keys[k]=1;});});
  Object.keys(keys).forEach(function(k){
    var v;
    if(k==='log'||k==='netLog')v=_ssMergeDays(d[k],s[k],b[k],k==='log'?'cells':'data'); // v-DS: two shifts on one day combine box by box / NET target by target
    else if(k==='tnotes'||k==='snotes'||k==='recs'||k==='obsSubj'||k==='years')v=_ssMergeMap(d[k],s[k],b[k]); // v-CD: subject notes / recommendations / custom subjects too
    else if((k==='targets'||k==='net'||k==='notes')&&(Array.isArray(d[k])||Array.isArray(s[k])))v=_ssMergeList(d[k],s[k],b[k]);
    else v=_ssM3(d[k],s[k],b[k]);
    if(v!==undefined&&v!==null)out[k]=v;
  });
  return out;
}
// ── School Shadow per-target notes (v-BL) ──
// Stored one by one in ss.tnotes {noteId:{id,tid,scope:'school'|'net',date,kind,author,authorId,text,editedBy,editedDate}}
// so the piece-by-piece merge keeps notes from two supervisors saved at the same time. Supervisors write / edit / delete;
// therapists read. Dated with the working date + visit type, like every other note (Day report).
function _ssIsSupRole(){return ['supervisor','director'].includes(currentUser&&currentUser.role||'');}
function _ssTNotes(ss,tid,scope){
  return Object.keys(ss.tnotes||{}).map(function(k){return ss.tnotes[k];}).filter(function(n){return n&&n.tid===tid&&(n.scope||'school')===scope;})
    .sort(function(a,b){return (b.date||'').localeCompare(a.date||'')||(_sessSavedAt(b)-_sessSavedAt(a));});
}
function _ssNotesBlock(ss,t,scope){
  var isSup=_ssIsSupRole(),all=_ssTNotes(ss,t.id,scope);
  // v-DG: shared notes look (add box on top, newest on top, scroll box instead of "show latest 3"); add/edit/delete handlers unchanged
  var h=isSup?_noteAddBox('sstn-'+scope+'-'+t.id,'Add note for TX…','onclick="_ssAddTNote(\''+t.id+'\',\''+scope+'\')"'):'';
  h+=_noteFeed(all.map(function(n){return {n:n,btns:isSup?_nfBtns('_ssEditTNote(\''+n.id+'\')','_ssDelTNoteAsk(\''+n.id+'\')'):''};}),{tone:'ss'});
  return '<div style="margin:6px 0 2px">'+h+'</div>';
}
function _ssAddTNote(tid,scope){
  if(!_ssIsSupRole()){toast('Only supervisors can add target notes.');return;}
  var iid='sstn-'+scope+'-'+tid,el=document.getElementById(iid),txt=el?el.value.trim():'';
  if(!txt){toast('Type a note first');return;}
  var ss=_ssGet();if(!ss.tnotes||typeof ss.tnotes!=='object')ss.tnotes={};
  var id=uid();ss.tnotes[id]={id:id,tid:tid,scope:scope,date:_workDate(),kind:_workKind(),author:currentUser.name,authorId:currentUser.id,text:txt};
  _clearFieldDraft(iid);_noteSaved(_ssSave());render();
}
function _ssEditTNote(id){
  if(!_ssIsSupRole())return;var ss=_ssGet();var n=(ss.tnotes||{})[id];if(!n)return;
  modal('<div style="max-width:440px"><h3 style="margin-bottom:10px">Edit note</h3><textarea id="sstn-edit" rows="4" style="width:100%">'+esc(n.text||'')+'</textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" onclick="_ssSaveTNoteEdit(\''+id+'\')">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _ssSaveTNoteEdit(id){
  if(!_ssIsSupRole())return;var ss=_ssGet();var n=(ss.tnotes||{})[id];if(!n){closeModal();return;}
  var txt=((document.getElementById('sstn-edit')||{}).value||'').trim();if(!txt){toast('Type a note first');return;}
  if(txt!==n.text){n.text=txt;n.editedBy=currentUser.name;n.editedDate=_todayLocal();_ssSave();}
  closeModal();toast('Note updated ✓');render();
}
function _ssDelTNoteAsk(id){
  if(!_ssIsSupRole())return;var ss=_ssGet();var n=(ss.tnotes||{})[id];if(!n)return;
  modal('<div style="max-width:420px"><h3 style="margin-bottom:8px">Delete this note?</h3><p style="font-size:.85rem;color:var(--muted);margin-bottom:14px;line-height:1.5">“'+esc((n.text||'').slice(0,120))+((n.text||'').length>120?'…':'')+'”</p><div style="display:flex;gap:8px"><button class="btn btn-danger" onclick="_ssDelTNote(\''+id+'\')">Delete note</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _ssDelTNote(id){if(!_ssIsSupRole())return;var ss=_ssGet();if(ss.tnotes&&ss.tnotes[id]){delete ss.tnotes[id];_ssSave();}closeModal();toast('Note deleted ✓');render();}
// ── School observation notes by subject + Recommendations (v-CD) ──
// Stored one by one: ss.snotes {id:{id,subj,date,kind,author,authorId,text,createdAt,editedBy,editedDate}},
// ss.recs {id:{id,date,kind,author,authorId,text,createdAt,…}}, custom subjects ss.obsSubj {id:{id,name,createdAt}}.
// These maps merge note by note (_mergeSS), so two supervisors saving at once keep both notes.
// Write: supervisors during a School observation visit only. Edit / delete: admin / supervisor / director.
var _ssSubjOpen={};
function _ssObsCanWrite(){return _ssCanSetup()&&_workKind()==='school';}
function _ssSKey(n){return String(n||'').trim().toLowerCase();}
function _ssSId(n){var k=_ssSKey(n),h=0;for(var i=0;i<k.length;i++){h=((h<<5)-h+k.charCodeAt(i))|0;}return 'sssn-'+(h>>>0).toString(36);}
function _ssMapList(m){if(!m||typeof m!=='object'||Array.isArray(m))return [];return Object.keys(m).map(function(k){return m[k];}).filter(function(n){return n&&typeof n==='object'&&n.id;});}
function _ssNewestFirst(a,b){return (b.date||'').localeCompare(a.date||'')||(_sessSavedAt(b)-_sessSavedAt(a));}
// subjects: timetable (time order, Mon→Fri), then added subjects, then any subject that only exists in old notes
// v-CE: the child's class code from Case Info → Class / Room (a number + one letter; '' if none)
function _ssClassCode(c){var m=String(((c&&c.schoolInfo)||{}).className||'').toUpperCase().match(/\b(\d{1,2}[A-Z])\b/);return m?m[1]:'';}
// v-CE: one timetable box -> its subjects. "A/B" -> A, B. Parts naming a different class code are left out.
// Class codes and the word "both" are removed. Read-only.
function _ssCellSubjects(cell,cls){
  var codes=function(p){return p.match(/\b\d{1,2}[A-Z]\b/g)||[];};
  var parts=String(cell||'').split('/').map(function(p){return p.trim();}).filter(Boolean);
  if(cls&&parts.some(function(p){return codes(p).length;})){
    var mine=parts.filter(function(p){var k=codes(p);return !k.length||k.indexOf(cls)>=0;});
    if(mine.length)parts=mine;
  }
  return parts.map(function(p){p=p.replace(/\b\d{1,2}[A-Z]\b/g,' ').replace(/\bboth\b/ig,' ').replace(/\s+/g,' ').trim();return p?p.charAt(0).toUpperCase()+p.slice(1):'';}).filter(Boolean);
}
// subjects: timetable (time order, Mon→Fri), then added subjects, then any subject that only exists in old notes
function _ssSubjects(ss){
  var out=[],seen={};var add=function(n){n=String(n||'').trim();var k=_ssSKey(n);if(!k||seen[k])return;seen[k]=1;out.push(n);};
  var cl=(DB.clients||[]).find(function(x){return x&&x.schoolShadow===ss;}),cls=_ssClassCode(cl);
  _ssSortSlots(ss.slots).forEach(function(sl){_SS_DAYS.forEach(function(d){_ssCellSubjects(((ss.grid||{})[d]||{})[sl.id],cls).forEach(add);});});
  _ssMapList(ss.obsSubj).sort(function(a,b){return _sessSavedAt(a)-_sessSavedAt(b);}).forEach(function(x){add(x.name);});
  _ssMapList(ss.snotes).sort(_ssNewestFirst).forEach(function(n){add(n.subj);});
  return out;
}
// "Name:" bold, "- " bullets, "Rec:" lines in italics (app and print)
function _ssFmt(text){
  return String(text||'').split(/\n+/).filter(function(l){return l.trim();}).map(function(line){
    line=line.trim();
    if(/^[-•*]\s+/.test(line))return '<div style="display:flex;gap:7px;margin:0 0 3px;line-height:1.5"><span style="color:#1f8ec4;flex-shrink:0">▸</span><span>'+esc(line.replace(/^[-•*]\s+/,''))+'</span></div>';
    if(/^rec\s*:/i.test(line))return '<p style="margin:0 0 3px;line-height:1.5;font-style:italic">'+esc(line)+'</p>';
    var m=line.match(/^([A-Za-z฀-๿][^:]{0,50}?):(?:\s+(.+))?$/);
    if(m)return '<p style="margin:0 0 3px;line-height:1.5"><strong>'+esc(m[1])+':</strong>'+(m[2]?' '+esc(m[2]):'')+'</p>';
    return '<p style="margin:0 0 3px;line-height:1.5">'+esc(line)+'</p>';
  }).join('');
}
// v-DG: one row of the shared notes feed (_noteFeed) for subject notes and recommendations; edit/delete handlers unchanged
function _ssObsRow(n,store){
  var can=_ssCanSetup();
  return {n:n,btns:can?_nfBtns('_ssObsEdit(\''+store+'\',\''+n.id+'\')','_ssObsDelAsk(\''+store+'\',\''+n.id+'\')'):'',body:_ssFmt(n.text)};
}
function _ssRecsCard(ss){
  var L=_ssMapList(ss.recs).sort(_ssNewestFirst),w=_ssObsCanWrite();
  if(!L.length&&!_ssCanSetup())return '';
  var h='<div class="card"><div class="section-title">'+ic('info-circle',16)+' Recommendations</div>';
  // v-DG: shared notes look: add box on top, then the list (newest on top, scroll box)
  if(w)h+=_noteAddBox('ss-rec-in','Recommendations for the school / team…','onclick="_ssAddRec()"');
  else if(_ssCanSetup())h+='<p class="no-print" style="font-size:.74rem;color:var(--muted);margin:0 0 8px">Start a School observation visit to add recommendations.</p>';
  h+=_noteFeed(L.map(function(n){return _ssObsRow(n,'recs');}),{tone:'ss',empty:'No recommendations yet.'});
  return h+'</div>';
}
function _ssSubjCard(ss){
  var subs=_ssSubjects(ss),all=_ssMapList(ss.snotes),w=_ssObsCanWrite(),can=_ssCanSetup(),cust=_ssMapList(ss.obsSubj);
  if(!subs.length&&!can)return '';
  var h='<div class="card"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px"><div class="section-title" style="flex:1;margin:0">'+ic('book',16)+' Observation notes by subject</div>'
    +(subs.length?'<button type="button" class="btn btn-xs btn-outline no-print" onclick="_ssSubjAll(true)">Open all</button><button type="button" class="btn btn-xs btn-outline no-print" onclick="_ssSubjAll(false)">Close all</button>':'')
    +(can?'<button type="button" class="btn btn-xs btn-outline no-print" onclick="_ssAddSubjectModal()">+ Add subject</button>':'')+'</div>';
  if(can&&!w)h+='<p class="no-print" style="font-size:.74rem;color:var(--muted);margin:0 0 8px">Start a School observation visit to write subject notes.</p>';
  if(!subs.length)h+='<p style="font-size:.8rem;color:var(--muted);margin:0">No subjects yet — add them to the weekly timetable, or use + Add subject.</p>';
  subs.forEach(function(nm){
    var k=_ssSKey(nm),L=all.filter(function(n){return _ssSKey(n.subj)===k;}).sort(_ssNewestFirst),id=_ssSId(nm);
    var cx=cust.find(function(x){return _ssSKey(x.name)===k;});
    h+='<details class="ss-subj" data-k="'+esc(k)+'"'+(_ssSubjOpen[k]?' open':'')+' ontoggle="_ssSubjOpen[this.dataset.k]=this.open" style="border:1px solid #e6e9ee;border-radius:8px;margin-bottom:6px">'
      +'<summary style="cursor:pointer;padding:8px 12px;font-size:.88rem"><strong>'+esc(nm)+'</strong><span style="float:right;font-size:.74rem;color:#6b7280;margin-top:2px">'+(L.length?L.length+' note'+(L.length!==1?'s':'')+' · latest '+fmtDateShort(L[0].date):'No notes yet')+'</span></summary><div style="padding:0 12px 10px">';
    if(w)h+=_noteAddBox(id,'Note for '+nm+' today…','data-s="'+esc(nm)+'" onclick="_ssAddSubjNote(this.dataset.s)"');
    h+=_noteFeed(L.map(function(n){return _ssObsRow(n,'snotes');}),{tone:'ss'});
    if(can&&cx&&!L.length)h+='<button type="button" class="no-print" data-id="'+cx.id+'" onclick="_ssDelSubject(this.dataset.id)" style="background:none;border:none;color:#a3392b;cursor:pointer;font-size:.74rem;padding:6px 0 0">Remove this subject</button>';
    h+='</div></details>';
  });
  return h+'</div>';
}
function _ssSubjAll(open){document.querySelectorAll('details.ss-subj').forEach(function(d){d.open=open;_ssSubjOpen[d.dataset.k]=open;});}
function _ssObsStamp(text){return {id:uid(),date:_workDate(),kind:_workKind(),author:currentUser.name,authorId:currentUser.id,text:text,createdAt:new Date().toISOString()};}
function _ssObsMap(ss,store){if(!ss[store]||typeof ss[store]!=='object'||Array.isArray(ss[store]))ss[store]={};return ss[store];}
function _ssAddSubjNote(nm){
  if(!_ssObsCanWrite()){toast('Subject notes are written during a School observation visit.');return;}
  var id=_ssSId(nm),el=document.getElementById(id),t=el?el.value.trim():'';
  if(!t){toast('Type a note first');return;}
  var ss=_ssGet(),n=_ssObsStamp(t);n.subj=String(nm||'').trim();_ssObsMap(ss,'snotes')[n.id]=n;_ssSubjOpen[_ssSKey(nm)]=true;
  _clearFieldDraft(id);_noteSaved(_ssSave());render();
}
function _ssAddRec(){
  if(!_ssObsCanWrite()){toast('Recommendations are added during a School observation visit.');return;}
  var el=document.getElementById('ss-rec-in'),t=el?el.value.trim():'';
  if(!t){toast('Type a recommendation first');return;}
  var ss=_ssGet(),n=_ssObsStamp(t);_ssObsMap(ss,'recs')[n.id]=n;
  _clearFieldDraft('ss-rec-in');_noteSaved(_ssSave(),'Recommendation saved ✓');render();
}
function _ssObsEdit(store,id){
  if(!_ssCanSetup()||(store!=='snotes'&&store!=='recs'))return;var ss=_ssGet();var n=(ss[store]||{})[id];if(!n)return;
  modal('<div style="max-width:480px"><h3 style="margin-bottom:6px">Edit '+(store==='recs'?'recommendation':'note')+'</h3><p style="font-size:.8rem;color:var(--muted);margin:0 0 8px">'+(n.subj?esc(n.subj)+' · ':'')+_drFmtD(n.date)+'</p><textarea id="ss-obs-edit" rows="'+_taRows(n.text,4)+'" style="width:100%">'+esc(n.text||'')+'</textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" onclick="_ssObsSaveEdit(\''+store+'\',\''+id+'\')">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _ssObsSaveEdit(store,id){
  if(!_ssCanSetup()||(store!=='snotes'&&store!=='recs'))return;var ss=_ssGet();var n=(ss[store]||{})[id];if(!n){closeModal();return;}
  var t=((document.getElementById('ss-obs-edit')||{}).value||'').trim();if(!t){toast('Type a note first');return;}
  if(t!==n.text){n.text=t;n.editedBy=currentUser.name;n.editedDate=_todayLocal();_ssSave();}
  closeModal();toast('Note updated ✓');render();
}
function _ssObsDelAsk(store,id){
  if(!_ssCanSetup()||(store!=='snotes'&&store!=='recs'))return;var ss=_ssGet();var n=(ss[store]||{})[id];if(!n)return;
  modal('<div style="max-width:420px"><h3 style="margin-bottom:8px">Delete this '+(store==='recs'?'recommendation':'note')+'?</h3><p style="font-size:.85rem;color:var(--muted);margin-bottom:14px;line-height:1.5">“'+esc((n.text||'').slice(0,120))+((n.text||'').length>120?'…':'')+'”</p><div style="display:flex;gap:8px"><button class="btn btn-danger" onclick="_ssObsDel(\''+store+'\',\''+id+'\')">Delete</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _ssObsDel(store,id){if(!_ssCanSetup()||(store!=='snotes'&&store!=='recs'))return;var ss=_ssGet();if(ss[store]&&ss[store][id]){delete ss[store][id];_ssSave();}closeModal();toast('Deleted');render();}
function _ssDelNoteAsk(id){
  if(!_ssCanSetup())return;var ss=_ssGet();var n=(ss.notes||[]).find(function(x){return x.id===id;});if(!n)return;
  modal('<div style="max-width:420px"><h3 style="margin-bottom:8px">Delete this school note?</h3><p style="font-size:.85rem;color:var(--muted);margin-bottom:14px;line-height:1.5">“'+esc((n.text||'').slice(0,120))+((n.text||'').length>120?'…':'')+'”</p><div style="display:flex;gap:8px"><button class="btn btn-danger" data-id="'+id+'" onclick="closeModal();_ssDelNote(this)">Delete</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _ssAddSubjectModal(){
  if(!_ssCanSetup())return;
  modal('<div style="max-width:400px"><h3 style="margin-bottom:10px">Add subject</h3><input id="ss-subj-in" type="text" placeholder="e.g. Library" style="width:100%"><div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" onclick="_ssAddSubject()">Add</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
  setTimeout(function(){var e=document.getElementById('ss-subj-in');if(e)e.focus();},50);
}
function _ssAddSubject(){
  if(!_ssCanSetup())return;var nm=((document.getElementById('ss-subj-in')||{}).value||'').trim();
  if(!nm){toast('Enter a subject name');return;}
  var ss=_ssGet();if(_ssSubjects(ss).some(function(x){return _ssSKey(x)===_ssSKey(nm);})){toast('That subject is already there');return;}
  var id=uid();_ssObsMap(ss,'obsSubj')[id]={id:id,name:nm,createdAt:new Date().toISOString()};
  _ssSave();closeModal();toast('Subject added ✓');render();
}
function _ssDelSubject(id){
  if(!_ssCanSetup())return;var ss=_ssGet();var x=(ss.obsSubj||{})[id];if(!x)return;var k=_ssSKey(x.name);
  if(_ssMapList(ss.snotes).some(function(n){return _ssSKey(n.subj)===k;})){toast('This subject has notes, so it stays.');return;}
  delete ss.obsSubj[id];_ssSave();toast('Subject removed');render();
}
// Day report: that day's recommendations + subject notes (grouped by subject, timetable order). Read-only.
function _drSsObs(ss,D){
  var day=function(m){return _ssMapList(m).filter(function(n){return n.date===D;}).sort(function(a,b){return _sessSavedAt(a)-_sessSavedAt(b);});};
  var recs=day(ss.recs),sn=day(ss.snotes),r={recs:'',subj:''};
  if(recs.length)r.recs='<div class="lesson-title">Recommendations</div><div class="ldet">'+recs.map(function(n){return '<div style="margin-bottom:6px">'+_ssFmt(n.text)+'</div>';}).join('')+'</div>';
  if(sn.length){var h='';_ssSubjects(ss).forEach(function(nm){var k=_ssSKey(nm),L=sn.filter(function(n){return _ssSKey(n.subj)===k;});if(!L.length)return;
      h+='<p style="margin:8px 0 2px;font-weight:700;color:#1a6f94">'+esc(nm)+'</p>'+L.map(function(n){return '<div style="margin:0 0 6px 10px">'+_ssFmt(n.text)+'</div>';}).join('');});
    if(h)r.subj='<div class="lesson-title">Observation notes by subject</div><div class="ldet">'+h+'</div>';}
  return r;
}
// On hold / Mastered reference lists (collapsed), like the Session tab
function _ssStatusLists(arr,scope){
  var held=(arr||[]).filter(function(t){return t.status==='on_hold';}),mast=(arr||[]).filter(function(t){return t.status==='mastered';});
  var row=function(t,d){return '<div style="font-size:.82rem;padding:3px 0;color:#374151">'+esc(t.name)+(t.sd&&scope==='net'?' <span style="color:#94a0ae">· SD: '+esc(t.sd)+'</span>':'')+(d?' <span style="color:#94a0ae;font-size:.74rem">· '+_drFmtD(d)+'</span>':'')+'</div>';};
  var h='';
  if(held.length)h+='<details style="margin-top:8px"><summary style="cursor:pointer;font-size:.82rem;font-weight:700;color:#8a6410">'+ic('pause',14)+' On hold ('+held.length+')</summary><div style="padding:4px 0 0 18px">'+held.map(function(t){return row(t,t.heldDate);}).join('')+'</div></details>';
  if(mast.length)h+='<details style="margin-top:6px"><summary style="cursor:pointer;font-size:.82rem;font-weight:700;color:#2f6b2c">'+ic('check',14)+' Mastered ('+mast.length+')</summary><div style="padding:4px 0 0 18px">'+mast.map(function(t){return row(t,t.masteredDate);}).join('')+'</div></details>';
  return h;
}
// Daily log: current school targets with their notes, then On hold / Mastered
// v-EO (B5): "Target by period" = one closed card per ACTIVE School target (first trial or rating). Each card holds that target's notes
// (the same notes and rules as before: supervisors add / edit / delete, everyone reads; NET keeps its own area). Open / closed is kept in memory only.
var _ssTbpOpen={};
function _ssTbpCount(ss){var act=(ss.targets||[]).filter(function(t){return (t.status||'active')==='active';});var n=0;act.forEach(function(t){n+=_ssTNotes(ss,t.id,'school').length;});return act.length?(act.length+' target'+(act.length!==1?'s':'')+' \u00b7 '+n+' note'+(n!==1?'s':'')):'';}
function _ssSchoolNotesCard(ss){
  var tg=ss.targets||[];if(!tg.length)return '';
  var act=tg.filter(function(t){return (t.status||'active')==='active';});
  var h=act.length?act.map(function(t){
    var n=_ssTNotes(ss,t.id,'school').length,open=(t.id in _ssTbpOpen)?_ssTbpOpen[t.id]:_ssHasFd(['sstn-school-'+t.id]);
    return '<details class="ss-tbp" data-k="'+esc(t.id)+'"'+(open?' open':'')+' ontoggle="_ssTbpOpen[this.dataset.k]=this.open" style="border:1px solid #e6e9ee;border-radius:8px;padding:8px 12px;margin-bottom:8px">'
      +'<summary style="cursor:pointer;font-weight:700;font-size:.92rem;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="flex:1;min-width:140px">'+esc(t.name)+'</span>'+_ssRtTag(t)+'<span style="font-weight:600;font-size:.74rem;color:#6b7280">'+(n?n+' note'+(n!==1?'s':''):'no notes')+'</span></summary>'
      +'<div style="margin-top:8px">'+_ssNotesBlock(ss,t,'school')+'</div></details>';
  }).join(''):'<p style="font-size:.82rem;color:var(--muted);margin:0">No active school targets.</p>';
  return h+_ssStatusLists(tg,'school');
}
// ✓ / ⏸ / ↺ on school + NET targets are dated (and labelled with the visit type) for the Day report
function _ssStampStatus(t,st){
  var prev=t.status||'active';
  if(st==='mastered'){t.masteredDate=_workDate();t.masteredKind=_workKind();}
  else if(st==='on_hold'){t.heldDate=_workDate();t.heldKind=_workKind();}
  else if(st==='active'&&prev!=='active'){t.resumedDate=_workDate();t.resumedKind=_workKind();}
}
// v-DP/DQ: Monthly overview target cards: a ring with the overall result, By subject then By time of day in up to two columns (both sides on a wide screen), each target opens / closes.
var _ssMoOpen={};
function _ssMoAll(open){document.querySelectorAll('details.ss-mo').forEach(function(d){d.open=open;_ssMoOpen[d.dataset.k]=open;});}
function _ssRing(frac,txt,pct){
  var p=Math.round(Math.max(0,Math.min(1,frac))*100);
  var fill=pct>=80?'#7fb83f':pct>=50?'#E8A33D':'#E06A6A',tc=pct>=80?'#3b6d11':pct>=50?'#BA7517':'#A32D2D';
  return '<span title="'+esc(txt)+'" style="display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:50%;background:conic-gradient('+fill+' '+p+'%,#eef1f4 0);margin:0 10px 0 4px;vertical-align:middle;-webkit-print-color-adjust:exact;print-color-adjust:exact"><span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:#fff;font-size:.68rem;font-weight:700;color:'+tc+'">'+esc(txt)+'</span></span>';
}
function _ssRow(label,pct){
  var col=pct>=80?'#3b6d11':pct>=50?'#BA7517':'#A32D2D';
  var bg=pct>=80?'#C0DD97':pct>=50?'#FAC775':'#F09595';
  return '<div style="break-inside:avoid;display:grid;grid-template-columns:minmax(110px,170px) minmax(60px,1fr) 42px;align-items:center;gap:8px;font-size:.8rem;margin-bottom:4px"><span>'+esc(label)+'</span><div style="height:6px;background:#eef1f4;border-radius:3px;overflow:hidden"><div style="height:6px;width:'+pct+'%;background:'+bg+';border-radius:3px"></div></div><span style="text-align:right;font-weight:700;color:'+col+'">'+pct+'%</span></div>';
}
function _ssRRow(label,avg,sc){
  var frac=sc.max>sc.min?Math.max(0,Math.min(1,(avg-sc.min)/(sc.max-sc.min))):0;
  return '<div style="break-inside:avoid;display:grid;grid-template-columns:minmax(110px,170px) minmax(60px,1fr) 48px;align-items:center;gap:8px;font-size:.8rem;margin-bottom:4px"><span>'+esc(label)+'</span><div style="height:6px;background:#eef1f4;border-radius:3px;overflow:hidden"><div style="height:6px;width:'+Math.round(frac*100)+'%;background:#9ccbe6;border-radius:3px"></div></div><span style="text-align:right;font-weight:700;color:#1b5f86">'+_ssAvgTxt(avg)+' / '+sc.max+'</span></div>';
}
function _ssMoStack(sRows,bRows){
  var hd=function(t,top){return '<div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:#94a0ae;margin:'+(top?'12px':'0')+' 0 4px">'+t+'</div>';};
  var cols=function(r){return '<div style="column-count:2;column-width:300px;column-gap:40px">'+r+'</div>';};
  return hd('By subject')+(sRows?cols(sRows):'<p style="font-size:.75rem;color:var(--muted);margin:0">—</p>')+hd('By time of day',1)+(bRows?cols(bRows):'<p style="font-size:.75rem;color:var(--muted);margin:0">—</p>');
}
function _ssMoCard(key,nameHtml,ring,body){
  return '<details class="ss-mo" data-k="'+esc(key)+'"'+(_ssMoOpen[key]===false?'':' open')+' ontoggle="_ssMoOpen[this.dataset.k]=this.open" style="border:1px solid #e6e9ee;border-radius:8px;padding:8px 12px;margin-bottom:10px"><summary style="cursor:pointer;font-weight:700;font-size:.92rem">'+ring+nameHtml+'</summary><div style="margin-top:8px">'+body+'</div></details>';
}
function _ssMonthlyOverview(ss){
  if(!_ssOvFrom||!_ssOvTo){var _t0=_todayLocal();_ssOvFrom=_t0.slice(0,8)+'01';_ssOvTo=_t0;} // v-EO: starts as this month so far
  var ovF=_ssOvFrom,ovT=_ssOvTo;
  var targets=ss.targets||[];
  var slotById={};(ss.slots||[]).forEach(function(s){slotById[s.id]=s;});
  var agg={};targets.forEach(function(t){agg[t.id]={overall:{c:0,op:0},subj:{},bucket:{Morning:{c:0,op:0},Lunch:{c:0,op:0},Afternoon:{c:0,op:0}}};});
  Object.keys(ss.log||{}).forEach(function(d){
    if(d<ovF||d>ovT)return;
    var wd=_ssWeekday(d);var _tt=_ssTT(ss,d),_sm=_tt===ss?slotById:_ssSlotMap(_tt);var grid=(_tt.grid&&_tt.grid[wd])||{};var cells=(ss.log[d].cells)||{};
    Object.keys(cells).forEach(function(k){
      var v=cells[k];if(v!=='C'&&v!=='P'&&v!=='-')return;
      var u=k.indexOf('_');if(u<0)return;var tid=k.slice(0,u),sid=k.slice(u+1);
      var a=agg[tid];if(!a)return;
      var subj=grid[sid]||'';var slot=_sm[sid];var bk=slot?_ssBucket(slot.time):null;
      var inc=function(o){if(v==='C'){o.c++;o.op++;}else{o.op++;}};
      inc(a.overall);
      if(subj){if(!a.subj[subj])a.subj[subj]={c:0,op:0};inc(a.subj[subj]);}
      if(bk){inc(a.bucket[bk]);}
    });
  });
  var diff=targets.map(function(t){
    var a=agg[t.id];if(a.overall.op===0)return '';
    var ov=_ssPctOf(a.overall);
    var subjRows=Object.keys(a.subj).sort(function(x,y){return _ssPctOf(a.subj[y])-_ssPctOf(a.subj[x]);}).map(function(nm){return _ssRow(nm,_ssPctOf(a.subj[nm]));}).join('');
    var bkRows=['Morning','Lunch','Afternoon'].filter(function(b){return a.bucket[b].op>0;}).map(function(b){return _ssRow(b,_ssPctOf(a.bucket[b]));}).join('');
    var hs=101,hSubj=null;Object.keys(a.subj).forEach(function(nm){var pp=_ssPctOf(a.subj[nm]);if(pp<hs){hs=pp;hSubj=nm;}});
    var hb=101,hBk=null;['Morning','Lunch','Afternoon'].forEach(function(b){if(a.bucket[b].op>0){var pp=_ssPctOf(a.bucket[b]);if(pp<hb){hb=pp;hBk=b;}}});
    var hardest=(hSubj||hBk)?'<div style="background:#faeeda;border:1px solid #FAC775;border-radius:6px;padding:6px 10px;font-size:.8rem;color:#633806;margin-top:8px">Hardest: '+(hSubj?'<b>'+esc(hSubj)+' ('+hs+'%)</b>':'')+(hSubj&&hBk?' &amp; ':'')+(hBk?'<b>'+hBk+' ('+hb+'%)</b>':'')+'</div>':'';
    return _ssMoCard('ft_'+t.id,esc(t.name),_ssRing(ov/100,ov+'%',ov),_ssMoStack(subjRows,bkRows)+hardest);
  }).join('');
  var rdiff=targets.filter(_ssIsRt).map(function(t){var a=_ssRtAgg(ss,t,function(d){return d>=ovF&&d<=ovT;});if(!a.all.n)return '';var sc=_ssScale(t),av=_ssAvg(a.all),fr=sc.max>sc.min?(av-sc.min)/(sc.max-sc.min):0;return _ssMoCard('rt_'+t.id,esc(t.name)+' <span style="color:#1f8ec4;font-weight:600">— average '+_ssAvgTxt(av)+' / '+sc.max+'</span>',_ssRing(fr,_ssAvgTxt(av),fr*100),_ssRtBody(a,t,false,true));}).join('');
  var _moHas=!!(diff||rdiff);
  if(!diff&&!rdiff)diff='<p style="font-size:.85rem;color:var(--muted)">No school-shadow data recorded between these dates.</p>';
  return '<div class="card"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px"><div class="section-title" style="flex:1;margin:0;min-width:90px">'+ic('chart-line',16)+' Overview</div>'+(_moHas?'<button type="button" class="btn btn-xs btn-outline no-print" onclick="_ssMoAll(true)">Open all</button><button type="button" class="btn btn-xs btn-outline no-print" onclick="_ssMoAll(false)">Close all</button>':'')+'<span class="no-print" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap"><label style="margin:0;display:inline-flex;align-items:center;gap:4px;font-size:.78rem;color:#6b7280">From<input type="date" value="'+ovF+'" max="'+ovT+'" onchange="_ssSetOv(\'from\',this.value)" style="width:auto"></label><label style="margin:0;display:inline-flex;align-items:center;gap:4px;font-size:.78rem;color:#6b7280">To<input type="date" value="'+ovT+'" min="'+ovF+'" onchange="_ssSetOv(\'to\',this.value)" style="width:auto"></label></span><span class="print-only" style="font-size:.8rem;color:#4b5563">'+esc(fmtDateShort(ovF))+' \u2013 '+esc(fmtDateShort(ovT))+'</span></div>'
    +(diff?'<div class="section-title" style="font-size:.8rem">First-trial difficulty</div>'+diff:'')+(rdiff?'<div class="section-title" style="font-size:.8rem">Ratings — average</div>'+rdiff:'')
    +'</div>';
}
var _ssFreshKey='';
function renderSchoolShadowTab(){
  const c=_ssClient();const ss=_ssGet();const canSetup=_ssCanSetup();
  const _isTherapist=_ssCanRecord();
  const _sess=getSessState();
  const active=_isTherapist&&_sess.started&&_sess.clientId===selectedClientId&&_sess.setting==='shadow';
  if(active){var _fk=_sess.clientId+'|'+_sess.date+'|'+(_sess.sessTime||'');if(_ssFreshKey!==_fk){_ssFreshKey=_fk;try{if(typeof _checkFreshness==='function')setTimeout(_checkFreshness,400);}catch(e){}}} // v-DS: show the 'updated elsewhere' bar at once
  const _liveDate=(_sess.started&&_sess.clientId===selectedClientId&&_sess.date)?_sess.date:_todayLocal();
  const _todayStr=_todayLocal();
  const date=(!active&&_ssViewDate)?_ssViewDate:_liveDate;
  _ssDate=date;const wd=_ssWeekday(date);
  // v-DL: editing a past School day (grid boxes + NET) — see _ssGridEditGo
  const editing=!active&&_ssEditOn()&&_ssCanEditDay(date);const _cellsOn=active||editing;
  const slots=_ssSortSlots(ss.slots);const targets=ss.targets||[];
  const ttGtc='84px repeat(5,minmax(96px,1fr)) 26px';
  let h='<div class="ss-tab"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">'+ic('school',20)+' School Shadow — '+esc(c.name)+'</h3>';
  var _canSSNote=['admin','supervisor','director'].includes(currentUser.role)&&!_ssTxMode();
  // v-DG: shared notes look (add box on top, newest on top, scroll box); add/edit/delete handlers unchanged
  var _ssNoteCards=_noteFeed((ss.notes||[]).map(function(nn,k){return {n:nn,i:k,tag:nn.role?'<span>('+esc(nn.role)+')</span>':'',btns:_canSSNote?_nfBtns('_ssNoteEdit(\''+nn.id+'\')','_ssDelNoteAsk(\''+nn.id+'\')'):''};}),{tone:'ss'});
  var _ssNoteAdd=_canSSNote?_noteAddBox('ssn-note-in','Overlap overview / recommendations for the team...','onclick="_ssAddNote()"'):'';
  // v-DR: the pieces are collected first, then laid out in sections per role (see the end of this function)
  var _obsH='<div class="card"><div class="section-title">'+ic('message',16)+' Supervisor observation notes</div>'+_ssNoteAdd+_ssNoteCards+'</div>',_recH=_ssRecsCard(ss),_subjH=_ssSubjCard(ss),_setupH='';
  if(canSetup){
    var ttHead='<div style="display:grid;grid-template-columns:'+ttGtc+';gap:6px;margin-bottom:6px;font-size:.72rem;font-weight:700;color:#234b63"><span style="text-align:center">Time</span>'+_SS_DAYS.map(function(d){return '<span style="text-align:center">'+_SS_DAYLABEL[d].slice(0,3)+'</span>';}).join('')+'<span></span></div>';
    var rows=slots.map(function(s){var subs=_SS_DAYS.map(function(d){return '<input type="text" data-day="'+d+'" data-slot="'+s.id+'" value="'+esc((ss.grid[d]||{})[s.id]||'')+'" onchange="_ssGridSet(this)" placeholder="—" style="width:100%;font-size:.8rem;padding:4px 6px;box-sizing:border-box">';}).join('');return '<div style="display:grid;grid-template-columns:'+ttGtc+';gap:6px;align-items:center;margin-bottom:6px"><input type="text" data-id="'+s.id+'" value="'+esc(s.time||'')+'" onchange="_ssSlotTime(this)" placeholder="8:00" style="width:100%;font-size:.8rem;padding:4px 6px;text-align:center;box-sizing:border-box">'+subs+'<button type="button" class="su-ib del" data-id="'+s.id+'" onclick="_ssSlotDel(this)" title="Delete this time row" aria-label="Delete this time row">'+ic('x',16)+'</button></div>';}).join('');
    if(!slots.length)rows='<p style="font-size:.8rem;color:var(--muted);margin:4px 0">No periods yet — add a time row.</p>';
    var _ssStBadge=function(st){return st==='mastered'?'<span class="su-b mast">MASTERED</span>':st==='on_hold'?'<span class="su-b hold">ON HOLD</span>':'';};
    var _ssBtns=function(id,st,editFn,statFn,delFn){var b='<button type="button" class="su-ib" title="Edit" aria-label="Edit" data-id="'+id+'" onclick="'+editFn+'(this.dataset.id)">'+ic('pencil',16)+'</button>';if((st||'active')==='active'){b+='<button type="button" class="su-ib ok" title="Mastered" aria-label="Mastered" data-id="'+id+'" data-st="mastered" onclick="'+statFn+'(this)">'+ic('check',16)+'</button><button type="button" class="su-ib hold" title="Hold" aria-label="Hold" data-id="'+id+'" data-st="on_hold" onclick="'+statFn+'(this)">'+ic('pause',16)+'</button>';}else{b+='<button type="button" class="su-ib" title="Reactivate" aria-label="Reactivate" data-id="'+id+'" data-st="active" onclick="'+statFn+'(this)">'+ic('undo',16)+'</button>';}b+='<button type="button" class="su-ib del" title="Delete" aria-label="Delete" data-id="'+id+'" onclick="'+delFn+'(this)">'+ic('trash',16)+'</button>';return b;};
    var tgtChips=targets.map(function(t){var st=t.status||'active';return '<div class="su-row"><span class="su-nm">'+esc(t.name)+'</span>'+_ssRtTag(t)+_ssStBadge(st)+'<span class="su-bt">'+_ssBtns(t.id,st,'_ssTargetModal','_ssSetTargetStatus','_ssTargetDel')+'</span></div>';}).join('');
    var netChips=(ss.net||[]).map(function(nn){var st=nn.status||'active';return '<div class="su-row"><span class="su-nm"><b>'+esc(nn.name)+'</b>'+(nn.sd?'<span class="su-sd"> · SD: '+esc(nn.sd)+'</span>':'')+'</span>'+_ssStBadge(st)+'<span class="su-bt">'+_ssBtns(nn.id,st,'_ssNetModal','_ssSetNetStatus','_ssNetDel')+'</span></div>';}).join('');
    _setupH='<div class="card">'+_ssYearsBanner(ss)
      +'<div><div class="section-title">Weekly timetable</div><div style="overflow-x:auto"><div style="min-width:620px">'+ttHead+rows+'</div></div><button type="button" class="btn btn-xs btn-outline su-add" style="margin-top:4px" onclick="_ssSlotAdd()">'+ic('plus',14)+' Add time row</button><p style="font-size:.72rem;color:var(--muted);margin-top:6px">Enter the time once on the left, then type each day’s subject. Blank = no class that period. Rows sort by time; morning/lunch/afternoon set from the time.</p></div>'
      +'<div style="margin-top:14px"><div class="section-title">School targets (first trial or rating)</div>'+(tgtChips||'<p style="font-size:.8rem;color:var(--muted);margin-bottom:6px">No targets yet.</p>')+'<button type="button" class="btn btn-xs btn-outline su-add" onclick="_ssTargetModal()">'+ic('plus',14)+' Add target</button></div>'
      +'<div style="margin-top:14px"><div class="section-title">NET targets (% correct)</div>'+(netChips||'<p style="font-size:.8rem;color:var(--muted);margin-bottom:6px">No NET targets yet.</p>')+'<button type="button" class="btn btn-xs btn-outline su-add" onclick="_ssNetModal()">'+ic('plus',14)+' Add NET target</button></div>'
      +_ssYearsList(ss)
      +'</div>';
  }
  // v-DL: a past day also shows the periods / targets / NET targets that have data that day (even if the timetable changed or the target is no longer active)
  const _dayCells=((ss.log&&ss.log[date])||{}).cells||{};const _dayNet=((ss.netLog&&ss.netLog[date])||{}).data||{};
  const _ttd=_ssTT(ss,date),_ttSlots=_ttd===ss?slots:_ssSortSlots(_ttd.slots),_ttGrid=(_ttd.grid&&_ttd.grid[wd])||{};
  const periods=_ttSlots.filter(function(s){return ((_ttGrid[s.id])||'').trim()||(!active&&Object.keys(_dayCells).some(function(k){return _dayCells[k]&&k.slice(-(s.id.length+1))==='_'+s.id;}));}).map(function(s){return {id:s.id,time:s.time,subject:_ttGrid[s.id]};});
  const dTargets=targets.filter(function(t){return (t.status||'active')==='active'||(!active&&Object.keys(_dayCells).some(function(k){return _dayCells[k]&&k.indexOf(t.id+'_')===0;}));});
  const activeNet=(ss.net||[]).filter(function(x){return (x.status||'active')==='active'||(!active&&!!_dayNet[x.id]);});
  const entry=(ss.log&&ss.log[date])||{cells:{}};const cells=entry.cells||{};
  var _recDates=Array.from(new Set([].concat(Object.keys(ss.log||{}),Object.keys(ss.netLog||{})))).filter(Boolean).sort().reverse();
  var _recBy=(entry&&entry.tx)?('<span style="font-size:.72rem;color:#234b63;background:#eef6fb;border:1px solid #cfe6f5;border-radius:999px;padding:2px 9px;white-space:nowrap">'+ic('pencil',12)+' Recorded by '+esc(_ssByNames(entry))+(entry.edBy?(' \u00b7 edited by '+esc((''+entry.edBy).split(' ')[0])):'')+'</span>'):'';
  var _dpick=(!active&&!editing)?('<div class="no-print" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px"><input type="date" value="'+date+'" max="'+_todayStr+'" onchange="_ssSetViewDate(this.value)" style="width:auto;font-size:.8rem;padding:2px 6px">'+(_recDates.length?('<select onchange="if(this.value)_ssSetViewDate(this.value)" style="width:auto;font-size:.78rem;padding:2px 6px"><option value="">Recorded days\u2026</option>'+_recDates.map(function(dk){return '<option value="'+dk+'"'+(dk===date?' selected':'')+'>'+esc(fmtDateShort(dk))+((ss.log&&ss.log[dk]&&ss.log[dk].tx)?(' \u00b7 '+esc((''+ss.log[dk].tx).split(' ')[0])):'')+'</option>';}).join('')+'</select>'):'')+((date!==_todayStr)?'<button type="button" class="btn btn-xs btn-outline" onclick="_ssSetViewDate(\'\')">Today</button>':'')+'</div>'):'';
  var _head=h;h='';
  h+='<div class="card" id="ss-daylog"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:'+(_recBy?'10':'0')+'px"><div style="flex:1"></div>'+_recBy+'</div>'+_dpick;
  if(editing)h+='<div class="no-print" style="background:#fff7e0;border:1px solid #f0d58a;color:#7a5a00;border-radius:8px;padding:8px 12px;font-size:.82rem;margin-bottom:10px">'+ic('pencil',15)+' <b>Editing '+fmtDateShort(date)+'</b>. Tap boxes or change NET numbers below, then press <b>Save changes</b>. Only what you change is updated.'+_ssEditBtns()+'</div>';
  else if(!active&&date!==_todayStr)h+='<div class="no-print" style="background:#eef6fb;border:1px solid #cfe6f5;color:#234b63;border-radius:8px;padding:6px 10px;font-size:.8rem;margin-bottom:10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="flex:1">Viewing '+fmtDateShort(date)+' \u2014 past day, read only.</span>'+((!_sess.started&&_ssCanEditDay(date)&&_ssDayHasData(date))?'<button type="button" class="btn btn-xs btn-outline" onclick="_ssGridEditGo(\''+date+'\')">'+ic('pencil',14)+' Edit this day</button>':'')+'</div>';
  if(!active&&!editing)h+='<div style="background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:8px;padding:8px 12px;font-size:.82rem;margin-bottom:10px">'+(_isTherapist?ic('player-play',14)+' Start a session with Type = School Shadow to record data. You can still review below.':((['supervisor','director'].includes(currentUser.role)&&(!isViewOnly()||_coverMode(selectedClientId)==='record'))?ic('player-play',14)+' To record school shadow data, press Start Session (as therapist) and choose Shadow. You can still review below.':ic('eye',14)+' Read only — school shadow data is recorded by therapists during a School Shadow session.'))+'</div>';
  if(!dTargets.length){h+='<p style="color:var(--muted);font-size:.85rem">'+(targets.length?'No active targets — all mastered or on hold.':'No school targets yet.'+(canSetup?' Add them in setup above.':''))+'</p>';}
  else if(!periods.length){h+='<p style="color:var(--muted);font-size:.85rem">No timetable for '+(_SS_DAYLABEL[wd]||wd)+' yet.'+(canSetup?' Add it in setup above.':'')+'</p>';}
  else{
    const gtc='1.5fr repeat('+dTargets.length+',minmax(125px,1fr))';
    var head='<div style="display:grid;grid-template-columns:'+gtc+';gap:5px;background:#eef6fb;padding:7px 8px;font-size:.72rem;font-weight:700;color:#234b63;border-radius:6px 6px 0 0"><span>Period</span>'+dTargets.map(_ssHeadCell).join('')+'</div>';
    var lastB='';var body='';
    periods.forEach(function(pp){var b=_ssBucket(pp.time);if(b!==lastB){body+='<div style="background:#fafbfc;padding:3px 8px;font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#94a0ae;border-top:1px solid #eef1f4;border-bottom:1px solid #eef1f4">'+b+'</div>';lastB=b;}var cc=dTargets.map(function(t){var _ck=t.id+'_'+pp.id;return _ssCellHtml(t.id,pp.id,cells[_ck]||'',_cellsOn,t,(entry.codes||{})[_ck]||'',t.name+' \u00b7 '+(pp.time||'')+(pp.subject?' '+pp.subject:''));}).join('');body+='<div style="display:grid;grid-template-columns:'+gtc+';gap:5px;align-items:center;padding:4px 8px;border-bottom:1px solid #f2f4f6"><span style="font-size:.78rem"><strong style="color:#1f2733">'+esc(pp.time||'')+'</strong> <span style="color:#4b5563">'+esc(pp.subject||'')+'</span></span>'+cc+'</div>';});
    var pctRow='<div style="display:grid;grid-template-columns:'+gtc+';gap:5px;background:#f5f6f8;padding:7px 8px;font-weight:700;border-radius:0 0 6px 6px"><span style="font-size:.78rem" title="Independent (C) ÷ opportunities (C + prompted + I). N/A is not counted.">Daily % <span style="color:#94a0ae;font-weight:400">ⓘ</span></span>'+dTargets.map(function(t){return '<span class="ss-pct" data-t="'+t.id+'" style="text-align:center;font-size:.82rem;color:#1f8ec4">'+_ssPct(cells,t,periods)+'</span>';}).join('')+'</div>';
    h+='<div style="overflow-x:auto"><div id="ss-grid" style="min-width:'+(170+dTargets.length*130)+'px;border:1px solid #e6e9ee;border-radius:8px;overflow:hidden">'+head+body+pctRow+'</div></div>'
      +'<div style="margin-top:8px"><div style="display:flex;gap:12px 18px;font-size:.74rem;color:#4b5563;flex-wrap:wrap;align-items:center">'
        +'<span style="display:inline-flex;align-items:center;gap:6px"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:20px;border-radius:4px;font-weight:700;font-size:.72rem;background:#e2f2df;color:#2f6b2c;border:1px solid #9fce97">C</span>independent</span>'
        +'<span style="display:inline-flex;align-items:center;gap:6px"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:20px;border-radius:4px;font-weight:700;font-size:.72rem;background:#fbeecb;color:#8a6410;border:1px solid #e8c14e">FP</span>prompted (the code shows which prompt)</span>'
        +'<span style="display:inline-flex;align-items:center;gap:6px"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:20px;border-radius:4px;font-weight:700;font-size:.72rem;background:#fbe0da;color:#b23a2a;border:1px solid #e6b3aa">I</span>did not perform \u00b7 <b>NR</b> no response (counts as I)</span>'
        +'<span style="display:inline-flex;align-items:center;gap:6px"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:28px;height:20px;border-radius:4px;font-weight:700;font-size:.66rem;background:#eef1f4;color:#6b7280;border:1px solid #d5dae1">N/A</span>no opportunity</span>'
      +'</div>'
      +_ssRtLegend(dTargets)
      +'<div style="font-size:.72rem;color:#6b7280;margin-top:6px"><b style="color:#1f8ec4">Daily %</b> = independent (C) ÷ opportunities (C + prompted + I). N/A doesn’t count. Rating targets show the average rating instead (blank and N/A don’t count).</div>'+(_cellsOn?'<div class="no-print" style="font-size:.72rem;color:#6b7280;margin-top:4px">Tap a box to choose the result (C, I, NR, N/A) or the prompt used. Rating boxes: choose a number or N/A. Clear empties the box.</div>':'')+(_cellsOn?_pkCheatHtml():'')+'</div>';
    if(active)h+='<button type="button" class="btn btn-primary" style="margin-top:10px" onclick="_ssSaveAll()">Save day</button>';
    else if(editing)h+=_ssEditBtns();
  }
  h+='</div>';
  var _dayH=h;h='';var _tnH=_ssSchoolNotesCard(ss);
  var _netToday=(ss.netLog&&ss.netLog[date])?(ss.netLog[date].data||{}):{};
  var _netBy=(ss.netLog&&ss.netLog[date]&&ss.netLog[date].tx)?(' <span style="font-size:.7rem;color:#234b63;background:#eef6fb;border:1px solid #cfe6f5;border-radius:999px;padding:1px 8px;font-weight:600;white-space:nowrap;vertical-align:middle">\u270e '+esc(_ssByNames(ss.netLog[date]))+'</span>'):'';
  h+='<div class="card"><div class="section-title">'+(_SS_DAYLABEL[wd]||wd)+', '+fmtDateShort(date)+_netBy+'</div>';
  if(!activeNet.length){h+='<p style="color:var(--muted);font-size:.85rem">'+((ss.net||[]).length?'No active NET targets — all mastered or on hold.':'No NET targets yet.'+(canSetup?' Add them in setup above.':''))+'</p>';}
  else{
    var _netCards=activeNet.map(function(nn){var _pts=_ssNetPts(ss.netLog&&ss.netLog[date],nn.id);var ea;
      if(active){var _my=_ssSessId(),_mine=_pts.filter(function(p){return p.sid===_my;})[0],_earlier=_pts.filter(function(p){return p!==_mine;}); // recording: my own point is editable, earlier sessions' points are read only
        ea=(_earlier.length?'<div style="font-size:.68rem;color:#94a0ae;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin:0 0 2px">Earlier today</div>'+_earlier.map(_ssNetPill).join('')+'<div style="font-size:.68rem;color:#94a0ae;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin:8px 0 2px">This session</div>':'')+_ssNetBox(nn.id,'',_mine,'');}
      else if(editing){ea=_pts.map(function(p,i){return _ssNetBox(nn.id,p.sid||'',p,p.tx?(''+p.tx).split(' ')[0]:('#'+(i+1)));}).join('')+_ssNetBox(nn.id,'new',null,'Add a point');} // one row per saved point + one blank row
      else{ea=_pts.length?_pts.map(_ssNetPill).join(''):'<div style="font-size:.82rem;color:var(--muted)">no entry yet</div>';}
      var _graph=(function(){var pts=_ssNetGraph(ss.netLog,nn.id,'','');return pts.length?('<div style="margin-top:10px;border-top:1px solid #f2f4f6;padding-top:8px"><div style="font-size:.68rem;color:#94a0ae;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin-bottom:2px">Trend · % correct over time</div>'+_svgChart(pts,{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#1f8ec4',scroll:true})+'<div style="font-size:.68rem;color:#6b7280;margin-top:2px"><span style="color:#22c55e;font-weight:700">– –</span> 80% mastery</div></div>'):'';})();return '<div style="border:1px solid #e6e9ee;border-radius:8px;margin-bottom:10px;overflow:hidden"><div class="ss-sdh"><div style="font-weight:700;font-size:.9rem;color:#234b63">'+esc(nn.name)+'</div>'+(nn.sd?'<div style="font-size:.74rem;color:#6b7280;margin-top:2px">SD: '+esc(nn.sd)+(nn.r?' · R: '+esc(nn.r):'')+'</div>':'')+'</div><div style="padding:10px 12px">'+_ssNotesBlock(ss,nn,'net')+ea+_graph+'</div></div>';}).join('');
    h+=_netCards;if(active)h+='<button type="button" class="btn btn-primary" style="margin-top:6px" onclick="_ssSaveAll()">Save NET</button>';else if(editing)h+=_ssEditBtns();
  }
  h+=_ssStatusLists(ss.net,'net');
  h+='</div>';
  var _netH=h;h='';
  if(active)h+='<div class="card"><p style="font-size:.76rem;color:var(--muted);margin:0 0 6px">A note about today’s shadow — saved when you End &amp; Save; the team reads it under School Shadow session notes below.</p><textarea id="ss-sess-notes" rows="3" placeholder="How today went, anything the team should know..." style="font-size:.84rem" oninput="var _st=getSessState();_st._ssNote=this.value;setSessState(_st);">'+esc((getSessState()._ssNote)||'')+'</textarea></div>';
  var _sessH=h;h=_head;
  // v-DR: one screen per role (look and order only; who may write what is unchanged)
  var _sup=['admin','supervisor','director'].includes(currentUser.role)&&!_ssTxMode();
  var _sv=getSupState();var _visit=!!(_sv&&_sv.started&&_sv.clientId===selectedClientId);
  var m=_sup?(_visit?'sv':'s'):(active?'tl':'t');
  var _sn=[].concat(ss.notes||[],_ssMapList(ss.recs)).map(function(x){return x&&x.date;}).filter(Boolean).sort();
  var _snR=_sn.length?(_sn.length+' note'+(_sn.length!==1?'s':'')+' \u00b7 latest '+fmtDateShort(_sn[_sn.length-1])):'No notes yet';
  var _dayT=(active||editing)?ic('pencil',16)+' School day \u2014 tap the boxes':ic('calendar',16)+' Daily log';
  var _dayR=(_SS_DAYLABEL[wd]||wd)+', '+fmtDateShort(date);
  var _subj=_ssSec('subj',m,ic('book',16)+' Observation notes by subject','',_subjH,m==='sv',true);
  var _prog=_ssSec('chk',m,ic('clipboard',16)+' School checklist','',_ssChecklist(ss),m!=='tl',true)+_ssSec('mo',m,ic('chart-line',16)+' Overview','',_ssMonthlyOverview(ss),m!=='tl',true);
  if(_sup){
    h+=_ssSec('sup',m,ic('info-circle',16)+' From the supervisor',_snR,_obsH+_recH,true,false,_ssHasFd(['ssn-note-in','ss-rec-in']));
    h+=_ssSec('setup',m,ic('settings',16)+' Timetable &amp; targets setup','',_setupH,true);
    h+=_ssSec('tn',m,ic('list-details',16)+' Target by period',_ssTbpCount(ss),_tnH,false,true);
    h+=_ssGrp('School days',_ssSec('day',m,_dayT,_dayR,_dayH,false,false,editing)+_ssSec('net',m,ic('target',16)+' NET targets (% correct)','',_netH,false,false,editing));
  }else{
    h+=_ssSec('sup',m,ic('info-circle',16)+' From the supervisor',_snR+' \u00b7 read only',_obsH+_recH,false);
    h+=_ssSec('tn',m,ic('list-details',16)+' Target by period',_ssTbpCount(ss),_tnH,false,true);
    h+=_ssGrp(active?('Today \u00b7 '+_dayR):'School days',_ssSec('day',m,_dayT,active?'':_dayR,_dayH,true,false,editing)+_ssSec('net',m,ic('target',16)+' NET targets (% correct)','',_netH,true,false,editing)+_ssSec('sess',m,ic('message',16)+' Session note (for the team)','',_sessH,true,true));
  }
  var _txn=_ssSessNotesFeed();
  h+=_ssGrp('Notes by subject',_subj+(_txn?_ssSec('txn',m,ic('messages',16)+' School Shadow session notes',_txn.n+' note'+(_txn.n!==1?'s':''),_txn.h,false,true):''));
  h+=_ssGrp('Progress',_prog);
  h+='</div>';
  return h;
}
// v-ES (supervisor feedback 16 Dec 2026): the therapists' School Shadow "Session note (for the team)" list, moved here from the Team Notes tab.
// Look only: same notes (sessions with setting 'shadow' and a note), same shared notes look, newest on top. Returns null when there are none.
function _ssSessNotesFeed(){
  var list=DB.sessions.filter(function(s){return s.clientId===selectedClientId&&s.notes&&(''+s.notes).trim()&&(s.setting||'therapy')==='shadow';});
  if(!list.length)return null;
  return {n:list.length,h:_noteFeed(list.map(function(s){return {n:{id:s.id,date:String(s.date||s.createdAt||'').slice(0,10),createdAt:s.createdAt},who:_nfWho({txName:s.txName}),body:formatNoteText(s.notes)};}),{tone:'team'})};
}
// v-DR: School Shadow sections look like the 1:1 lesson cards (blue bar, open / close). Open state is kept per screen (m) while the app is open.
var _ssSecOpen={};
function _ssSec(k,m,title,right,body,def,one,force){
  if(!body)return '';var key=m+':'+k;var op=force?true:((key in _ssSecOpen)?_ssSecOpen[key]:def);
  return '<details class="ss-sec'+(one?' ss-one':'')+'" data-k="'+key+'"'+(op?' open':'')+' ontoggle="_ssSecOpen[this.dataset.k]=this.open"><summary class="ss-sh"><span class="det-arrow">\u25b6</span><span class="ss-st">'+title+'</span>'+(right?'<span class="ss-sr">'+esc(right)+'</span>':'')+'</summary><div class="ss-sb">'+body+'</div></details>';
}
function _ssGrp(t,secs){return secs?('<div class="ss-grp">'+esc(t)+'</div>'+secs):'';}
function _ssHasFd(ids){try{return ids.some(function(id){return !!localStorage.getItem('care_fd:'+selectedClientId+':'+id);});}catch(e){return false;}} // a typed note waiting in a box: open its section
// printing shows every section; the open / closed state comes back afterwards
window.addEventListener('beforeprint',function(){Array.prototype.forEach.call(document.querySelectorAll('details.ss-sec:not([open])'),function(d){d.open=true;d.setAttribute('data-pc','1');});});
window.addEventListener('afterprint',function(){Array.prototype.forEach.call(document.querySelectorAll('details.ss-sec[data-pc]'),function(d){d.removeAttribute('data-pc');d.open=false;});});
