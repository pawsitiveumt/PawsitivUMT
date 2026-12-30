/* Campaigns and local donation records; no payment processing. */
"use strict";
function donationTable(list,own=false){
  return table(["Donation ID","Campaign","Date","Amount","Status"],list.map(d=>[e(d.id),e(d.campaign),dateLabel(d.date),d.amount==null?"—":money(d.amount),badge(d.status)]));
}
function campaignTotal(c){return db.donations.filter(d=>d.campaignId===c.id&&d.status==="Verified").reduce((sum,d)=>sum+(Number(d.amount)||0),0);}
function progress(c){
  const total=campaignTotal(c),percent=c.goal?Math.round(total/c.goal*100):0;
  return '<p><strong>'+money(total)+'</strong> of '+money(c.goal)+' goal</p><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.min(100,percent)+'"><span class="funding-'+Math.max(0,Math.min(100,percent))+'"></span></div><small>'+percent+'% funded · recorded offline contributions</small>';
}
function campaignCards(){
  return db.campaigns.filter(c=>c.active).map(c=>'<article class="card campaign-card"><div class="campaign-top" aria-hidden="true">♥</div><h3>'+e(c.name)+'</h3><p>'+e(c.description)+'</p><div>'+progress(c)+'</div>'+btn("Donate","donate/how?campaign="+c.id,"block")+'</article>').join("")||empty("No active campaigns.");
}
initializers.push(()=>{
  if(page==="donate/campaigns")setHTML("#campaign-list",campaignCards());
  if(page==="donate/how"){
    setValue("#name",user()?.name);setValue("#email",user()?.email);
    if(user())$("#email").readOnly=true;
    setOptions("#campaignId",[["","Select campaign"],...db.campaigns.filter(c=>c.active).map(c=>[c.id,c.name])],params.get("campaign")||"");
  }
  if(page==="donate/records"){
    const id=params.get("id")||"";
    if(id)setValue("#search",id);
    setHTML("#donation-list",donationTable(newest(db.donations).filter(d=>!id||d.id===id)));
  }
});
forms.donation=async f=>{
  const r=await api("donation",f);
  goWithMessage("donate/records?id="+r.id,"Donation interest recorded: "+r.id+". No payment was processed.");
};
forms["donation-search"]=f=>setHTML("#donation-list",donationTable(newest(db.donations).filter(d=>(!f.status||d.status===f.status)&&(d.id+" "+d.campaign).toLowerCase().includes(f.search.toLowerCase().trim()))));
