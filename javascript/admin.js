/* Administrator-only report and account management. */
"use strict";
function reportsTable(list) {
  return table(["Report ID","Type","Location","Status","Actions"],list.map(r=>[e(r.id),e(r.type),e(r.location),badge(r.status),'<div class="table-actions">'+action("View","report-view",r.id)+action(r.status==="Received"?"Approve":"Update","report-update",r.id)+action("Reject","report-reject",r.id,"danger small")+'</div>']));
}
function chartBars(){
  const counts=[],months=[],now=new Date();
  for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1),m=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");months.push(d.toLocaleDateString("en",{month:"short"}));counts.push(db.reports.filter(r=>r.date.startsWith(m)).length);}
  const max=Math.max(...counts,1);
  return counts.map((n,i)=>'<div class="chart-col"><b>'+n+'</b><div class="chart-bar chart-height-'+Math.max(3,Math.round(n/max*135))+'"></div><span>'+months[i]+'</span></div>').join("");
}
initializers.push(()=>{
 if(!admin()||!page.startsWith("admin/"))return;
 if(page==="admin/overview"){
  setText("#admin-report-count",db.reports.length);
  setText("#admin-animal-count",db.animals.filter(a=>a.status==="Available").length);
  setText("#admin-application-count",db.applications.filter(a=>a.status==="Under review").length);
  setHTML("#monthly-chart",chartBars());
  setHTML("#admin-report-list",reportsTable(newest(db.reports).slice(0,8)));
 }
 if(page==="admin/accounts")setHTML("#admin-accounts-list",table(["Account ID","Name","Email","Staff / student ID"],(db.admins||[]).map(a=>[e(a.id),e(a.name)+(a.id===user().id?" "+badge("Current account"):""),e(a.email),e(a.studentId||"—")])));
 if(page==="admin/accounts")setHTML("#member-accounts-list",table(["Name","Email","Role","Actions"],db.members.map(m=>[e(m.name),e(m.email),e(m.role),action("Reset password","member-reset",m.id)])));
 if(page==="admin/reports")setHTML("#admin-report-list",reportsTable(newest(db.reports)));
 if(page==="admin/animals")setHTML("#admin-animal-list",animalTable());
 if(page==="admin/applications")setHTML("#admin-application-list",applicationTable(newest(db.applications),true));
 if(page==="admin/campaigns"){setHTML("#admin-campaign-list",campaignTable());setHTML("#admin-donation-list",verificationTable());}
 if(page==="admin/export"){
   setText("#export-reports-count",db.reports.length+" saved reports");
   for(const name of ["animals","applications","donations","campaigns","enquiries"])setText("#export-"+name+"-count",db[name].length+" saved records");
   setHTML("#admin-enquiry-list",enquiryTable());
 }

});
actions["report-view"]=async(b,id)=>{
  if(!admin())return;
  const r=db.reports.find(x=>x.id===id);if(!r)return;
  openDialog("Report "+e(id),detailList(r,[["Type","type"],["Urgency","urgency"],["Location","location"],["Date","date"],["Description","description"],["Status","status"],["Remarks","remarks"]])+(r.photo?'<div id="admin-photo-slot">Loading photo…</div>':""));
  if(r.photo){
    try{const photo=await api("photo",{id:r.id});if($("#admin-photo-slot"))setHTML("#admin-photo-slot",'<img class="report-photo" src="'+e(photo.url)+'" alt="Uploaded animal report photo"><p><a href="'+e(photo.url)+'" download="'+e(photo.name)+'">Download photo</a></p>');}
    catch(err){setText("#admin-photo-slot",err.message);}
  }
};
actions["report-update"]=(b,id)=>{if(admin()){const r=db.reports.find(x=>x.id===id);const next=r.status==="Received"?"Verified":r.status==="Verified"?"In Progress":r.status==="In Progress"?"Resolved":r.status;openDialog("Update report "+e(id),'<form class="stack" data-form="report-update"><input type="hidden" name="id" value="'+e(id)+'">'+selectField("Status","status",[...reportStages,"Rejected"],next,true)+area("Remarks (optional)","remarks","Leave blank to use the status message")+'<button class="btn">Save status</button></form>');}};
actions["report-reject"]=(b,id)=>{if(admin())openDialog("Reject report "+e(id),'<form class="stack" data-form="report-update"><input type="hidden" name="id" value="'+e(id)+'"><input type="hidden" name="status" value="Rejected">'+area("Reason (optional)","remarks","Reason for rejection")+'<button class="btn danger">Confirm rejection</button></form>');};
forms["admin-report-filter"]=f=>{if(admin())setHTML("#admin-report-list",reportsTable(newest(db.reports).filter(r=>(!f.status||r.status===f.status)&&(!f.date||r.date===f.date))));};

forms["report-update"]=async f=>{await api("admin/report-update",f);await loadState();refreshPage();toast("Report updated.");};

forms["admin-create-account"]=async(f,form)=>{
  if(!admin())throw Error("Administrator access required.");
  await api("admin/create-account",f);
  form.reset();await loadState();refreshPage();
  toast("Administrator account created.");
};
forms["admin-change-password"]=async(f,form)=>{
  if(!admin())throw Error("Administrator access required.");
  await api("admin/change-password",f);
  form.reset();toast("Your password has been updated.");
};

function animalTable(){
  return table(["Animal ID","Name","Type","Age","Health","Status","Actions"],db.animals.map(a=>[e(a.id),e(a.name),e(a.type),e(a.age),e(a.health),badge(a.status),'<div class="table-actions">'+action("View","animal-view",a.id)+action("Edit","animal-edit",a.id)+action("Remove","animal-delete",a.id,"danger small")+'</div>']));
}
function animalEdit(id){
  const a=db.animals.find(x=>x.id===id)||{};
  openDialog(id?"Edit animal profile":"Add animal profile",'<form data-form="animal-edit"><input type="hidden" name="id" value="'+e(id)+'"><div class="form-grid">'+field("Animal name","name","text","Name",a.name,"required maxlength=120")+selectField("Animal type","type",["Cat","Dog","Other"],a.type||"Cat",true)+selectField("Age","age",["Under 1 year","1–2 years","Over 2 years"],a.age||"1–2 years",true)+selectField("Gender","gender",["Male","Female","Unknown"],a.gender||"Unknown",true)+field("Health condition","health","text","Health condition",a.health,"required maxlength=500")+field("Location","location","text","Location",a.location,"required maxlength=300")+selectField("Adoption status","status",["Available","Reserved","Adopted","Unavailable"],a.baseStatus||"Available",true)+'<div class="field"><label for="animal-photo">Animal photo (optional)</label><input id="animal-photo" name="photo" type="file" accept="image/jpeg,image/png"><small>JPG/PNG, up to 3 MB; small photos recommended.</small></div></div>'+(a.photo?'<label class="check-row"><input type="checkbox" name="removePhoto">Remove existing photo</label>':"")+(a.status&&a.status!==a.baseStatus?notice("Current status is determined by an approved or completed adoption."):"")+'<div class="actions"><button class="btn">Save animal profile</button></div></form>');
}
function campaignEdit(id){
  const c=db.campaigns.find(x=>x.id===id)||{};
  openDialog(id?"Edit campaign":"Add campaign",'<form data-form="campaign-edit" class="stack"><input type="hidden" name="id" value="'+e(id)+'">'+field("Campaign name","name","text","Name",c.name,"required maxlength=120")+area("Description","description","Campaign description",c.description,"required maxlength=2000")+field("Goal (RM)","goal","number","5000",c.goal||"","required min=0.01 max=10000000 step=0.01")+selectField("Status","active",[["true","Active"],["false","Closed"]],String(c.active!==false),true)+'<div class="actions"><button class="btn">Save campaign</button></div></form>');
}
function campaignTable(){
  return table(["Campaign","Raised","Goal","Status","Actions"],db.campaigns.map(c=>[e(c.name),money(campaignTotal(c)),money(c.goal),badge(c.active?"Active":"Closed"),'<div class="table-actions">'+action("Edit","campaign-edit",c.id)+action("Remove","campaign-delete",c.id,"danger small")+'</div>']));
}
function verificationTable(){
  return table(["Donation ID","Donor","Campaign","Amount","Status","Actions"],newest(db.donations).map(d=>[e(d.id),e(d.name),e(d.campaign),d.amount==null?"—":money(d.amount),badge(d.status),'<div class="table-actions">'+action("View","donation-view",d.id)+action("Update","donation-update",d.id)+'</div>']));
}
function enquiryTable(){
  return table(["Date","Name","Subject","Status","Actions"],newest(db.enquiries).map(x=>[dateLabel(x.date),e(x.name),e(x.subject),badge(x.status),'<div class="table-actions">'+action("View","enquiry-view",x.id)+action(x.status==="Reviewed"?"Mark new":"Mark reviewed","enquiry-update",x.id)+'</div>']));
}
function exportCSV(name){
  if(!admin()||!["reports","animals","applications","donations","campaigns","enquiries"].includes(name))return;
  const rows=db[name].map(({photo,photoData,baseStatus,...r})=>({...r,...(photo?{photo:"Attached"}:{})}));
  if(!rows.length){toast("No records to export.");return;}
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
  const csvCell=value=>{let s=String(value??"");if(/^[\s]*[=+@\-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const csv=[keys.map(csvCell).join(","),...rows.map(r=>keys.map(k=>csvCell(r[k])).join(","))].join("\r\n");
  const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="PawsitiveUMT-"+name+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Report downloaded.");
}
function confirmRemoval(kind,id){
  openDialog("Remove "+kind,'<form class="stack" data-form="'+kind+'-delete"><input type="hidden" name="id" value="'+e(id)+'">'+notice("This removes the record only if it has no related applications or donations.",true)+'<button class="btn danger">Confirm removal</button></form>');
}
async function adminSave(route,f,message){
  if(!admin())throw Error("Administrator access required.");
  await api(route,f);await loadState();refreshPage();toast(message);
}
actions["animal-edit"]=(b,id)=>{if(admin())animalEdit(id);};
actions["animal-delete"]=(b,id)=>{if(admin())confirmRemoval("animal",id);};
actions["campaign-edit"]=(b,id)=>{if(admin())campaignEdit(id);};
actions["campaign-delete"]=(b,id)=>{if(admin())confirmRemoval("campaign",id);};
actions["application-view"]=(b,id)=>{if(admin()){const a=db.applications.find(x=>x.id===id);if(a)openDialog("Application "+e(id),detailList(a,[["Animal","animal"],["Name","name"],["Email","email"],["Student / staff ID","studentId"],["Phone","phone"],["Address","address"],["Adoption reason","reason"],["Experience","experience"],["Status","status"],["Remarks","remarks"]]));}};
actions["application-update"]=(b,id)=>{if(admin()){const a=db.applications.find(x=>x.id===id);if(!a||a.status==="Closed")return;const options=["Under review","Approved","Rejected",...(a.status==="Approved"?["Closed"]:[])];openDialog("Update "+e(id),'<form class="stack" data-form="application-update"><input type="hidden" name="id" value="'+e(id)+'">'+selectField("Status","status",options,a.status,true)+area("Remarks (optional)","remarks","Leave blank to use the status message","","maxlength=3000")+'<button class="btn">Confirm update</button></form>');}};
actions["donation-view"]=(b,id)=>{if(admin()){const d=db.donations.find(x=>x.id===id);if(d)openDialog("Donation "+e(id),detailList(d,[["Donor","name"],["Email","email"],["Campaign","campaign"],["Amount (RM)","amount"],["Date","date"],["Status","status"],["Remarks","remarks"]]));}};
actions["donation-update"]=(b,id)=>{if(admin()){
  const d=db.donations.find(x=>x.id===id);if(!d)return;
  openDialog("Update donation "+e(id),'<form class="stack" data-form="donation-update"><input type="hidden" name="id" value="'+e(id)+'">'+notice("Record offline contributions manually. No money is transferred or verified by this website.")+selectField("Status","status",["Pending","Verified","Rejected"],d.status,true)+field("Offline amount (RM), required if verified","amount","number","0.00",d.amount??"","min=0.01 max=10000000 step=0.01")+area("Remarks (optional)","remarks","Offline contribution information",d.remarks,"maxlength=1000")+'<label class="check-row"><input type="checkbox" name="confirmOffline">I confirm this is an offline record, not an online transaction.</label><button class="btn">Save record</button></form>');
}};
actions["enquiry-view"]=(b,id)=>{if(admin()){const x=db.enquiries.find(r=>r.id===id);if(x)openDialog("Enquiry "+e(id),detailList(x,[["Name","name"],["Email","email"],["Subject","subject"],["Message","message"],["Date","date"],["Status","status"]]));}};
actions["enquiry-update"]=async(b,id)=>{if(admin()){const x=db.enquiries.find(r=>r.id===id);if(x)await adminSave("admin/enquiry-update",{id,status:x.status==="Reviewed"?"New":"Reviewed"},"Enquiry updated.");}};
actions["export"]=(b,id)=>exportCSV(id);
actions["member-reset"]=(b,id)=>{if(admin()){const m=db.members.find(x=>x.id===id);if(!m)return;openDialog("Reset password for "+e(m.name),'<form class="stack" data-form="member-reset"><input type="hidden" name="id" value="'+e(id)+'">'+field("New password","password","password","Minimum 12 characters","","required minlength=12 maxlength=128 autocomplete=new-password")+field("Confirm password","confirm","password","Repeat password","","required minlength=12 maxlength=128 autocomplete=new-password")+'<button class="btn">Reset password</button></form>');}};
forms["member-reset"]=f=>adminSave("admin/reset-member-password",f,"Member password reset.");
forms["animal-edit"]=async f=>{
  const file=f.photo;let photo="";
  if(file instanceof File&&file.size){
    if(file.size>3*1024*1024)throw Error("Photo must be 3 MB or smaller.");
    photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(Error("Unable to read photo."));reader.readAsDataURL(file);});
  }
  await adminSave("admin/animal-save",{...f,photo},"Animal profile saved.");
};
forms["animal-delete"]=f=>adminSave("admin/animal-delete",f,"Animal profile removed.");
forms["campaign-edit"]=f=>adminSave("admin/campaign-save",f,"Campaign saved.");
forms["campaign-delete"]=f=>adminSave("admin/campaign-delete",f,"Campaign removed.");
forms["application-update"]=f=>adminSave("admin/application-update",f,"Application updated.");
forms["donation-update"]=f=>adminSave("admin/donation-update",f,"Donation record updated.");
