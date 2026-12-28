/* Shared utilities and browser storage state. */
"use strict";

const $ = (selector) => document.querySelector(selector);
const today = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const dateLabel = (date) => date ? new Date(date + "T12:00:00").toLocaleDateString("en-GB") : "—";
const escapeHTML = (value = "") => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const e = escapeHTML;
const money = (n) => "RM " + Number(n).toLocaleString("en-MY", {maximumFractionDigits:2});
const newest = (list) => [...list].reverse();
const reportStages = ["Received","Verified","In Progress","Resolved"];
const reportRemarks = {
  "Received":"Your report has been received and is awaiting verification.",
  "Verified":"The club has verified the report.",
  "In Progress":"The club is coordinating care for the animal.",
  "Resolved":"The animal welfare case has been resolved.",
  "Rejected":"The report could not be verified. Please contact the club if you have further information."
};
let db={currentUser:null,reports:[],animals:[],applications:[],campaigns:[],donations:[],myDonations:[],enquiries:[],admins:[],members:[]};
const unavailable = (feature) => empty(feature+" is not connected yet.");
function user(){return db.currentUser;}
function admin(){return user()?.role==="Admin";}
// The root index.html owns browser storage, so all pages share one storage location.
// This request channel only uses browser messages; it does not contact a server.
let nextRequest=0;
const pending=new Map();
const localOrigin=event=>location.protocol==="file:"?["null","file://"].includes(event.origin):event.origin===location.origin;
window.addEventListener("message",event=>{
  if(event.source!==window.parent||!localOrigin(event))return;
  if(event.data?.app!=="pawsitive-result")return;
  const request=pending.get(event.data.id);if(!request)return;
  clearTimeout(request.timer);pending.delete(event.data.id);
  if(event.data.error)request.reject(Error(event.data.error));else request.resolve(event.data.value);
});
function api(route,body={}){
  if(window.parent===window)return Promise.reject(Error("Open the main index.html first."));
  return new Promise((resolve,reject)=>{
    const id=Date.now()+"-"+(++nextRequest)+"-"+Math.random().toString(36).slice(2);
    const timer=setTimeout(()=>{pending.delete(id);reject(Error("Unable to access browser storage. Reopen the main index.html."));},30000);
    pending.set(id,{resolve,reject,timer});
    window.parent.postMessage({app:"pawsitive-files",id,route,body},location.protocol==="file:"?"*":location.origin);
  });
}
async function loadState(){db=await api("state");}
