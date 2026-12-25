// ── Progress Report (Report tab, v-FQ). READ-ONLY: this file only reads DB and draws / prints. It never saves, merges or edits anything. ──
// Readers: supervisors and directors on screen; the printed page is for parents, insurance, schools and doctors, so every label here is a plain
// word (no Acquisition / DT / C P I / NET / BIP). Names of lessons and targets, and the notes, print as staff typed them.
// One period (From - To) rules the whole page. Statuses are "as of" the To date, like the Day report (a past report must not use today's status).
// Points: one point = one day (the average when a day has more than one session); a period over 100 days = one point per week.
// "a to b" = average of the first 3 days and of the last 3 days with data in the period (needs 6 days). The screen state is never saved.
var _PR={cid:'',w:13,from:'',to:'',inc:{l:1,b:1,s:1,t:1,p:1,g:0},open:{},got:{}};
var _PR_PARTS=[['l','1:1 therapy'],['b','Behavior'],['s','School'],['t','Toilet training'],['p','Parent notes'],['g','General notes (staff)']];

// ---------- small helpers ----------
function _prInit(cid){
  if(_PR.cid!==cid){_PR.cid=cid;_PR.w=13;_PR.inc={l:1,b:1,s:1,t:1,p:1,g:0};_PR.open={};_PR.from='';}   // a new child starts from the standard choices (General notes off)
  if(!_PR.from){_PR.to=_todayLocal();_PR.from=_drDaysBefore(_PR.to,_PR.w*7-1);}
}
function _prIn(d){return !!d&&d>=_PR.from&&d<=_PR.to;}
function _prWeekly(){return Math.round((new Date(_PR.to+'T00:00')-new Date(_PR.from+'T00:00'))/864e5)>100;}
function _prMonday(d){var t=new Date(d+'T00:00');return _drDaysBefore(d,(t.getDay()+6)%7);}
function _prAvg(a,k){return a.reduce(function(x,p){return x+p[k||'y'];},0)/a.length;}
function _prR1(v){return Math.round(v*10)/10;}
// rows [{date,y,y2?,iv?}] -> one row per day / week (iv = after "plan started": never mixed with the days before it), oldest first
// sg = number of phase lines before it: points on two sides of a line are never averaged together
function _prGroup(rows,key,sum){
  var by={},ord=[];
  rows.forEach(function(r){var k=key(r.date)+(r.iv?'|i':'')+(r.sg?'|'+('00'+r.sg).slice(-3):'');if(!by[k]){by[k]=[];ord.push(k);}by[k].push(r);});
  ord.sort();
  return ord.map(function(k){var a=by[k],n=sum?1:a.length,t=function(f){return a.reduce(function(x,p){return x+p[f];},0)/n;};
    var o={date:k.split('|')[0],y:t('y')};if(a[0].y2!=null)o.y2=t('y2');if(a[0].iv)o.iv=true;if(a[0].sg!=null)o.sg=a[0].sg;return o;});
}
function _prByDay(rows,sum){return _prGroup(rows,function(d){return d;},sum);}
function _prByWeek(days){return _prGroup(days,_prMonday);}
function _prDots(days,round){var a=_prWeekly()?_prByWeek(days):days;return a.map(function(p){var o=Object.assign({},p);o.y=round?round(p.y):Math.round(p.y);if(p.y2!=null)o.y2=Math.round(p.y2);return o;});}
function _prSvg(pts,o,print){return _svgChart(pts,Object.assign({maxPts:500,tidy:1,readable:!print&&window.innerWidth<640},o));}
// change text. fmt = how to write a value; th = smallest difference that counts as a change; good: 1 = up is good, -1 = down is good, 0 = no colour
function _prChange(days,fmt,th,good){
  if(!days.length)return '<span class="pr-ch pr-eq">no data in this period</span>';
  var last=_prAvg(days.slice(-3));
  if(days.length<6)return '<span class="pr-ch">Latest <b>'+fmt(last)+'</b> <span class="pr-eq">('+days.length+' day'+(days.length===1?'':'s')+' of data)</span></span>';
  var first=_prAvg(days.slice(0,3)),d=last-first,same=Math.abs(d)<th;
  var cls=(same||!good)?'pr-eq':((d>0)===(good>0)?'pr-up':'pr-dn');
  return '<span class="pr-ch"><span class="pr-eq">'+fmt(first)+' to</span> <b>'+fmt(last)+'</b> <span class="'+cls+'">'+(same?'\u2192 steady':d>0?'\u2191 up':'\u2193 down')+'</span></span>';
}
function _prRow(name,meta,change,graph,after){
  return '<div class="pr-t"><div class="pr-th"><b>'+esc(name)+'</b>'+(meta?'<span class="pr-m">'+meta+'</span>':'')+change+'</div>'+graph+(after||'')+'</div>';
}
function _prPct(v){return Math.round(v)+'%';}

// ---------- 1:1 lessons ----------
function _prPhaseAt(l,D){ // lesson phase on date D, from the dated phase log
  var L=(l.phaseLog||[]).filter(function(e){return e&&e.date;}).slice().sort(function(a,b){return a.date.localeCompare(b.date);});
  var b=L.filter(function(e){return e.date<=D;}),a=L.filter(function(e){return e.date>D;});
  return (a.length?(b.length?b[b.length-1].to:a[0].from):l.phase)||'acquisition';
}
// status of a target on date D: 'm' mastered, 'h' on hold, 'a' being taught, 'x' archived lesson, '' not started yet
function _prStat(l,t,D){
  if(t.introducedDate&&t.introducedDate>D)return '';
  if(t.status==='mastered'&&!(t.masteredDate&&t.masteredDate>D))return 'm';
  var ph=_prPhaseAt(l,D);
  if(ph==='archived')return 'x';
  if(ph==='hold')return 'h';
  if(t.status==='on_hold'&&!(t.heldDate&&t.heldDate>D))return 'h';
  if(t.resumedDate&&t.resumedDate>D&&t.heldDate&&t.heldDate<=D&&t.heldDate<t.resumedDate)return 'h';
  if(t.status==='not_started')return '';
  return 'a';
}
function _prTargets(cid){
  var out=[];
  (DB.lessons||[]).filter(function(l){return l.clientId===cid;}).forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){
    if(_isStimT(t))return;out.push({l:l,sd:sd,t:t,s:_prStat(l,t,_PR.to)});});});});
  return out;
}
function _prEntries(ss,lid,tid){var out=[];ss.forEach(function(s){(s.lessonData||[]).forEach(function(ld){if(ld.lessonId!==lid)return;(ld.targets||[]).forEach(function(td){if(td.targetId===tid&&!td.na)out.push({date:s.date,at:_sessSavedAt(s),h:s.sessTime,td:td});});});});return out;}
function _prTargetRow(x,ss,print){
  var t=x.t,l=x.l,E=_prEntries(ss,l.id,t.id),ty=t.dataType,goal=(l.masteryRule&&l.masteryRule.pct)||80;
  var st=_prIn(t.introducedDate)?' \u00b7 started '+_drFmtD(t.introducedDate):'';
  // phase lines in plain words (m.w), never the staff label; each point carries the number of lines before it (sg)
  var G=[];
  var val=function(f){var r=[];E.forEach(function(e){var v=f(e);if(v!=null&&isFinite(v))r.push({date:e.date,at:e.at,y:+v});});seg(r);return _prByDay(r);};
  var seg=function(r){G=_plGroups(_plAll(x.sd,t),r,{from:_PR.from,to:_PR.to});r.forEach(function(p,i){p.sg=G.filter(function(g){return g.idx<=i;}).length;});};
  var put=function(pts){return _plCols(pts,G.map(function(g,i){var k=0;while(k<pts.length&&pts[k].sg<=i)k++;return {idx:k,w:g.w,col:'#5b3fa8'};}),'w');};
  var why=function(){var L=[];G.forEach(function(g){g.items.forEach(function(m){L.push('<span><b>'+_drFmtD(m.date)+'</b> '+esc(m.w)+'</span>');});});return L.length?'<p class="pr-m pr-why">'+L.join('')+'</p>':'';};
  if(ty==='rating'){
    var rs=_rsOf(t),mn=rs.min,mx=rs.max,tk=[];for(var i=mn;i<=mx;i++)tk.push(i);
    var dr=val(function(e){return e.td.rating;});
    return _prRow(t.name,'Rating '+mn+' to '+mx+st,_prChange(dr,function(v){return _prR1(v)+' / '+mx;},(mx-mn)*.08,1),dr.length?_prSvg(put(_prDots(dr,_prR1)),{pl:1,phFit:1,min:mn,max:mx,ticks:tk,color:'#8b5cf6',mastery:_rsGoal(l,t)},print):'',why());
  }
  if(ty==='tally'){
    var dt=val(function(e){return e.td.count==null?null:e.td.count/(e.h||1);}),g=_tallyGoalHr(t);
    var top=Math.max.apply(null,dt.map(function(p){return p.y;}).concat([g||0,1]))*1.2;
    return _prRow(t.name,'Times per hour'+st,_prChange(dt,function(v){return _prR1(v)+' / hr';},Math.max(.2,top*.05),0),dt.length?_prSvg(put(_prDots(dt,_prR1)),{pl:1,phFit:1,min:0,max:top,ticks:[0,_prR1(top/2),_prR1(top)],suffix:'/hr',color:'#e6a71f',mastery:g},print):'',why());
  }
  if(ty==='checklist'){
    var F=[];E.forEach(function(e){var n=normFT(e.td.firstTrial);if(n==='C')F.push({date:e.date,at:e.at,y:2,color:'#4fa14a'});else if(n==='P')F.push({date:e.date,at:e.at,y:1,color:'#c98a12'});else if(n==='I')F.push({date:e.date,at:e.at,y:0,color:'#d84a3a'});});
    seg(F);var L=F.slice(-5),ok=L.filter(function(p){return p.y===2;}).length;
    return _prRow(t.name,'First try in each session'+st,F.length?'<span class="pr-ch">Correct in <b>'+ok+' of the last '+L.length+'</b></span>':_prChange([]),F.length?_prSvg(put(F),{pl:1,phFit:1,min:0,max:2,ticks:[0,1,2],tickLabel:function(v){return v===2?'Correct':v===1?'Helped':'Not yet';},color:'#1f8ec4'},print):'',why());
  }
  var dp=val(function(e){return e.td.pct;});
  return _prRow(t.name,(ty==='ta'?'% of steps done without help':'% correct')+st,_prChange(dp,_prPct,5,1),dp.length?_prSvg(put(_prDots(dp)),{pl:1,phFit:1,min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:goal,color:'#1f8ec4'},print):'',why());
}
function _prLessons(c,T,ss,print){
  var h='',li=function(x,right){return '<li><b>'+esc(x.t.name)+'</b> <em>'+esc(x.l.name)+'</em><span>'+right+'</span></li>';};
  var M=T.filter(function(x){return x.s==='m'&&_prIn(x.t.masteredDate);}).sort(function(a,b){return a.t.masteredDate.localeCompare(b.t.masteredDate);});
  if(M.length)h+='<div class="pr-les"><h3>Learned in this period</h3><ul class="pr-ml">'+M.map(function(x){return li(x,(x.t.introducedDate?_drFmtD(x.t.introducedDate)+' to ':'')+_drFmtD(x.t.masteredDate));}).join('')+'</ul></div>';
  (DB.lessons||[]).filter(function(l){return l.clientId===c.id;}).forEach(function(l){
    var A=T.filter(function(x){return x.l===l&&x.s==='a';}),ph=_prPhaseAt(l,_PR.to);
    var dd=[];ss.forEach(function(s){(s.lessonData||[]).forEach(function(ld){if(ld.lessonId===l.id&&ld.dtData&&ld.dtData.pct!=null)dd.push({date:s.date,y:ld.dtData.pct});});});dd=_prByDay(dd);
    if(ph==='archived'||ph==='hold'||(!A.length&&!dd.length))return;
    var hasD={},b='';A.forEach(function(x){hasD[x.t.id]=_prEntries(ss,l.id,x.t.id).length>0;});
    if(dd.length)b+=_prRow('Telling items apart','% correct, all targets together',_prChange(dd,_prPct,5,1),_prSvg(_prDots(dd),{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#1f8ec4'},print));
    b+=A.filter(function(x){return !dd.length||hasD[x.t.id];}).map(function(x){return _prTargetRow(x,ss,print);}).join('');
    h+='<div class="pr-les"><h3>'+esc(l.name)+'</h3>'+b+'</div>';
  });
  var H=T.filter(function(x){return x.s==='h';});
  if(H.length)h+='<div class="pr-les"><h3>On hold for now</h3><ul class="pr-ml">'+H.map(function(x){
    var d=x.t.heldDate||'';if(!d)(x.l.phaseLog||[]).forEach(function(e){if(e&&e.to==='hold'&&e.date<=_PR.to&&e.date>d)d=e.date;});
    return li(x,d&&d<=_PR.to?'since '+_drFmtD(d):'');}).join('')+'</ul></div>';
  // earlier skills: how many, and how the checks on them went in this period
  var before=T.filter(function(x){return x.s==='m'&&!_prIn(x.t.masteredDate);}).length,n=0,ok=0;
  ss.forEach(function(s){(s.lessonData||[]).forEach(function(ld){(ld.targets||[]).forEach(function(td){if(td.dataType==='maintenance'&&td.result){n++;if(normFT(td.result)==='C')ok++;}});});});
  if(before||n)h+='<div class="pr-les"><h3>Keeping learned skills</h3><p class="pr-p">'+[before?before+' skill'+(before===1?'':'s')+' learned before this period':'',n?'Checked '+n+' time'+(n===1?'':'s')+' to see that learned skills stay: correct '+ok+' time'+(ok===1?'':'s')+' ('+Math.round(ok/n*100)+'%)':''].filter(Boolean).join('. ')+'.</p></div>';
  return h||'<p class="pr-p pr-eq">No 1:1 targets or data in this period.</p>';
}

// ---------- behavior ----------
var _PR_MEAS={frequency:['Number of times a day','#d84a3a',''],duration:['Minutes','#1f8ec4','min'],rate:['Times per hour','#c98a12','/hr']};
function _prBehavior(c,B,print){
  var h='';
  B.forEach(function(b){_bipCtxList(b).forEach(function(cx){
    var logs=(DB.behaviors||[]).filter(function(x){return x.clientId===c.id&&x.bipId===b.id&&_ctx(x.setting)===cx&&_prIn(x.date);}).sort(function(p,q){return p.date.localeCompare(q.date);});
    var where=cx==='shadow'?'at school':'in 1:1 therapy',goal=(b.goalValue!=null&&b.goalValue!==''&&isFinite(+b.goalValue))?+b.goalValue:null,any=false;
    var base=_bipIsBase(b)?' \u00b7 still measuring, plan not started yet':'',imp=_bipImplDate(b);
    bipMeasList(b).forEach(function(m){
      var M=_PR_MEAS[m]||_PR_MEAS.frequency,rows=[];
      logs.forEach(function(x){var v=bipValForMeas(x,m);if(v!=null&&isFinite(v))rows.push({date:x.date,at:_bLogTs(x),y:+v,iv:_bipInterv(b,x)});});
      if(!rows.length)return;any=true;
      // phase lines in plain words (w), never the staff label
      rows.sort(function(p,q){return p.date.localeCompare(q.date)||p.at-q.at;});
      var G=_plGroups(_bipLines(b),rows,{from:_PR.from,to:_PR.to}),gi=0,ln=function(sg){for(;gi<G.length&&gi<sg;gi++)cols.push({brk:true,ph:true,label:_plTwo(G[gi].w),title:G[gi].w,col:'#5b3fa8'});},L=[];
      rows.forEach(function(p,i){p.sg=G.filter(function(g){return g.idx<=i;}).length;});
      G.forEach(function(g){g.items.forEach(function(q){L.push('<span><b>'+_drFmtD(q.date)+'</b> '+esc(q.w)+'</span>');});});
      var days=_prByDay(rows,m==='frequency'),pts=_prDots(days,_prR1);
      var top=Math.max.apply(null,pts.map(function(p){return p.y;}).concat([goal||0,1]))*1.2,cols=[],put=false,bk=(Array.isArray(b.breaks)?b.breaks:[]).filter(function(k){return k&&k.date;});
      pts.forEach(function(p,i){
        var prev=pts[i-1];
        if(prev){bk.forEach(function(k){if(k.date>prev.date&&k.date<=p.date)cols.push({brk:true,label:k.reason||'break'});});
          var gap=Math.round((new Date(p.date+'T00:00')-new Date(prev.date+'T00:00'))/864e5);if(gap>28&&!(cols[cols.length-1]||{}).brk)cols.push({brk:true,label:Math.round(gap/7)+' weeks'});}
        if(imp&&!put&&p.iv){put=true;if(prev)cols.push({brk:true,ph:true,label:'Plan started '+_drFmtD(imp)});}
        ln(p.sg||0);cols.push(p);});
      ln(G.length);
      var fmt=function(v){return _prR1(v)+(M[2]?(M[2]==='min'?' min':' / hr'):'');};
      h+=_prRow(b.name,M[0]+' \u00b7 '+where+base,_prChange(days,fmt,Math.max(.2,top*.05),-1),_prSvg(cols,{min:0,max:top,ticks:[0,_prR1(top/2),_prR1(top)],suffix:M[2],color:M[1],mastery:goal,phFit:1,pl:G.length?1:0},print),L.length?'<p class="pr-m pr-why">'+L.join('')+'</p>':'');
    });
    if(!any)h+=_prRow(b.name,where+base,_prChange([]),'');
    else if(b.goal||goal!=null)h+='<p class="pr-p"><strong>Goal:</strong> '+(b.goal?_rtInl(String(b.goal)):goal)+'</p>';
  });});
  return h||'<p class="pr-p pr-eq">No behavior plans.</p>';
}

// ---------- school (School Shadow) ----------
function _prSsStat(t){var D=_PR.to,s=t.status||'active';
  if(t.addedDate&&t.addedDate>D)return '';
  if(s==='mastered')return t.masteredDate&&t.masteredDate>D?'a':'m';
  if(s==='hold'||s==='on_hold')return t.heldDate&&t.heldDate>D?'a':'h';
  return (t.resumedDate&&t.resumedDate>D&&t.heldDate&&t.heldDate<=D&&t.heldDate<t.resumedDate)?'h':'a';}
function _prSchoolHas(c){var s=c&&c.schoolShadow;return !!(s&&((s.targets||[]).length||(s.net||[]).length));}
function _prSchool(c,print){
  var ss=c.schoolShadow,h='',done=[],held=[];
  var hardest=function(S,val,txt){var K=Object.keys(S).filter(function(k){return S[k].n>=3;});if(K.length<2)return '';K.sort(function(a,b){return val(S[a])-val(S[b]);});var lo=K[0],hi=K[K.length-1];
    return val(S[lo])===val(S[hi])?'':'<p class="pr-p">Hardest: <strong>'+esc(lo)+' '+txt(val(S[lo]))+'</strong> \u00b7 Best: <strong>'+esc(hi)+' '+txt(val(S[hi]))+'</strong></p>';};
  var side=function(t){var s=_prSsStat(t);if(s==='m'&&_prIn(t.masteredDate))done.push(t);if(s==='h')held.push(t);return s;};
  (ss.targets||[]).forEach(function(t){
    if(side(t)!=='a')return;
    if(_ssIsRt(t)){
      var sc=_ssScale(t),a=_ssRtAgg(ss,t,_prIn),tk=[];for(var v=sc.min;v<=sc.max;v++)tk.push(v);
      h+=_prRow(t.name,'Rating '+sc.min+' to '+sc.max,_prChange(a.days,function(v){return _prR1(v)+' / '+sc.max;},(sc.max-sc.min)*.08,1),a.days.length?_prSvg(_prDots(a.days,_prR1),{min:sc.min,max:sc.max,ticks:tk,color:'#b8683f'},print):'',hardest(a.subj,_ssAvg,function(v){return _ssAvgTxt(v)+' / '+sc.max;}));
      return;
    }
    var days=[],S={};
    Object.keys(ss.log||{}).filter(_prIn).sort().forEach(function(d){
      var cells=(ss.log[d]||{}).cells||{},tt=_ssTT(ss,d),grid=(tt.grid&&tt.grid[_ssWeekday(d)])||{},k=0,n=0;
      Object.keys(cells).forEach(function(q){var v=cells[q],u=q.indexOf('_');if(u<0||q.slice(0,u)!==t.id||(v!=='C'&&v!=='P'&&v!=='-'))return;n++;if(v==='C')k++;
        var sj=grid[q.slice(u+1)];if(sj){if(!S[sj])S[sj]={c:0,n:0};S[sj].n++;if(v==='C')S[sj].c++;}});
      if(n)days.push({date:d,y:k/n*100});});
    h+=_prRow(t.name,'% done without help',_prChange(days,_prPct,5,1),days.length?_prSvg(_prDots(days),{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#b8683f'},print):'',hardest(S,function(o){return o.c/o.n*100;},_prPct));
  });
  (ss.net||[]).forEach(function(t){
    if(side(t)!=='a')return;
    var d=_prByDay(_ssNetGraph(ss.netLog,t.id,_PR.from,_PR.to).filter(function(p){return p.y!=null;}).map(function(p){return {date:p.date,y:+p.y};}));
    h+=_prRow(t.name,'% correct in everyday moments',_prChange(d,_prPct,5,1),d.length?_prSvg(_prDots(d),{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#b8683f'},print):'');
  });
  var ul=function(ti,L,f){return L.length?'<div class="pr-les"><h3>'+ti+'</h3><ul class="pr-ml">'+L.map(function(t){return '<li><b>'+esc(t.name)+'</b><span>'+f(t)+'</span></li>';}).join('')+'</ul></div>':'';};
  h=ul('Learned in this period',done,function(t){return (t.addedDate?_drFmtD(t.addedDate)+' to ':'')+_drFmtD(t.masteredDate);})+h+ul('On hold for now',held,function(t){return t.heldDate?'since '+_drFmtD(t.heldDate):'';});
  return h||'<p class="pr-p pr-eq">No school targets or data in this period.</p>';
}

// ---------- toilet training ----------
function _prToiletHas(c){return _tlSchedList(c).length>0;}
function _prToilet(c,print){
  if(!(_tlState[c.id]&&_tlState[c.id].loaded))return '<p class="pr-p pr-eq">'+(_PR.got[c.id]==='wait'?'Loading the toilet records\u2026':'The toilet records could not be loaded just now. Please check the connection and open this page again.')+'</p>';
  var n=Math.round((new Date(_PR.to+'T00:00')-new Date(_PR.from+'T00:00'))/864e5)+1;
  var G=_tlGraphCols(_tlSavedList(c.id),c,_PR.to,n),days=G.cols.filter(function(p){return !p.brk;}),cols=G.cols;
  if(_prWeekly()){var marks=[];_tlPhaseMarks(c).forEach(function(m){if(m.date>=G.start&&m.date<=_PR.to)marks.push({date:m.date,p:{brk:true,ph:true,label:m.label,title:m.title}});});
    cols=[];var mi=0;_prDots(days).forEach(function(p){while(mi<marks.length&&marks[mi].date<=p.date)cols.push(marks[mi++].p);cols.push(p);});while(mi<marks.length)cols.push(marks[mi++].p);}
  return _prRow('Success in the toilet','% of trips each day',_prChange(days,_prPct,5,1),days.length?_prSvg(cols,{min:0,max:100,ticks:[0,50,100],suffix:'%',color:'#1f8ec4',color2:'#1b4f6e',phFit:1},print):'',
    days.length?'<div class="pr-leg"><span><i style="border-color:#1f8ec4"></i>success, with or without help</span><span><i style="border-color:#1b4f6e"></i>success without help</span>'+(cols.some(function(p){return p.ph;})?'<span><i style="border-top-style:dashed;border-color:#2f6b2c"></i>toilet plan changed</span>':'')+'</div>':'');
}

// ---------- the report (screen and paper use the same parts) ----------
function _prNotes(c,print){
  var L=(c.notes||[]).filter(function(n){return n&&n.type==='supervisor'&&_prIn(String(n.date||'').slice(0,10))&&_PR.inc[_snCatOf(n)];}).sort(function(a,b){return String(b.date).localeCompare(String(a.date));});
  return {n:L.length,h:L.map(function(n){return '<div class="pr-n"><small>'+_drFmtD(n.date)+' \u00b7 '+(_snCatOf(n)==='p'?'Parent':'General')+(n.authorName?' \u00b7 '+esc(n.authorName):'')+'</small>'+(print?_drParas(n.text,1):_rtNote(n.text||''))+'</div>';}).join('')||'<p class="pr-p pr-eq">No notes in this period.</p>'};
}
function _prSec(k,cls,icn,title,right,body,print){
  if(print)return '<div class="sec-title">'+title+'</div><div class="pr-b">'+body+'</div>';
  return '<details class="pr-sec'+(cls?' '+cls:'')+'" data-k="'+k+'"'+(_PR.open[k]===false?'':' open')+' ontoggle="_PR.open[this.dataset.k]=this.open"><summary><span class="det-arrow">\u25b6</span>'+ic(icn,17)+' '+title+(right?'<small>'+right+'</small>':'')+'</summary><div class="pr-b">'+body+'</div></details>';
}
function _prParts(c){return _PR_PARTS.filter(function(p){return p[0]==='s'?_prSchoolHas(c):p[0]==='t'?_prToiletHas(c):p[0]==='b'?(DB.bips||[]).some(function(b){return b.clientId===c.id;}):true;});}
function _prBody(c,print){
  var on={};_prParts(c).forEach(function(p){if(_PR.inc[p[0]])on[p[0]]=1;});
  var all=(DB.sessions||[]).filter(function(s){return s.clientId===c.id&&s.date;}),ss=all.filter(function(s){return _prIn(s.date);}).sort(_sessCmp);
  var one=ss.filter(function(s){return _ctx(s.setting)!=='shadow';}),sch=ss.filter(function(s){return _ctx(s.setting)==='shadow';});
  var T=_prTargets(c.id),cnt=function(f){return T.filter(f).length;},now=_PR.to>=_todayLocal()?' now':'';
  var tile=function(n,t){return '<div class="pr-tile"><b>'+n+'</b><span>'+t+'</span></div>';},h='<div class="pr-tiles">';
  if(on.l)h+=tile(cnt(function(x){return x.s==='m'&&_prIn(x.t.masteredDate);}),'1:1 skills learned')+tile(cnt(function(x){return x.s==='a';}),'1:1 skills being taught'+now)+tile(cnt(function(x){return x.s==='h';}),'1:1 skills on hold');
  h+=tile(one.length,'1:1 session'+(one.length===1?'':'s'))+(on.s?tile(sch.length,'school session'+(sch.length===1?'':'s')):'')+'</div>';
  if(!print){
    var first='';all.forEach(function(s){if(!first||s.date<first)first=s.date;});
    if(first&&first>_drDaysBefore(_PR.from,-7))h+='<p class="pr-p pr-eq pr-hint">The binder holds sessions from '+_drFmtD(first)+'. Older ones, if any, are in an archive file and are not in this report.</p>';
    h+='<p class="pr-slide">Slide a graph sideways to see older days.</p>';
  }
  if(on.l)h+=_prSec('l','','list-details','1:1 therapy',cnt(function(x){return x.s==='a';})+' being taught',_prLessons(c,T,ss,print),print);
  if(on.b){var B=(DB.bips||[]).filter(function(b){return b.clientId===c.id;});h+=_prSec('b','','chart-line','Behavior',B.length+' plan'+(B.length===1?'':'s'),_prBehavior(c,B,print),print);}
  if(on.s)h+=_prSec('s','sc','school','School',"with CARE\u2019s shadow teacher",_prSchool(c,print),print);
  if(on.t)h+=_prSec('t','','toilet-paper','Toilet training','',_prToilet(c,print),print);
  if(on.p||on.g){var N=_prNotes(c,print);h+=_prSec('n','nt','message','Supervisor notes',N.n+' note'+(N.n===1?'':'s'),N.h,print);}
  if(on.l||on.b||on.s||on.t)h+='<div class="pr-how"><strong>How to read this report</strong><ul>'
    +'<li>Each graph runs from older (left) to newer (right). One point is one '+(_prWeekly()?'week (the average)':'day')+'; \u201cfirst try\u201d graphs have one point for each session.</li>'
    +'<li>\u201c30% to 70%\u201d means the average of the first 3 days compared with the last 3 days in this period.</li>'
    +'<li>A green dashed line across the graph is the goal. A dashed line from top to bottom marks a break or a change of plan.</li></ul></div>';
  return h;
}
function _prCtl(c){
  return '<div class="card pr-ctl no-print"><div class="pr-ctl-r"><span class="pr-lab">Period</span>'
    +[[4,'4 weeks'],[13,'3 months'],[26,'6 months']].map(function(w){return '<button type="button" class="pr-chip'+(_PR.w===w[0]?' on':'')+'" aria-pressed="'+(_PR.w===w[0])+'" onclick="_prWeeks('+w[0]+')">'+w[1]+'</button>';}).join('')
    +'<span class="pr-dates"><input type="date" aria-label="From date" value="'+_PR.from+'" max="'+_todayLocal()+'" onchange="_prDate(\'from\',this.value)"> to <input type="date" aria-label="To date" value="'+_PR.to+'" max="'+_todayLocal()+'" onchange="_prDate(\'to\',this.value)"></span></div>'
    +'<div class="pr-ctl-r"><span class="pr-lab">Include</span>'+_prParts(c).map(function(p){return '<label class="pr-tick"><input type="checkbox"'+(_PR.inc[p[0]]?' checked':'')+' onchange="_prTick(\''+p[0]+'\',this.checked)">'+p[1]+'</label>';}).join('')+'</div></div>';
}
function _prInner(c){
  return _prCtl(c)+'<div class="pr-head"><h1>Progress Report</h1><p><strong>'+esc(c.name)+'</strong> \u00b7 '+_drFmtD(_PR.from)+' to '+_drFmtD(_PR.to)+'</p><p>By: '+esc(currentUser.name)+'</p></div>'+_prBody(c,false);
}
function renderReport(){
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c)return '';
  _prInit(c.id);_prGet(c);
  return '<div class="pr"><div class="pr-top no-print pr-free"><button type="button" class="btn btn-outline btn-sm" onclick="openReportBuilder()">'+ic('file-text',15)+' Day report</button><button type="button" class="btn btn-primary btn-sm" id="pr-print" onclick="_prPrint()">'+ic('printer',15)+' Print / PDF</button></div>'
    +'<div id="pr-in" class="pr-free pr-look">'+_prInner(c)+'</div></div>';
}
function _prDraw(){var e=document.getElementById('pr-in'),c=DB.clients.find(function(x){return x.id===selectedClientId;});if(e&&c&&_PR.cid===c.id)e.innerHTML=_prInner(c);}
function _prWeeks(w){_PR.w=w;_PR.to=_todayLocal();_PR.from=_drDaysBefore(_PR.to,w*7-1);_prDraw();}
function _prDate(k,v){if(/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&v>='2000-01-01'){var t=_todayLocal();if(v>t)v=t;_PR[k]=v;if(_PR.from>_PR.to)_PR[k==='from'?'to':'from']=v;_PR.w=0;}_prDraw();}
function _prTick(k,on){_PR.inc[k]=on?1:0;_prDraw();}
// first time this child's report opens: add sessions saved on other devices (adds only) and load the toilet records, then draw again
function _prGet(c){
  if(_PR.got[c.id])return;_PR.got[c.id]='wait';
  (async function(){
    try{await _drFetchNewSessions(c.id);}catch(e){}
    if(_prToiletHas(c)){try{await _tlEnsure(c.id);}catch(e){}}
    _PR.got[c.id]=(_prToiletHas(c)&&!(_tlState[c.id]&&_tlState[c.id].loaded))?'':'ok'; // not loaded = try again next time the tab is drawn
    if(selectedTab==='report'&&selectedClientId===c.id)_prDraw();
  })();
}
// paper: the CARE letterhead of the Day report; own small text sizes (the shell sets 11pt on everything)
var _PR_PRINT_CSS='.rbody .pr-tiles{display:flex;gap:8px;margin-bottom:6px}.rbody .pr-tile{flex:1;border:1px solid #d5dbe1;border-radius:8px;padding:6px 10px}.rbody .pr-tile b{display:block;font-size:16pt!important;line-height:1.15}.rbody .pr-tile span{font-size:9pt!important;color:#4b5563}'
  +'.rbody .sec-title{color:#1b5f84;break-after:avoid}.pr-les{margin-top:12px}.pr-les h3{font-weight:700;color:#1f2733;break-after:avoid}.pr-t{margin-top:9px;break-inside:avoid}.pr-th{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline}.rbody .pr-m,.rbody .pr-ml em,.rbody .pr-ml li span,.rbody .pr-n small{font-size:9pt!important;color:#5d6470;font-style:normal}.pr-ch{margin-left:auto;white-space:nowrap}'
  +'.pr-why{display:flex;flex-wrap:wrap;gap:0 14px}.pr-up{color:#2f6b2c}.pr-dn{color:#a3392b}.pr-eq{color:#5d6470}.rbody ul.pr-ml{list-style:none;margin:4px 0 0}.pr-ml li{display:flex;gap:8px;align-items:baseline}.pr-ml li span{margin-left:auto;white-space:nowrap}.pr-n{padding:6px 0;break-inside:avoid}.pr-n+.pr-n{border-top:1px solid #e6e9ee}.pr-n small{display:block}'
  +'.rbody .pr-leg,.rbody .pr-leg *{font-size:9pt!important;color:#5d6470}.pr-leg{display:flex;gap:14px;flex-wrap:wrap}.pr-leg i{display:inline-block;width:18px;border-top:2.5px solid;vertical-align:middle;margin-right:5px}.pr-how{margin-top:18px;border:1px solid #d5dbe1;border-radius:8px;padding:8px 12px;break-inside:avoid}.rbody .pr-how *{font-size:9pt!important}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}';
function _prHtml(c){
  var safe=String(c.name||'').replace(/[^A-Za-z0-9\u0E00-\u0E7F _-]/g,'').trim()||'client',pdf='CARE '+safe+' progress report '+_PR.from+' to '+_PR.to;
  // Full name: an empty line to fill in by hand on paper (the binder holds only the short name; nothing is typed or saved here)
  var meta='<tr><td>Client:</td><td>'+esc(c.name)+'</td></tr><tr><td style="padding-top:12px">Full name:</td><td style="padding-top:12px"><span style="display:inline-block;width:100%;max-width:380px;height:1.3em;border-bottom:1px solid #6b7280"></span></td></tr><tr><td>Period:</td><td>'+_drFmtD(_PR.from)+' to '+_drFmtD(_PR.to)+'</td></tr><tr><td>Report date:</td><td>'+_drFmtD(_todayLocal())+'</td></tr><tr><td>By:</td><td>'+esc(currentUser.name)+'</td></tr>';
  return {html:_reportShell(pdf,'Progress Report',meta,'<style>'+_PR_PRINT_CSS+'</style>'+_prBody(c,true)),pdf:pdf};
}
async function _prPrint(){
  var cid=selectedClientId,b=document.getElementById('pr-print');if(b)b.disabled=true;
  try{
    toast('Getting the latest sessions\u2026');await _drFetchNewSessions(cid);
    var c=DB.clients.find(function(x){return x.id===cid;});if(!c||cid!==selectedClientId||_PR.cid!==cid)return;
    if(_PR.inc.t&&_prToiletHas(c))await _tlEnsure(cid);
    if(cid!==selectedClientId||selectedTab!=='report')return;
    _prDraw();var r=_prHtml(c);_printHtml(r.html,r.pdf);
  }finally{b=document.getElementById('pr-print');if(b)b.disabled=false;}
}
