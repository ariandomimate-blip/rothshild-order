const $=s=>document.querySelector(s);
let deferredPrompt;
const installButton=$('#install');
const installStatus=$('#installStatus');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;installButton.hidden=false;installButton.textContent='App installieren';});
window.addEventListener('appinstalled',()=>{installStatus.textContent='App wurde installiert.';installButton.hidden=true;deferredPrompt=null;});
installButton.addEventListener('click',async()=>{
 if(deferredPrompt){
  deferredPrompt.prompt();
  const choice=await deferredPrompt.userChoice;
  installStatus.textContent=choice?.outcome==='accepted'?'Installation gestartet.':'Installation nicht bestätigt.';
  deferredPrompt=null;
  return;
 }
 const ua=navigator.userAgent||'';
 if(/iphone|ipad|ipod/i.test(ua)){
  installStatus.textContent='Zum Installieren: Teilen-Menü öffnen und „Zum Home-Bildschirm“ wählen.';
 }else if(/android/i.test(ua)){
  installStatus.textContent='Zum Installieren: Browser-Menü öffnen und „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.';
 }else{
  installStatus.textContent='Chrome: Menü ⋮ öffnen und „Seite installieren“ bzw. „ROTHSHILD installieren“ auswählen.';
 }
});
$('#menu').onclick=()=>$('#nav').classList.toggle('open');
const API_ORIGIN=window.ROTHSHILD_API_ORIGIN||window.location.origin;
async function api(url,opts={}){const token=sessionStorage.getItem('rothshild_session_token');const headers={'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})};const r=await fetch(API_ORIGIN+'/api'+url,{...opts,credentials:'include',headers});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||'Request failed');return d}
$('#register').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{let d=await api('/auth/register',{method:'POST',body:JSON.stringify({displayName:f.get('displayName'),email:f.get('email'),password:f.get('password')})});$('#regMsg').textContent=d.message+' Opening profile …';try{const signed=await api('/auth/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});if(signed.token)sessionStorage.setItem('rothshild_session_token',signed.token);location.href='/profile.html';}catch(loginError){$('#regMsg').textContent=d.message+' Please sign in afterward to open your profile.';}}catch(x){$('#regMsg').textContent=x.message}};
$('#login').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{let d=await api('/auth/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});if(d.token)sessionStorage.setItem('rothshild_session_token',d.token);const u=d?.user||{};$('#authMsg').textContent='Anmeldung erfolgreich. Dein Profil wird geöffnet …';const p=await api('/profile');location.href=p.profile?.profile_completed_at?'/profil.html':'/profile.html';}catch(x){$('#authMsg').textContent=x.message}};
$('#logout').onclick=async()=>{try{await api('/auth/logout',{method:'POST'});sessionStorage.removeItem('rothshild_session_token');$('#authMsg').textContent='Signed out';$('#me').textContent='No profile loaded.'}catch(x){$('#authMsg').textContent=x.message}};
async function loadMe(){try{let d=await api('/me');const u=d?.user||{};$('#me').textContent=`${u.displayName||u.display_name||'Member'} · ${u.email||''} · ${u.role||'Member'} · ${u.status||'Status unknown'}`;let a=await api('/mentor-assignments');$('#assignments').innerHTML=Array.isArray(a)?a.map(x=>`<p>${esc(x.mentor_name||'Mentor')} ↔ ${esc(x.member_name||'Member')}: ${esc(x.status||'')}</p>`).join('')||'No mentor assignments.':'No mentor assignments.';let l=await api('/library');$('#library').innerHTML=l.map(x=>`<article class="post"><b>${esc(x.title)}</b><p>${esc(x.summary)}</p><small>${esc(x.topic)} · ${esc(x.source_note||'')}</small></article>`).join('')||'No library entries yet.';}catch{}}
$('#loadPosts').onclick=loadPosts;
async function loadPosts(){try{let d=await api('/forum/posts?category='+encodeURIComponent($('#category').value));$('#posts').innerHTML=d.map(p=>`<div class="post"><b>${esc(p.title)}</b><p>${esc(p.body)}</p><small>${esc(p.display_name)} · ${new Date(p.created_at).toLocaleString('en-US')}</small></div>`).join('')||'No posts yet.';}catch(e){$('#posts').textContent=e.message}}
$('#newPost').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await api('/forum/posts',{method:'POST',body:JSON.stringify({title:f.get('title'),body:f.get('body'),category:$('#category').value})});$('#postMsg').textContent='Post published.';e.target.reset();await loadPosts();}catch(x){$('#postMsg').textContent=x.message}};
$('#loadUsers').onclick=async()=>{try{let d=await api('/admin/users');$('#users').innerHTML=d.map(u=>`<div class="user"><b>${esc(u.display_name)}</b> · ${esc(u.email)} · ${esc(u.role)} · ${esc(u.status)}<br><small>${u.id}</small><br><button class="outline" data-approve="${u.id}">Approve</button> <button class="outline" data-reject="${u.id}">Reject</button></div>`).join('');
$('#users').querySelectorAll('[data-approve]').forEach(b=>b.onclick=()=>changeUser(b.dataset.approve,{status:'approved'}));
$('#users').querySelectorAll('[data-reject]').forEach(b=>b.onclick=()=>changeUser(b.dataset.reject,{status:'rejected'}));
const approved=d.filter(u=>u.status==='approved'), mentors=approved.filter(u=>u.role==='mentor'||String(u.display_name||'').trim().toLowerCase()==='querox');
$('#users').insertAdjacentHTML('beforeend',approved.filter(u=>u.role!=='mentor'&&u.role!=='admin').map(u=>`<div class="user"><b>Mentor assignment:</b> ${esc(u.display_name)} <select data-mentor-select="${u.id}"><option value="">Choose approved mentor</option>${mentors.map(m=>`<option value="${m.id}">${esc(m.display_name)}</option>`).join('')}</select><button class="outline" data-assign="${u.id}">Invite mentor</button></div>`).join(''));
$('#users').querySelectorAll('[data-assign]').forEach(b=>b.onclick=async()=>{const memberId=b.dataset.assign,mentorId=$('[data-mentor-select="'+memberId+'"]').value;if(!mentorId){$('#users').prepend(document.createTextNode('Please select a mentor. '));return;}try{await api('/admin/mentor-assignments',{method:'POST',body:JSON.stringify({memberId,mentorId})});b.textContent='Invitation sent';}catch(e){$('#users').prepend(document.createTextNode(e.message+' '));}});}catch(e){$('#users').textContent=e.message}};
async function changeUser(id,body){try{await api('/admin/users/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify(body)});await $('#loadUsers').click();}catch(e){$('#users').prepend(document.createTextNode(e.message));}}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
loadMe();
