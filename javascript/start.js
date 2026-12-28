"use strict";
function pageLifecycle(app,extra={}){
  window.parent.postMessage({app,...extra},location.protocol==="file:"?"*":location.origin);
}
async function activatePage(){
  if(window.parent===window){
    // Opening any individual HTML directly takes the user to the main launcher.
    location.replace("../index.html");return;
  }
  pageLifecycle("pawsitive-page-loading");
  try{
    await loadState();
    if(!protectPage())return; // The destination page will signal when it is ready.
    updateNavigation();refreshPage();showFlash();
  }catch(err){
    document.body.classList.remove("auth-pending");
    setHTML("#main",notice("Could not open the saved data. "+err.message,true));
  }
  pageLifecycle("pawsitive-page-ready",{page:location.pathname.split("/").pop()+location.search});
}
activatePage();
window.addEventListener("pageshow",event=>{if(event.persisted)activatePage();});
