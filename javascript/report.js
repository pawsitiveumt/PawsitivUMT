/* Stray animal reporting and tracking. */
"use strict";

function myReports(){
  const u=user();
  return u?newest(db.reports.filter(r=>r.userId===u.id)):[];
}

function myReportsTable(){
  const rows=myReports();
  if(!rows.length)return '<div class="empty stack"><p>You have not submitted any animal reports yet.</p>'+btn("Report an animal","report/new")+'</div>';
  // Never place a photo or photo data in the report list.
  return table(["Report ID","Animal type","Location","Date","Urgency","Status","Actions"],rows.map(r=>[
    e(r.id),e(r.type),e(r.location),dateLabel(r.date),e(r.urgency),badge(r.status),
    action("View","my-report-view",r.id,"small")
  ]));
}

function reportDetails(r){
  const index=reportStages.indexOf(r.status);
  const stages=r.status==="Rejected"?notice("This report was rejected.",true):
    '<div class="steps" aria-label="Report progress">'+reportStages.map((s,i)=>
      '<div class="step '+(i===index?"current":i<index?"done":"")+'"><b>Step '+(i+1)+'</b>'+s+'</div>').join("")+'</div>';
  return '<div class="stack"><div>'+badge(r.status)+'</div>'+
    detailList(r,[["Animal type","type"],["Urgency","urgency"],["Location","location"],["Date reported","date"]])+
    '<div><h3>Description</h3><p>'+e(r.description)+'</p></div>'+
    stages+'<div><h3>Remarks</h3><p>'+e(r.remarks)+'</p></div>'+
    (r.photo?'<section class="report-photo-section"><h3>Uploaded photo</h3><div id="my-report-photo-slot" aria-live="polite">Loading photo…</div></section>':'<p class="muted">No photo was attached to this report.</p>')+
    '<small>Last updated: '+dateLabel(r.updated)+'</small></div>';
}

actions["my-report-view"]=async(b,id)=>{
  // A user may view only their own reports. Admin access stays in the admin dashboard.
  const r=myReports().find(r=>r.id===id);
  if(!r)throw Error("This report is unavailable to your account.");
  openDialog("Report "+e(r.id),reportDetails(r));
  const slot=$("#my-report-photo-slot");
  if(!slot)return;
  try{
    const photo=await api("photo",{id:r.id});
    if(slot.isConnected&&$("#dialog").open){
      slot.innerHTML='<img class="report-photo" src="'+e(photo.url)+'" alt="Uploaded animal report photo"><p><a href="'+e(photo.url)+'" download="'+e(photo.name)+'">Download photo</a></p>';
    }
  }catch(err){if(slot.isConnected&&$("#dialog").open)slot.textContent=err.message||"Photo unavailable.";}
};

initializers.push(()=>{
  if(page==="report/new")setDate();
  if(page==="report/status")setHTML("#my-report-list",myReportsTable());
});
actions.landmark=(b,id)=>setValue("#location",id);
forms.report=async f=>{
  if(!user())throw Error("Please sign in before submitting a report.");
  const file=f.photo;let photo="";
  if(file instanceof File&&file.size){if(file.size>3*1024*1024)throw Error("Photo must be 3 MB or smaller.");photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(Error("Unable to read photo."));reader.readAsDataURL(file);});}
  const r=await api("report",{...f,photo});
  goWithMessage("report/status","Report submitted. Your ID is "+r.id+".");
};
