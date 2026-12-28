/* Profile, personal adoption history and personal donation history. */
"use strict";
initializers.push(()=>{
  const u=user();if(!u||admin())return;
  if(page==="account/profile"){
    fillProfile();
    setText("#profile-avatar",u.name.split(" ").slice(0,2).map(n=>n.charAt(0).toUpperCase()).join(""));
    setText("#profile-name",u.name);setText("#profile-role",u.role);
  }
  if(page==="account/adoptions")setHTML("#my-records",applicationTable(newest(db.applications)));
  if(page==="account/donations")setHTML("#my-records",donationTable(newest(db.myDonations),true));
});
forms.profile=async f=>{await api("profile",f);await loadState();updateNavigation();refreshPage();toast("Profile updated.");};
