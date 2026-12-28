/* The root page shares localStorage across the separate HTML pages. */
"use strict";
const store=new PawsitiveStorage(),frame=document.querySelector("#website");
const loader=document.querySelector("#page-loader");
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
let queue=Promise.resolve(),hideTimer,watchdog,minUntil=0,pageSignalled=false;
function originOK(origin){return location.protocol==="file:"?["null","file://"].includes(origin):origin===location.origin;}
const targetOrigin=location.protocol==="file:"?"*":location.origin;

// Restore only known internal page names, never an arbitrary URL.
const internalPages=new Set([
  "index.html","home-user.html","home-staff.html","about.html","club.html","contact.html",
  "report-stray.html","report-status.html","adoption.html","adoption-application.html",
  "adoption-status.html","donate.html","how-to-donate.html","donation-record.html",
  "login.html","register.html","profile.html","my-adoption.html","my-donation.html",
  "admin-dashboard.html","manage-animal-reports.html","manage-animal-profiles.html",
  "manage-adoption-applications.html","manage-fundraising.html","generate-report.html",
  "manage-admin-accounts.html"
]);
function safePage(value){
  if(typeof value!=="string"||value.length>600||/[\r\n#]/.test(value))return "index.html";
  return internalPages.has(value.split("?")[0])?value:"index.html";
}
function rememberedPage(){try{return safePage(sessionStorage.getItem("PawsitiveUMT.lastPage"));}catch{return "index.html";}}
function rememberPage(value){try{sessionStorage.setItem("PawsitiveUMT.lastPage",safePage(value));}catch{}}

function showLoader(){
  clearTimeout(hideTimer);clearTimeout(watchdog);
  loader.hidden=false;loader.classList.remove("is-leaving");
  frame.setAttribute("aria-busy","true");
  minUntil=performance.now()+(reducedMotion.matches?0:320);
  // Fail open if a page or script fails; never leave users behind a stuck overlay.
  watchdog=setTimeout(finishLoader,6000);
}
function finishLoader(){
  clearTimeout(watchdog);clearTimeout(hideTimer);
  if(loader.hidden)return;
  hideTimer=setTimeout(()=>{
    loader.classList.add("is-leaving");
    frame.setAttribute("aria-busy","false");
    hideTimer=setTimeout(()=>{loader.hidden=true;},reducedMotion.matches?0:150);
  },Math.max(0,minUntil-performance.now()));
}
window.addEventListener("message",event=>{
  const m=event.data;
  if(event.source!==frame.contentWindow||!originOK(event.origin)||!m)return;
  if(m.app==="pawsitive-page-loading"){
    pageSignalled=true;showLoader();return;
  }
  if(m.app==="pawsitive-page-ready"){
    rememberPage(m.page);finishLoader();return;
  }
  if(m.app!=="pawsitive-files"||typeof m.id!=="string"||typeof m.route!=="string")return;
  const source=event.source;
  queue=queue.then(async()=>{
    try{
      const value=await store.handle(m.route,m.body);
      source.postMessage({app:"pawsitive-result",id:m.id,value},targetOrigin);
    }catch(err){
      source.postMessage({app:"pawsitive-result",id:m.id,error:err.message||"Unable to access browser storage."},targetOrigin);
    }
  }).catch(()=>{});
});
frame.addEventListener("load",()=>{
  // Compatibility fallback for a page that does not have the lifecycle script.
  if(!pageSignalled)finishLoader();
});
showLoader();
frame.src="html/"+rememberedPage();
