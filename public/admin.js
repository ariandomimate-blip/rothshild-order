const $=s=>document.querySelector(s);
const tokenKey='rothshild_session_token';
const API_ORIGIN='https://rothshild-order-of-light-bojy.onrender.com'; // Canonical API host; also works from the separate static admin site.
let allUsers=[];let allApplications=[];let canManage=false;
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function api(path,opts={}){const token=sessionStorage.getItem(tokenKey);const headers={'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})};const res=await fetch(API_ORIGIN+'/api'+path,{...opts,headers,credentials:'include',cache:'no-store'});let data={};try{data=await res.json();}catch{}if(!res.ok)throw new Error(data.error||'Anfrage fehlgeschlagen ('+res.status+')');return data;}
function showLogin(message=''){ $('#loginPanel').hidden=false;$('#dashboard').hidden=true;$('#logout').hidden=true;$('#loginMessage').textContent=message;}
function showDashboard(){ $('#loginPanel').hidden=true;$('#dashboard').hidden=false;$('#logout').hidden=false;}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);$('#loginMessage').textContent='Anmeldung wird geprüft …';try{const d=await api('/auth/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});if(d.token)sessionStorage.setItem(tokenKey,d.token);await loadDashboard();}catch(err){sessionStorage.removeItem(tokenKey);showLogin(err.message);}});
$('#logout').addEventListener('click',async()=>{try{await api('/auth/logout',{method:'POST'});}catch{}sessionStorage.removeItem(tokenKey);showLogin('Du wurdest abgemeldet.');});
$('#refresh').addEventListener('click',loadDashboard);
$('#refreshApplications').addEventListener('click',loadApplications);
$('#search').addEventListener('input',renderUsers);
async function loadDashboard(){
 try{
  const me=await api('/me');
  if(!['admin','superadmin','moderator'].includes(me.user?.role))throw new Error('Dieses Konto besitzt keine Administrationsberechtigung.');
  canManage=me.user.role==='admin'||me.user.role==='superadmin';
  showDashboard();
  const results=await Promise.allSettled([loadStats(),loadTraffic(),loadUsers(),loadApplications()]);
  if(results[0].status==='rejected')$('#registrationChart').textContent='Statistik momentan nicht verfügbar: '+results[0].reason.message;
  if(results[1].status==='rejected')$('#trafficChart').textContent='Besucherstatistik momentan nicht verfügbar: '+results[1].reason.message;
  if(results[2].status==='rejected')$('#usersBody').innerHTML='<tr><td colspan="5">'+esc(results[2].reason.message)+'</td></tr>';
  $('#lastUpdated').textContent='Stand: '+new Date().toLocaleString('de-DE');
 }catch(err){showLogin(err.message);}
}
async function loadStats(){const d=await api('/admin/stats');const c=d.counts||{};$('#totalCount').textContent=c.total??0;$('#pendingCount').textContent=c.pending??0;$('#approvedCount').textContent=c.approved??0;$('#todayCount').textContent=c.today??0;$('#monthCount').textContent=c.last30Days??0;$('#inactiveCount').textContent=(c.rejected??0)+(c.suspended??0);const rows=d.daily||[];const max=Math.max(1,...rows.map(x=>Number(x.count)||0));const bars=rows.map((x,i)=>{const n=Number(x.count)||0;const h=Math.max(2,Math.round(n/max*125));const y=138-h;return '<g><title>'+esc(x.day)+': '+n+'</title><rect x="'+(5+i*33)+'" y="'+y+'" width="24" height="'+h+'" rx="3"></rect></g>';}).join('');$('#registrationChart').innerHTML='<svg viewBox="0 0 1000 145" preserveAspectRatio="none" role="img" aria-label="Registrierungen der letzten 30 Tage">'+bars+'</svg>';}
async function loadTraffic(){
 const d=await api('/admin/traffic');const c=d.counts||{};
 $('#viewsTotal').textContent=c.total??0;$('#viewsToday').textContent=c.today??0;$('#viewsMonth').textContent=c.last30Days??0;
 const rows=d.daily||[],max=Math.max(1,...rows.map(x=>Number(x.count)||0));
 const bars=rows.map((x,i)=>{const n=Number(x.count)||0;const h=Math.max(2,Math.round(n/max*125));const y=138-h;return '<g><title>'+esc(x.day)+': '+n+'</title><rect x="'+(5+i*33)+'" y="'+y+'" width="24" height="'+h+'" rx="3"></rect></g>';}).join('');
 $('#trafficChart').innerHTML='<svg viewBox="0 0 1000 145" preserveAspectRatio="none" role="img" aria-label="Webseitenaufrufe der letzten 30 Tage">'+bars+'</svg>';
 const pages=d.topPages||[];$('#topPages').innerHTML=pages.length?'<p><b>Meistbesuchte Seiten (30 Tage):</b> '+pages.map(p=>esc(p.page_path)+' ('+Number(p.count)+')').join(' · ')+'</p>':'Noch keine erfassten Seitenaufrufe.';
}
async function loadUsers(){allUsers=await api('/admin/users');renderUsers();}
async function loadApplications(){
 try{allApplications=await api('/admin/applications');renderApplications();}
 catch(err){$('#applicationsBody').innerHTML='<tr><td colspan="5">'+esc(err.message)+'</td></tr>';}
}
function renderApplications(){
 const rows=allApplications;
 $('#applicationsBody').innerHTML=rows.map(a=>{
  const date=a.created_at?new Date(a.created_at).toLocaleString('de-DE'):'–';
  const actions=a.status==='pending'&&canManage?'<button class="approve" data-app-status="approved" data-id="'+esc(a.id)+'">Genehmigen</button><button class="reject" data-app-status="rejected" data-id="'+esc(a.id)+'">Ablehnen</button><button class="outline" data-app-status="reviewed" data-id="'+esc(a.id)+'">Gesehen</button>':'';
  return '<tr><td>'+esc(date)+'</td><td><strong>'+esc(a.full_name)+'</strong><small>'+esc(a.email)+'</small></td><td>'+esc(a.address)+'</td><td><details><summary>Angaben anzeigen</summary><p><b>Ziele</b><br>'+esc(a.goals)+'</p><p><b>Motivation</b><br>'+esc(a.motivation)+'</p></details></td><td><span class="status '+esc(a.status)+'">'+esc(applicationStatusName(a.status))+'</span><div class="actions">'+actions+'</div></td></tr>';
 }).join('')||'<tr><td colspan="5">Noch keine Mitgliedschaftsanträge eingegangen.</td></tr>';
}
function applicationStatusName(s){return ({pending:'Neu / offen',reviewed:'Gesehen',approved:'Genehmigt',rejected:'Abgelehnt'})[s]||s;}
$('#applicationsBody').addEventListener('click',async e=>{
 const b=e.target.closest('button[data-app-status]');if(!b)return;
 const id=b.dataset.id,status=b.dataset.appStatus;
 if(!confirm('Antrag wirklich '+(status==='approved'?'genehmigen':status==='rejected'?'ablehnen':'als gesehen markieren')+'?'))return;
 $('#applicationsNotice').textContent='Speichere …';
 try{await api('/admin/applications/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status})});$('#applicationsNotice').textContent='Antragsstatus gespeichert.';await loadApplications();}
 catch(err){$('#applicationsNotice').textContent=err.message;}
});

function renderUsers(){const q=$('#search').value.trim().toLocaleLowerCase('de-DE');const rows=allUsers.filter(u=>(u.display_name+' '+u.email+' '+u.role+' '+u.status).toLocaleLowerCase('de-DE').includes(q));$('#usersBody').innerHTML=rows.map(u=>{const date=u.created_at?new Date(u.created_at).toLocaleString('de-DE'):'–';const canChange=canManage&&u.role!=='admin'&&u.role!=='superadmin';return '<tr><td><strong>'+esc(u.display_name)+'</strong><small>'+esc(u.email)+'</small></td><td>'+esc(date)+'</td><td><span class="status '+esc(u.status)+'">'+esc(statusName(u.status))+'</span></td><td><select class="role-select" data-role="'+esc(u.id)+'" aria-label="Rolle für '+esc(u.display_name)+'" '+(canManage&&u.role!=='superadmin'?'':'disabled')+'><option value="applicant" '+(u.role==='applicant'?'selected':'')+'>Antragsteller</option><option value="member" '+(u.role==='member'?'selected':'')+'>Mitglied</option><option value="mentor" '+(u.role==='mentor'?'selected':'')+'>Mentor</option><option value="moderator" '+(u.role==='moderator'?'selected':'')+'>Moderator</option><option value="admin" '+(u.role==='admin'?'selected':'')+'>Administrator</option></select></td><td><div class="actions">'+(canChange&&u.status!=='approved'?'<button class="approve" data-status="approved" data-id="'+esc(u.id)+'">Freigeben</button>':'')+(canChange&&u.status!=='rejected'?'<button class="reject" data-status="rejected" data-id="'+esc(u.id)+'">Ablehnen</button>':'')+(canChange&&u.status!=='suspended'?'<button class="suspend" data-status="suspended" data-id="'+esc(u.id)+'">Sperren</button>':'')+'</div></td></tr>';}).join('')||'<tr><td colspan="5">Keine passenden Konten gefunden.</td></tr>';}
function statusName(s){return ({pending:'Offen',approved:'Freigeschaltet',rejected:'Abgelehnt',suspended:'Gesperrt'})[s]||s;}
$('#usersBody').addEventListener('click',async e=>{const b=e.target.closest('button[data-status]');if(!b)return;const id=b.dataset.id,status=b.dataset.status;if(!confirm('Kontostatus wirklich auf „'+statusName(status)+'“ setzen?'))return;await updateUser(id,{status});});
$('#usersBody').addEventListener('change',async e=>{const s=e.target.closest('select[data-role]');if(!s)return;const id=s.dataset.role,role=s.value;await updateUser(id,{role});});
async function updateUser(id,body){$('#accessNotice').textContent='Änderung wird gespeichert …';try{await api('/admin/users/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify(body)});$('#accessNotice').textContent='Änderung gespeichert.';await Promise.all([loadStats(),loadUsers()]);$('#lastUpdated').textContent='Stand: '+new Date().toLocaleString('de-DE');}catch(err){$('#accessNotice').textContent=err.message;await loadUsers();}}
(async()=>{if(sessionStorage.getItem(tokenKey))await loadDashboard();else showLogin();})();