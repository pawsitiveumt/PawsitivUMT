/* Contact Us form. */
"use strict";
initializers.push(()=>{if(page==="about/contact"){setValue("#name",user()?.name);setValue("#email",user()?.email);}});

forms.contact=async(f,form)=>{
  const r=await api("contact",f);
  form.reset();setValue("#name",user()?.name);setValue("#email",user()?.email);
  toast("Enquiry "+r.id+" saved for local admin review.");
};
