
"use strict";
$(function(){
// ===== [JSON] config + [AJAX] simulated load (real project: $.getJSON('data/campaigns.json')) =====
var CFG,DB=[],KEY="gw_donations",inr=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0});
var esc=function(s){return $("<div>").text(s==null?"":s).html()};
var SAMPLE=[];
function load(){ // [AJAX] real asynchronous JSON loading with jQuery
  return $.when($.getJSON("data/campaigns.json"),$.getJSON("data/sample-donations.json")).then(function(a,b){
    CFG=a[0];SAMPLE=b[0];var s=null;try{s=localStorage.getItem(KEY)}catch(e){}
    DB=s?JSON.parse(s):JSON.parse(JSON.stringify(SAMPLE));});}
function save(){try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){}}
var cmap=function(id){return CFG.campaigns.filter(function(c){return c.id===id})[0]};
function toast(t){$("#toast").text(t).addClass("on");clearTimeout(toast.t);toast.t=setTimeout(function(){$("#toast").removeClass("on")},2600)}
function confirmBox(t,p,fn){$("#mt").text(t);$("#mp").text(p);$("#modal").addClass("on");$("#my").off().on("click",function(){$("#modal").removeClass("on");fn()});$("#mn").off().on("click",function(){$("#modal").removeClass("on")});$("#my").trigger("focus")}
// ===== [DOM] calculation =====
function calc(){var a=+$("#amt").val()||0,n=Math.max(1,+$("#n").val()||1);if($("#freq").val()==="once")n=1;
  var fee=a*CFG.fee,cover=$("#cover").is(":checked"),paid=cover?a+fee:a,net=cover?a:a-fee,tot=paid*n,netT=net*n,c=cmap($("#camp").val());
  return{a:a,n:n,fee:fee*n,paid:tot,net:netT,tax:netT*CFG.taxRate,annual:$("#freq").val()==="monthly"?paid*12:paid,units:Math.floor(netT/c.rate),unit:c.unit}}
function paint(){if(!CFG)return;var r=calc();
  $("#out").html([["Total you pay",r.paid],["Processing fee ("+CFG.fee*100+"%)",r.fee],["Net to campaign",r.net],["Yearly equivalent",r.annual],["Estimated tax benefit",r.tax]].map(function(x){return"<div><span>"+x[0]+"</span><b>"+inr.format(x[1])+"</b></div>"}).join(""));
  $("#imp").text("Your impact: about "+r.units.toLocaleString("en-IN")+" "+r.unit+".")}
function validate(){var ok=true,first=null;function bad(id,m){$("#"+id).addClass("bad");$("#e-"+id).text(m);ok=false;first=first||$("#"+id)}
  $("#f input").removeClass("bad");$(".err").text("");
  if(!$("#anon").is(":checked")&&$.trim($("#name").val()).length<2)bad("name","Enter your name (at least 2 letters).");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($("#email").val()))bad("email","Enter a valid email, like name@mail.com.");
  if($("#loc").val()==="Other"&&$.trim($("#locOther").val()).length<2)bad("locOther","Enter the city or village for this gift.");
  var a=+$("#amt").val();if(!(a>=1&&a<=1000000))bad("amt","Amount must be between ₹1 and ₹10,00,000.");
  if(first)first.trigger("focus");return ok}
// ===== [jQuery] events =====
$("#f").on("input change","input,select",paint);
$("#freq").on("change",function(){$("#n").prop("disabled",this.value==="once").val(this.value==="once"?1:Math.max(+$("#n").val(),12))});
$("#chips").on("click",".chip",function(){$("#amt").val($(this).data("v"));paint()});
$("#go").on("click",function(){if(!validate())return;var b=$(this);
  confirmBox("Record this donation?",inr.format(calc().paid)+" to "+cmap($("#camp").val()).name+" ("+locVal()+") via "+$("#pay option:selected").text()+".",function(){
    b.addClass("load").prop("disabled",true).find(".t").text("Saving…");
    setTimeout(function(){var r=calc();DB.unshift({id:Date.now(),name:$("#anon").is(":checked")?"Anonymous":$.trim($("#name").val()),email:$("#email").val(),camp:$("#camp").val(),loc:locVal(),pay:$("#pay").val(),amt:r.a,freq:$("#freq").val(),n:r.n,date:new Date().toISOString().slice(0,10)});save();
      b.removeClass("load").prop("disabled",false).find(".t").text("✓ Saved");toast("Thank you! Donation recorded.");
      setTimeout(function(){b.find(".t").text("Donate and record")},1800);draw();location.hash="tracker"},900)})});
// ===== tracker =====
var tot=function(d){return d.amt*(d.freq==="once"?1:d.n)};
function draw(){var q=$.trim($("#q").val()).toLowerCase(),fc=$("#fc").val(),sum=0,by={};
  DB.forEach(function(d){sum+=tot(d);by[d.camp]=(by[d.camp]||0)+tot(d)});
  $("#kpi").html([["Total raised",inr.format(sum)],["Contributions",DB.length],["Average gift",inr.format(DB.length?sum/DB.length:0)]].map(function(k,i){return'<div class="card stat" style="background:'+["#ffe3ee","#e3f0ff","#e8f5e1"][i]+'"><b>'+k[1]+"</b><span>"+k[0]+"</span></div>"}).join(""));
  $("#stats").html($("#kpi").html());
  $("#prog").html(CFG.campaigns.map(function(c){var p=Math.min(100,(by[c.id]||0)/c.goal*100);return"<div><b>"+esc(c.name)+'</b> <span style="float:right">'+p.toFixed(0)+'%</span><div class="bar"><i data-w="'+p+'" style="background:'+c.color+'"></i></div></div>'}).join(""));
  setTimeout(function(){$(".bar i").each(function(){this.style.width=$(this).data("w")+"%"})},60);
  // [DOM] SVG donut
  var s=0,R=60,C=2*Math.PI*R,off=0,seg="";CFG.campaigns.forEach(function(c){var v=by[c.id]||0;if(!v)return;var l=v/sum*C;seg+='<circle cx="80" cy="80" r="'+R+'" fill="none" stroke="'+c.color+'" stroke-width="26" stroke-dasharray="'+l+" "+(C-l)+'" stroke-dashoffset="'+(-off)+'" transform="rotate(-90 80 80)"><title>'+esc(c.name)+": "+inr.format(v)+"</title></circle>";off+=l});
  $("#donut").html('<svg viewBox="0 0 160 160" width="190" role="img" aria-label="Donations by campaign">'+(seg||'<circle cx="80" cy="80" r="60" fill="none" stroke="#eee" stroke-width="26"/>')+'<text x="80" y="85" text-anchor="middle">'+DB.length+' gifts</text></svg>');
  var list=DB.filter(function(d){return(!fc||d.camp===fc)&&(d.name+" "+(d.loc||"")).toLowerCase().indexOf(q)>-1});
  $("#rows").html(list.map(function(d){var c=cmap(d.camp);return"<tr><td>"+esc(d.date)+"</td><td>"+esc(d.name)+'</td><td><span class="tag" style="background:'+c.color+'">'+esc(c.name)+"</span></td><td>"+esc(d.loc||"—")+"</td><td>"+esc(d.freq)+(d.freq==="once"?"":" × "+d.n)+"</td><td><b>"+inr.format(tot(d))+'</b></td><td><button class="btn sm alt del" data-id="'+d.id+'">Delete</button></td></tr>'}).join(""));
  $("#none").toggle(!list.length)}
$("#q,#fc").on("input change",draw);
$("#rows").on("click",".del",function(){var id=+$(this).data("id");confirmBox("Delete this record?","This removes it from your tracker.",function(){var i=DB.findIndex(function(d){return d.id===id}),old=DB.splice(i,1)[0];save();draw();toast("Deleted.")})});
function dl(name,txt,type){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:type}));a.download=name;a.click()}
$("#xj").on("click",function(){dl("donations.json",JSON.stringify(DB,null,2),"application/json")});
$("#xc").on("click",function(){dl("donations.csv","date,name,campaign,location,frequency,count,amount\n"+DB.map(function(d){return[d.date,'"'+d.name.replace(/"/g,'""')+'"',d.camp,'"'+(d.loc||"")+'"',d.freq,d.n,d.amt].join(",")}).join("\n"),"text/csv")});
$("#rs").on("click",function(){confirmBox("Reset to sample data?","Your own records will be replaced.",function(){DB=JSON.parse(JSON.stringify(SAMPLE));save();draw();toast("Sample data restored.")})});
// ===== routing =====
function route(){var h=(location.hash||"#home").slice(1);if(!$("#"+h).hasClass("view"))h="home";$(".view").removeClass("on");$("#"+h).addClass("on");$("nav a").removeClass("on").filter('[href="#'+h+'"]').addClass("on");window.scrollTo(0,0);if(CFG)draw()}
$(window).on("hashchange",route);
function locVal(){return $("#loc").val()==="Other"?$.trim($("#locOther").val()):$("#loc").val()}
$("#loc").on("change",function(){$("#locWrap").toggle(this.value==="Other")});
// ===== start =====
load().done(function(){
  var o=CFG.campaigns.map(function(c){return'<option value="'+c.id+'">'+esc(c.name)+"</option>"}).join("");$("#camp").html(o);$("#loc").html(CFG.locations.map(function(l){return"<option>"+esc(l)+"</option>"}).join("")+'<option value="Other">Other place…</option>');$("#fc").html('<option value="">All campaigns</option>'+o);
  $("#camps").html(CFG.campaigns.map(function(c){return'<article class="card" style="border-top:8px solid '+c.color+'"><h3>'+esc(c.name)+"</h3><p>"+esc(c.desc)+"</p><p>Goal: <b>"+inr.format(c.goal)+'</b></p><button class="btn sm" data-c="'+c.id+'">Donate to this</button></article>'}).join(""));
  $("#camps").on("click","button",function(){$("#camp").val($(this).data("c"));paint();location.hash="calculator"});
  paint();route();$("#pre").addClass("off")
}).fail(function(){$("#pre").addClass("off");$("#camps").html('<div class="card empty">Could not load data. Open the project with VS Code Live Server (not file://). <button class="btn sm" onclick="location.reload()">Retry</button></div>')});
});
