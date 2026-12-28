/* Adoption cards, searching, applications and tracking. */
"use strict";
function animalCard(a) {return '<article class="card animal-card"><div class="card-head"><div class="animal-mark '+e(a.type.toLowerCase())+'">'+(a.photo?'<img src="'+e(a.photo)+'" alt="'+e(a.name)+'">':a.type==="Cat"?"🐱":a.type==="Dog"?"🐶":"🐾")+'</div><div class="animal-info"><h3>'+e(a.name)+'</h3><p>'+e(a.type)+' · '+e(a.age)+'</p>'+badge(a.status)+'</div></div>'+(user()?action("View details","animal-view",a.id,"secondary block"):btn("Sign in to view","adoption/available","secondary block"))+'</article>';}
function applicationResult(id) {
  const a=db.applications.find(x=>x.id.toUpperCase()===id.toUpperCase());
  if(!a)return empty("Application not found. Please check the ID.");
  return '<article class="card stack"><div class="section-title" style="margin:0"><h2>Application: '+e(a.id)+'</h2>'+badge(a.status)+'</div><p>'+e(a.animal)+' · Submitted: '+dateLabel(a.date)+'</p><h3>Remarks</h3><p>'+e(a.remarks)+'</p><small>Last updated: '+dateLabel(a.updated)+'</small></article>';
}
function animalList(search="",type="",age="") {
  const list=db.animals.filter(a=>a.status==="Available"&&(!type||a.type===type)&&(!age||a.age===age)&&[a.id,a.name,a.type].join(" ").toLowerCase().includes(search.toLowerCase()));
  return list.length?list.map(animalCard).join(""):empty("No available animals match your search.");
}
function applicationTable(list,manage=false) {
  return table(["Application ID","Animal","Submitted","Status","Remarks",...(manage?["Actions"]:[])],list.map(a=>[e(a.id),e(a.animal),dateLabel(a.date),badge(a.status),e(a.remarks),...(manage?['<div class="table-actions">'+action("View","application-view",a.id)+(a.status==="Closed"?"":action("Update","application-update",a.id))+'</div>']:[])]));
}
function animalView(id) {
  if(!user()){route(loginLink("adoption/available"));return;}
  const a=db.animals.find(x=>x.id===id);if(!a)return;
  openDialog(e(a.name),'<div class="card-head"><div class="animal-mark '+e(a.type.toLowerCase())+'">'+(a.photo?'<img src="'+e(a.photo)+'" alt="'+e(a.name)+'">':a.type==="Cat"?"🐱":a.type==="Dog"?"🐶":"🐾")+'</div><div>'+badge(a.status)+'<p class="muted">'+e(a.id)+'</p></div></div>'+detailList(a,[["Animal type","type"],["Age","age"],["Gender","gender"],["Health condition","health"],["Location","location"],["Adoption status","status"]])+'<div class="actions">'+(a.status==="Available"&&!admin()?btn("Apply for adoption","adoption/apply?animal="+a.id):"")+action("Close","close","","secondary")+'</div>');
}

initializers.push(()=>{
  if(page==="adoption/available")setHTML("#animal-list",animalList());
  if(page==="adoption/apply"){
    fillProfile();
    setOptions("#animalId",[["","Select an animal"],...db.animals.filter(a=>a.status==="Available").map(a=>[a.id,a.name+" ("+a.id+")"])],params.get("animal")||"");
  }
  if(page==="adoption/status"&&params.get("id")){setValue("#id",params.get("id"));setHTML("#lookup-result",applicationResult(params.get("id")));}
});
actions["animal-view"]=(b,id)=>animalView(id);
forms["animal-search"]=f=>{if(!user())throw Error("Please sign in to view available animals.");setHTML("#animal-list",animalList(f.search.trim(),f.type,f.age));};
forms["adoption-track"]=f=>{if(!user())throw Error("Please sign in to check adoption status.");setHTML("#lookup-result",applicationResult(f.id.trim()));};
forms.adoption=async f=>{
  const r=await api("adoption",f);
  goWithMessage("adoption/status?id="+r.id,"Application submitted. Your ID is "+r.id+".");
};
