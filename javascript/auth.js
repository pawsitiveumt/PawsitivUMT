/* Account login, registration, local account access and access restrictions. */
"use strict";
function protectPage(){
  const auth=document.body.dataset.auth;
  if(page==="account/setup-admin"){location.replace(user()?homeFile():urlFor("account/signin"));return false;}
  if(page==="home/guest"&&user()){location.replace(homeFile());return false;}
  if(page==="home/member"&&(!user()||admin())){location.replace(homeFile());return false;}
  if(page==="home/staff"&&!admin()){location.replace(homeFile());return false;}
  if(auth==="staff"&&!admin()){location.replace(user()?homeFile():urlFor("account/signin"));return false;}
  if(auth==="member"&&!user()){location.replace(urlFor(loginLink(page+location.search)));return false;}
  if(admin()&&page==="adoption/apply"){location.replace(urlFor("admin/applications"));return false;}
  if(user()&&["account/signin","account/register"].includes(page)){location.replace(homeFile());return false;}
  if(admin()&&["account/profile","account/adoptions","account/donations"].includes(page)){location.replace(homeFile());return false;}
  document.body.classList.remove("auth-pending");return true;
}
initializers.push(()=>{
  if(!["account/signin","account/register"].includes(page))return;
  if(nextSuffix()&&$("#login-notice"))$("#login-notice").hidden=false;
  document.querySelectorAll("[data-auth-return]").forEach(a=>a.href=a.getAttribute("href").split("?")[0]+nextSuffix());
});

actions.logout=async()=>{await api("logout",{});db.currentUser=null;goWithMessage("home","Signed out.");};
actions.forgot=()=>openDialog("Password help",notice("Contact a local administrator to reset your password. Administrators can reset regular user accounts from Manage Admin Accounts. No reset email is sent.")+action("Close","close","","secondary"));
forms.register=async f=>{const r=await api("register",f);db.currentUser=r.user;goWithMessage(returnAfterLogin(),"Account created.");};
forms.login=async f=>{const r=await api("login",f);db.currentUser=r.user;goWithMessage(admin()?"home":returnAfterLogin(),"Signed in successfully.");};

