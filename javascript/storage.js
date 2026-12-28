/* Browser-only persistence using localStorage. No file picker or server. */
"use strict";

class PawsitiveStorage {
  constructor(){
    this.sessionId=null;
    // Keep a signed-in coursework session in the current tab across refreshes.
    // The accounts and reports themselves still use localStorage.
    try{
      const id=sessionStorage.getItem("PawsitiveUMT.sessionId");
      if(/^USR-\d+$/.test(id||""))this.sessionId=id;
    }catch{}
  }
  setSession(id){
    this.sessionId=id;
    try{
      if(id)sessionStorage.setItem("PawsitiveUMT.sessionId",id);
      else sessionStorage.removeItem("PawsitiveUMT.sessionId");
    }catch{}
  }
  read(key){
    try {
      const raw=localStorage.getItem("PawsitiveUMT."+key);
      if(raw===null)return [];
      const result=JSON.parse(raw);
      if(!Array.isArray(result))throw Error("Invalid saved data.");
      return result;
    }catch(err){
      throw Error("Could not read saved "+key+". Check browser storage settings; existing data has not been changed.");
    }
  }
  save(key,rows){
    try{
      localStorage.setItem("PawsitiveUMT."+key,JSON.stringify(rows));
    }catch(err){
      if(err.name==="QuotaExceededError")throw Error("Browser storage is full. Your existing data has not been changed. Try a smaller photo. Do not clear browser data unless you intend to remove accounts and reports.");
      throw Error("Unable to save "+key+". Allow browser storage and try again.");
    }
  }
  accounts(){
    const rows=this.read("accounts");
    // Seed once on a fresh installation. Preserve every existing account, and
    // never reset an administrator's password or recreate the initial account
    // if an administrator from a previous installation already exists.
    if(!rows.some(a=>a.role==="Admin")){
      let email="admin@pawsitiveumt.local",n=1;
      while(rows.some(a=>a.email===email))email="admin+"+(n++)+"@pawsitiveumt.local";
      rows.push({
        id:this.idFor(rows,"USR"),name:"Administrator",studentId:"",email,
        role:"Admin",phone:"",address:"",
        passwordHash:"pbkdf2:1e103a56d7edc32c0f331ac71164def9:3e9f24266199709ba3fbea85fa7d8dba85d3daaec18d523a3d64928f39edbe73"
      });
      this.save("accounts",rows);
    }
    return rows;
  }
  reports(){return this.read("reports");}
  // Only the requested report photo is returned to its owner or administrator.
  reportSummary(r){const {photoData,...summary}=r;return summary;}
  idFor(rows,prefix){return prefix+"-"+String(Math.max(0,...rows.map(row=>Number(row.id.split("-").pop())||0))+1).padStart(3,"0");}
  text(v,label,max=300,required=true){v=typeof v==="string"?v.trim():"";if((required&&!v)||v.length>max)throw Error("Invalid "+label+".");return v;}
  email(v){v=this.text(v,"email",254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw Error("Enter a valid email.");return v;}
  choice(v,choices,label){if(!choices.includes(v))throw Error("Invalid "+label+".");return v;}
  today(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
  date(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||v>this.today())throw Error("Invalid report date.");return v;}
  safeUser(u){if(!u)return null;const {passwordHash,...safe}=u;return safe;}
  requireUser(u,admin=false){if(!u)throw Error("Please sign in.");if(admin&&u.role!=="Admin")throw Error("Administrator access required.");}
  async passwordHash(password,salt){
    // Salted PBKDF2 hashes. Account permissions are still local-only, not real server security.
    const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
    salt=salt||hex(crypto.getRandomValues(new Uint8Array(16)));
    const saltBytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
    const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:saltBytes,iterations:210000},key,256);
    return "pbkdf2:"+salt+":"+hex(new Uint8Array(bits));
  }
  async verify(password,stored){
    const [alg,salt,hash]=String(stored).split(":");
    if(alg!=="pbkdf2"||!/^[0-9a-f]{32}$/.test(salt)||!/^[0-9a-f]{64}$/.test(hash))return false;
    return await this.passwordHash(password,salt)===stored;
  }
  remarks(status){return {"Received":"Your report has been received and is awaiting verification.","Verified":"The club has verified the report.","In Progress":"The club is coordinating care for the animal.","Resolved":"The animal welfare case has been resolved.","Rejected":"The report could not be verified."}[status];}
  amount(v){
    if(typeof v!=="string"&&typeof v!=="number")throw Error("Enter a valid amount.");
    const n=Number(v);
    if(!Number.isFinite(n)||n<=0||n>10000000||Math.abs(n*100-Math.round(n*100))>0.00001)throw Error("Enter a positive amount with at most two decimal places.");
    return Math.round(n*100)/100;
  }
  image(v){
    if(typeof v!=="string"||v.length>4200000)throw Error("Photo must be 3 MB or smaller.");
    const bytes=Uint8Array.from(atob(v),x=>x.charCodeAt(0));
    if(bytes.length>3*1024*1024)throw Error("Photo must be 3 MB or smaller.");
    const png=[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x),jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
    if(!png&&!jpg)throw Error("Upload a JPG or PNG photo.");
    return "data:image/"+(png?"png":"jpeg")+";base64,"+v;
  }
  adoptionRemarks(status){
    return {"Under review":"Your application has been received and is awaiting review.","Approved":"Your application has been approved. Contact the adoption team to arrange the handover.","Rejected":"Your application was not approved.","Closed":"The adoption has been completed."}[status];
  }
  animalStatus(a,applications){
    const records=applications.filter(x=>x.animalId===a.id);
    if(records.some(x=>x.status==="Closed"))return "Adopted";
    if(records.some(x=>x.status==="Approved"))return "Reserved";
    return a.status;
  }
  async handle(route,f={}){
    const accounts=await this.accounts(),u=accounts.find(a=>a.id===this.sessionId)||null;
    if(route==="state"){
      const reports=u?await this.reports():[];
      const isAdmin=u?.role==="Admin",applications=this.read("applications"),donations=this.read("donations"),animals=this.read("animals").map(a=>({...a,baseStatus:a.status,status:this.animalStatus(a,applications)}));
      const publicDonations=donations.map(({id,campaignId,campaign,date,amount,status})=>({id,campaignId,campaign,date,amount,status}));
      return {
        currentUser:this.safeUser(u),reports:u?(isAdmin?reports:reports.filter(r=>r.userId===u.id)).map(r=>this.reportSummary(r)):[],connected:true,
        admins:isAdmin?accounts.filter(a=>a.role==="Admin").map(({id,name,email,studentId})=>({id,name,email,studentId})):[],
        members:isAdmin?accounts.filter(a=>a.role!=="Admin").map(({id,name,email,role})=>({id,name,email,role})):[],
        animals:isAdmin?animals:animals.filter(a=>a.status==="Available"),
        applications:isAdmin?applications:u?applications.filter(a=>a.userId===u.id):[],
        campaigns:this.read("campaigns"),donations:isAdmin?donations:publicDonations,
        myDonations:u?donations.filter(d=>d.userId===u.id):[],enquiries:isAdmin?this.read("enquiries"):[]
      };
    }
    switch(route){
      case "register":
      case "admin/create-account":{
        const createAdmin=route==="admin/create-account";
        if(createAdmin)this.requireUser(u,true);
        const em=this.email(f.email);
        if(accounts.some(a=>a.email===em))throw Error("An account with this email already exists.");
        if(typeof f.password!=="string"||f.password.length<12||f.password.length>128||f.password!==f.confirm)throw Error("Use matching passwords of 12–128 characters.");
        const account={
          name:this.text(f.name,"name",120),
          studentId:this.text(f.studentId,"student/staff ID",80,!createAdmin),
          email:em,
          role:createAdmin?"Admin":this.choice(f.role,["Student","Staff"],"account type"),
          phone:"",address:"",passwordHash:await this.passwordHash(f.password)
        };
        const latest=this.accounts();
        if(createAdmin)this.requireUser(latest.find(a=>a.id===this.sessionId),true);
        if(latest.some(a=>a.email===em))throw Error("An account with this email already exists.");
        account.id=this.idFor(latest,"USR");
        latest.push(account);this.save("accounts",latest);
        // Creating another administrator leaves the current administrator signed in.
        if(!createAdmin)this.setSession(account.id);
        return {user:this.safeUser(account)};
      }
      case "admin/change-password":{
        this.requireUser(u,true);
        if(typeof f.currentPassword!=="string"||f.currentPassword.length>128||!await this.verify(f.currentPassword,u.passwordHash))throw Error("Current password is incorrect.");
        if(typeof f.password!=="string"||f.password.length<12||f.password.length>128||f.password!==f.confirm)throw Error("Use matching passwords of 12–128 characters.");
        if(f.currentPassword===f.password)throw Error("Choose a different password.");
        const hash=await this.passwordHash(f.password);
        const latest=this.accounts();
        const current=latest.find(a=>a.id===this.sessionId);
        this.requireUser(current,true);
        if(current.passwordHash!==u.passwordHash)throw Error("Password changed in another session. Please try again.");
        current.passwordHash=hash;
        this.save("accounts",latest);
        return {};
      }
      case "login":{
        const account=accounts.find(a=>a.email===this.email(f.email));
        if(!account||typeof f.password!=="string"||f.password.length>128||!await this.verify(f.password,account.passwordHash))throw Error("Incorrect email or password.");
        this.setSession(account.id);return {user:this.safeUser(account)};
      }
      case "logout":this.setSession(null);return {};
      case "profile":{
        this.requireUser(u);
        Object.assign(u,{name:this.text(f.name,"name",120),studentId:this.text(f.studentId,"student/staff ID",80,false),phone:this.text(f.phone,"phone",40,false),address:this.text(f.address,"address",1000,false)});
        this.save("accounts",accounts);return {user:this.safeUser(u)};
      }
      case "report":{
        this.requireUser(u);
        const rows=await this.reports();
        const id=this.idFor(rows,"RPT");
        const r={id,userId:u.id,email:u.email,type:this.choice(f.type,["Cat","Dog","Other"],"animal type"),urgency:this.choice(f.urgency,["Normal","Medium","High"],"urgency"),date:this.date(f.date),description:this.text(f.description,"description",3000),location:this.text(f.location,"location",300),status:"Received",remarks:this.remarks("Received"),updated:this.today(),photo:""};
        let bytes;
        if(f.photo){
          if(typeof f.photo!=="string"||f.photo.length>4200000)throw Error("Photo must be 3 MB or smaller.");
          bytes=Uint8Array.from(atob(f.photo),x=>x.charCodeAt(0));
          if(bytes.length>3*1024*1024)throw Error("Photo must be 3 MB or smaller.");
          const png=[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x),jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
          if(!png&&!jpg)throw Error("Upload a JPG or PNG photo.");
          r.photo=png?"photo.png":"photo.jpg";
        }
        if(bytes)r.photoData=f.photo;
        rows.push(r);
        // Store the record and its original photo together; if quota is exceeded,
        // setItem fails without overwriting the previous records.
        this.save("reports",rows);
        return {id};
      }
      case "admin/report-update":{
        this.requireUser(u,true);
        const rows=this.reports();
        const r=rows.find(r=>r.id===f.id);
        if(!r)throw Error("Report not found.");
        r.status=this.choice(f.status,["Received","Verified","In Progress","Resolved","Rejected"],"status");
        r.remarks=this.text(f.remarks,"remarks",3000,false)||this.remarks(r.status);r.updated=this.today();
        this.save("reports",rows);return {};
      }
      case "photo":{
        this.requireUser(u);
        const r=(await this.reports()).find(r=>r.id===f.id&&(u.role==="Admin"||r.userId===u.id));
        if(!r||!/^photo\.(jpg|png)$/.test(r.photo))throw Error("Photo unavailable.");
        if(!r.photoData)throw Error("Photo unavailable.");
        return {url:"data:image/"+(r.photo.endsWith(".png")?"png":"jpeg")+";base64,"+r.photoData,name:r.id+"-"+r.photo};
      }
      case "admin/animal-save":{
        this.requireUser(u,true);
        const rows=this.read("animals"),existing=f.id?rows.find(a=>a.id===f.id):null;
        if(f.id&&!existing)throw Error("Animal not found.");
        const a={id:existing?.id||this.idFor(rows,"ANI"),name:this.text(f.name,"animal name",120),type:this.choice(f.type,["Cat","Dog","Other"],"animal type"),age:this.choice(f.age,["Under 1 year","1–2 years","Over 2 years"],"age"),gender:this.choice(f.gender,["Male","Female","Unknown"],"gender"),health:this.text(f.health,"health condition",500),location:this.text(f.location,"location",300),status:this.choice(f.status,["Available","Reserved","Adopted","Unavailable"],"adoption status"),photo:existing?.photo||""};
        // Active approved/completed applications override the manually selected status.
        if(f.removePhoto==="on")a.photo="";
        if(f.photo)a.photo=this.image(f.photo);
        if(existing)Object.assign(existing,a);else rows.push(a);
        this.save("animals",rows);return {id:a.id};
      }
      case "admin/animal-delete":{
        this.requireUser(u,true);
        const rows=this.read("animals");
        if(!rows.some(a=>a.id===f.id))throw Error("Animal not found.");
        if(this.read("applications").some(a=>a.animalId===f.id))throw Error("This animal has adoption records. Mark it unavailable instead.");
        this.save("animals",rows.filter(a=>a.id!==f.id));return {};
      }
      case "adoption":{
        this.requireUser(u);
        if(u.role==="Admin")throw Error("Please sign in as a regular user.");
        const rows=this.read("applications"),animal=this.read("animals").find(a=>a.id===f.animalId);
        if(!animal||this.animalStatus(animal,rows)!=="Available")throw Error("The selected animal is no longer available.");
        if(rows.some(a=>a.animalId===animal.id&&a.userId===u.id&&["Under review","Approved"].includes(a.status)))throw Error("You already have an active application for this animal.");
        if(f.consent!=="on")throw Error("Please agree to the adoption guidelines.");
        const id=this.idFor(rows,"ADP");
        rows.push({id,userId:u.id,animalId:animal.id,animal:animal.name,name:this.text(f.name,"name",120),studentId:this.text(f.studentId,"student/staff ID",80),email:u.email,phone:this.text(f.phone,"phone",40),address:this.text(f.address,"address",1000),reason:this.text(f.reason,"adoption reason",3000),experience:this.text(f.experience,"care experience",3000),date:this.today(),updated:this.today(),status:"Under review",remarks:this.adoptionRemarks("Under review")});
        this.save("applications",rows);return {id};
      }
      case "admin/application-update":{
        this.requireUser(u,true);
        const rows=this.read("applications"),a=rows.find(x=>x.id===f.id);
        if(!a)throw Error("Application not found.");
        const status=this.choice(f.status,["Under review","Approved","Rejected","Closed"],"application status");
        if(a.status==="Closed"&&status!=="Closed")throw Error("A completed adoption cannot be reopened.");
        if(status==="Closed"&&!["Approved","Closed"].includes(a.status))throw Error("Approve the application before completing adoption.");
        if(status==="Approved"){
          const animal=this.read("animals").find(x=>x.id===a.animalId);
          if(!animal||!["Available","Reserved"].includes(animal.status)||rows.some(x=>x.id!==a.id&&x.animalId===a.animalId&&["Approved","Closed"].includes(x.status)))throw Error("This animal is unavailable or reserved for another application.");
        }
        a.status=status;a.remarks=this.text(f.remarks,"remarks",3000,false)||this.adoptionRemarks(status);a.updated=this.today();
        if(status==="Closed")for(const other of rows)if(other.id!==a.id&&other.animalId===a.animalId&&other.status==="Under review"){other.status="Rejected";other.remarks="This animal has been adopted.";other.updated=this.today();}
        this.save("applications",rows);return {};
      }
      case "admin/campaign-save":{
        this.requireUser(u,true);
        const rows=this.read("campaigns"),existing=f.id?rows.find(c=>c.id===f.id):null;
        if(f.id&&!existing)throw Error("Campaign not found.");
        const c={id:existing?.id||this.idFor(rows,"CMP"),name:this.text(f.name,"campaign name",120),description:this.text(f.description,"description",2000),goal:this.amount(f.goal),active:this.choice(f.active,["true","false"],"campaign status")==="true"};
        if(existing)Object.assign(existing,c);else rows.push(c);
        this.save("campaigns",rows);return {id:c.id};
      }
      case "admin/campaign-delete":{
        this.requireUser(u,true);
        const rows=this.read("campaigns");
        if(!rows.some(c=>c.id===f.id))throw Error("Campaign not found.");
        if(this.read("donations").some(d=>d.campaignId===f.id))throw Error("This campaign has donation records. Close it instead.");
        this.save("campaigns",rows.filter(c=>c.id!==f.id));return {};
      }
      case "donation":{
        const c=this.read("campaigns").find(x=>x.id===f.campaignId&&x.active);
        if(!c)throw Error("This campaign is unavailable.");
        const rows=this.read("donations"),id=this.idFor(rows,"DON");
        rows.push({id,userId:u?.id||null,name:this.text(f.name,"donor name",120),email:u?u.email:this.email(f.email),campaignId:c.id,campaign:c.name,date:this.today(),updated:this.today(),amount:null,status:"Pending",remarks:"Donation interest recorded. No payment has been processed."});
        this.save("donations",rows);return {id};
      }
      case "admin/donation-update":{
        this.requireUser(u,true);
        const rows=this.read("donations"),d=rows.find(x=>x.id===f.id);
        if(!d)throw Error("Donation record not found.");
        const status=this.choice(f.status,["Pending","Verified","Rejected"],"donation status");
        // The amount is entered only by an administrator recording an offline
        // contribution, never collected from the public or detected automatically.
        d.amount=status==="Verified"?this.amount(f.amount):null;
        if(status==="Verified"&&f.confirmOffline!=="on")throw Error("Confirm that this is an offline record, not an online payment.");
        d.status=status;d.updated=this.today();
        d.remarks=this.text(f.remarks,"remarks",1000,false)||(status==="Verified"?"Offline contribution manually recorded by an administrator.":status==="Rejected"?"Donation record rejected.":"Awaiting offline confirmation.");
        this.save("donations",rows);return {};
      }
      case "contact":{
        const rows=this.read("enquiries"),id=this.idFor(rows,"ENQ");
        rows.push({id,name:this.text(f.name,"name",120),email:this.email(f.email),subject:this.text(f.subject,"subject",200),message:this.text(f.message,"message",3000),date:this.today(),status:"New"});
        this.save("enquiries",rows);return {id};
      }
      case "admin/enquiry-update":{
        this.requireUser(u,true);
        const rows=this.read("enquiries"),enquiry=rows.find(x=>x.id===f.id);
        if(!enquiry)throw Error("Enquiry not found.");
        enquiry.status=this.choice(f.status,["New","Reviewed"],"enquiry status");
        this.save("enquiries",rows);return {};
      }
      case "admin/reset-member-password":{
        this.requireUser(u,true);
        const target=accounts.find(a=>a.id===f.id&&a.role!=="Admin");
        if(!target)throw Error("Regular account not found.");
        if(typeof f.password!=="string"||f.password.length<12||f.password.length>128||f.password!==f.confirm)throw Error("Use matching passwords of 12–128 characters.");
        const hash=await this.passwordHash(f.password),latest=this.accounts();
        this.requireUser(latest.find(a=>a.id===this.sessionId),true);
        const member=latest.find(a=>a.id===f.id&&a.role!=="Admin");
        if(!member)throw Error("Regular account not found.");
        member.passwordHash=hash;this.save("accounts",latest);return {};
      }
      default:throw Error("Feature not available.");
    }
  }
}
