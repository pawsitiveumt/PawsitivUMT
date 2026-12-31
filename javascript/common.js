/* Shared navigation, form handling and HTML helpers. */
"use strict";
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const pageFiles = {
  "home/guest": "index.html",
  "home/member": "home-user.html",
  "home/staff": "home-staff.html",
  "about/mission": "about.html",
  "about/club": "club.html",
  "about/contact": "contact.html",
  "report/new": "report-stray.html",
  "report/status": "report-status.html",
  "adoption/available": "adoption.html",
  "adoption/apply": "adoption-application.html",
  "adoption/status": "adoption-status.html",
  "donate/campaigns": "donate.html",
  "donate/how": "how-to-donate.html",
  "donate/records": "donation-record.html",
  "account/signin": "login.html",
  "account/register": "register.html",
  "account/profile": "profile.html",
  "account/adoptions": "my-adoption.html",
  "account/donations": "my-donation.html",
  "admin/overview": "admin-dashboard.html",
  "admin/reports": "manage-animal-reports.html",
  "admin/animals": "manage-animal-profiles.html",
  "admin/applications": "manage-adoption-applications.html",
  "admin/campaigns": "manage-fundraising.html",
  "admin/export": "generate-report.html",
  "admin/accounts": "manage-admin-accounts.html",
  "home": "index.html"
};
const initializers = [];
const forms = {};
const actions = {};
function homeFile() {return admin()?"home-staff.html":user()?"home-user.html":"index.html";}
function urlFor(path) {
  const [name,query=""] = path.split("?");
  const file = name==="home"?homeFile():pageFiles[name];
  return (file||"index.html")+(query?"?"+query:"");
}
function route(path) {location.assign(urlFor(path));}
function protectedRoute(path) {
  return /^(?:report\/(?:new|status)(?:\?id=RPT-\d+)?|adoption\/(?:available|apply|status)(?:\?(?:animal=ANI-|id=ADP-)\d+)?|account\/(?:profile|adoptions|donations))$/.test(path||"");
}
function loginLink(path="") {return "account/signin"+(protectedRoute(path)?"?next="+encodeURIComponent(path):"");}
function nextSuffix() {const next=params.get("next");return protectedRoute(next)?"?next="+encodeURIComponent(next):"";}
function returnAfterLogin() {const next=params.get("next");return protectedRoute(next)?next:"home";}
function setHTML(selector,value){const el=$(selector);if(el)el.innerHTML=value;}
function setText(selector,value){const el=$(selector);if(el)el.textContent=value;}
function setValue(selector,value){const el=$(selector);if(el)el.value=value??"";}
function setDate(){const el=$("#date");if(el){el.value=today();el.max=today();}}
function setOptions(selector,options,value=""){const el=$(selector);if(el){el.innerHTML=options.map(([v,t])=>'<option value="'+e(v)+'">'+e(t)+'</option>').join("");el.value=value;}}
function fillProfile(){const u=user();if(!u)return;for(const k of ["name","studentId","email","phone","address"]){setValue("#"+k,u[k]);}}
function refreshPage() {
  if($("#dialog")?.open)$("#dialog").close();
  initializers.forEach(fn=>fn());
}
let toastTimer;
function toast(message) { const el=$("#toast");if(!el)return;el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),4300); }
function goWithMessage(path,message) {try{sessionStorage.setItem("paws-flash",message);}catch{} route(path);}
function showFlash(){try{const m=sessionStorage.getItem("paws-flash");if(m){sessionStorage.removeItem("paws-flash");toast(m);}}catch{}}
const action = (label,name,id="",style="secondary small") => '<button type="button" class="btn '+style+'" data-action="'+name+'" data-id="'+e(id)+'">'+e(label)+'</button>';
const field = (label,name,type="text",placeholder="",value="",extra="") => '<div class="field"><label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" placeholder="'+e(placeholder)+'" value="'+e(value)+'" '+extra+'></div>';
function selectField(label,name,options,value="",required=false) { return '<div class="field"><label for="'+name+'">'+label+'</label><select id="'+name+'" name="'+name+'" '+(required?"required":"")+'>'+options.map(opt=>{const [v,t]=Array.isArray(opt)?opt:[opt,opt];return '<option value="'+e(v)+'" '+(String(v)===String(value)?"selected":"")+'>'+e(t)+'</option>'}).join("")+'</select></div>'; }
const area = (label,name,placeholder="",value="",extra="") => '<div class="field"><label for="'+name+'">'+label+'</label><textarea id="'+name+'" name="'+name+'" placeholder="'+e(placeholder)+'" '+extra+'>'+e(value)+'</textarea></div>';
const upload = (label,name,accept,required=false) => '<div class="field"><label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="file" accept="'+accept+'" '+(required?"required":"")+'><small>Choose a supported file.</small></div>';
const badge = (status) => '<span class="badge '+(["Pending","Under review","Received","Recovering","Reserved"].includes(status)?"pending":["In Progress","Under observation"].includes(status)?"info":["Rejected","Unavailable"].includes(status)?"rejected":["Closed","Adopted"].includes(status)?"neutral":"")+'">'+e(status)+'</span>';
const empty = (message) => '<div class="empty">'+e(message)+'</div>';
const notice = (message,warning=false) => '<div class="notice '+(warning?"warning":"")+'">'+e(message)+'</div>';

function btn(label,path,style=""){return '<a class="btn '+style+'" href="'+e(urlFor(path))+'">'+e(label)+'</a>';}
function table(headers,rows,message="No records found.") {
  return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join("")+'</tr></thead><tbody>'+ (rows.length?rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join("")+'</tr>').join(""):'<tr><td colspan="'+headers.length+'" class="muted">'+e(message)+'</td></tr>')+'</tbody></table></div><p class="muted">Showing '+rows.length+' record'+(rows.length===1?"":"s")+'</p>';
}
function openDialog(heading,body) {
  const d=$("#dialog");d.innerHTML='<div class="dialog-header"><h2 id="dialog-title">'+heading+'</h2><button class="close" type="button" data-action="close" aria-label="Close dialog">×</button></div>'+body;
  if(!d.open)d.showModal();
}
function detailList(object,fields) {return '<dl class="detail-list">'+fields.map(([label,key])=>'<div><dt>'+label+'</dt><dd>'+e(object[key]||"—")+'</dd></div>').join("")+'</dl>';}

function getFile(f,key,allowed){
 const file=f[key];if(!(file instanceof File)||!file.name)return "";
 const validExtension=(allowed.includes("image/jpeg")&&/\.jpe?g$/i.test(file.name))||(allowed.includes("image/png")&&/\.png$/i.test(file.name))||(allowed.includes("application/pdf")&&/\.pdf$/i.test(file.name));
 if(!allowed.includes(file.type)&&!validExtension)throw Error("Please choose a supported file format.");
 return file.name;
}
function updateNavigation(){
  document.querySelectorAll("[data-home-link]").forEach(a=>a.href=homeFile());
  document.querySelectorAll("[data-report-link]").forEach(a=>a.href=admin()?"manage-animal-reports.html":"report-stray.html");
  document.querySelectorAll("[data-adoption-link]").forEach(a=>a.href=admin()?"manage-adoption-applications.html":"adoption.html");
  const end=$(".nav-end");
  if(end){
    const menu='<button class="btn secondary menu-toggle" type="button" data-action="menu" aria-controls="nav-links" aria-expanded="false">☰ Menu</button>';
    const initials = user()
    ? user().name.trim().split(/\s+/).slice(0, 2)
        .map(n => n.charAt(0).toUpperCase()).join("")
    : "";
    
    end.innerHTML=(admin()?btn("Admin Dashboard","admin/overview","secondary")+btn(initials,"home/staff","secondary account-name")+action("Logout","logout","","secondary small"):user()?btn(initials,"account/profile","secondary account-name")+action("Logout","logout","","secondary small"):btn("Login","account/signin")+btn("Register","account/register","secondary"))+menu;
  }
}
actions.menu=b=>{const menu=$("#nav-links");if(menu)b.setAttribute("aria-expanded",menu.classList.toggle("open"));};
actions.close=()=>$("#dialog").close();
document.addEventListener("click",async ev=>{
  const b=ev.target.closest("[data-action]");if(!b)return;
  try{if(actions[b.dataset.action])await actions[b.dataset.action](b,b.dataset.id);}catch(err){toast(err.message||"Something went wrong.");}
});
document.addEventListener("submit",async ev=>{
  const form=ev.target.closest("form[data-form]");if(!form)return;
  ev.preventDefault();const handler=forms[form.dataset.form];
  if(!handler)return;
  const button=form.querySelector("button:not([type=button]),button[type=submit]");if(button?.disabled)return;if(button)button.disabled=true;try{await handler(Object.fromEntries(new FormData(form)),form);}catch(err){toast(err.message||"Something went wrong.");}finally{if(button)button.disabled=false;}
});
