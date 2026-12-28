/* Personalise the three separate home page documents. */
"use strict";
initializers.push(()=>{
  if(!page.startsWith("home/"))return;
  const u=user();
  if(page==="home/member"&&u){
    setText("#welcome-name","Welcome, "+u.name+".");
    setText("#member-report-count",db.reports.filter(r=>r.email===u.email).length+" reports submitted");
    setText("#member-adoption-count",db.applications.length+" adoption applications");
    setText("#member-donation-count",db.myDonations.length+" donation records");
  }
  if(page==="home/staff"&&u){
    setText("#welcome-name","Welcome, "+u.name+".");
    setText("#staff-report-count",db.reports.filter(r=>r.status==="Received").length);
    setText("#staff-adoption-count",db.applications.filter(a=>a.status==="Under review").length);
    setText("#staff-donation-count",db.donations.filter(d=>d.status==="Pending").length);
  }
  if($("#featured-animals")){
    const available=db.animals.filter(a=>a.status==="Available").slice(0,3);
    setHTML("#featured-animals",available.length?available.map(animalCard).join(""):empty("No animals currently available."));
  }
  if($("#home-campaign")){
    const campaign=db.campaigns.find(c=>c.active);
    setHTML("#home-campaign",campaign?'<p>'+e(campaign.name)+'</p><div style="margin-top:15px">'+progress(campaign)+'</div><div class="actions">'+btn("Donate","donate/how?campaign="+campaign.id)+'</div>':empty("No active campaigns."));
  }
});
