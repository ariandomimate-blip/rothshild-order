const form=document.getElementById('applicationForm');
const fallback=document.getElementById('mailtoFallback');
if(form&&fallback){
 const note=form.querySelector('.application-note');
 const buttonLabel=fallback.textContent;
 fallback.addEventListener('click',async event=>{
  event.preventDefault();
  if(!form.reportValidity())return;
  const data=new FormData(form);
  const application={fullName:String(data.get('fullName')).trim(),email:String(data.get('email')).trim(),address:String(data.get('address')).trim(),goals:String(data.get('goals')).trim(),motivation:String(data.get('motivation')).trim()};
  fallback.textContent='ANTRAG WIRD GESPEICHERT …';fallback.style.pointerEvents='none';
  try{
   const response=await fetch('/api/applications',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(application)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||'Antrag konnte nicht gespeichert werden.');
   note.textContent=result.message||'Antrag wurde gespeichert.';
   note.setAttribute('role','status');
   fallback.textContent='ANTRAG ERFOLGREICH ÜBERMITTELT';
   form.reset();
  }catch(error){
   note.textContent=error.message+' Bitte versuche es später erneut.';
   fallback.textContent=buttonLabel;
   fallback.style.pointerEvents='';
  }
 });
}
