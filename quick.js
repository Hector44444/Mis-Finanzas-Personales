const quick = document.getElementById("quick");
const captureURL = new URL(location.href);
captureURL.hash = "gasto";
$("captureLink").href = captureURL.href;
function openExpense(){
  if(quick.open || getComputedStyle($("auth")).display !== "none") return;
  const now=new Date();
  $("qdate").value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  $("qc").replaceChildren(...gc("gasto").map(c=>new Option(c,c)));
  setSubcategories();
  quick.showModal();
  $("qa").focus();
}
function setSubcategories(){
  const names=Object.keys(grp("gasto",$("qc").value)||{});
  $("qs").replaceChildren(...(names.length?names:["General"]).map(s=>new Option(s,s)));
  if(names.includes("Otros")) $("qs").value="Otros";
}
$("qc").onchange=setSubcategories;
$("quickOpen").onclick=openExpense;
$("quickClose").onclick=()=>quick.close();
quick.onclose=()=>{if(location.hash==="#gasto")history.replaceState(null,"",location.pathname+location.search)};
$("qform").onsubmit=e=>{
  e.preventDefault();
  const amount=Number($("qa").value.trim().replace(",","."));
  if(!Number.isFinite(amount)||amount<=0){$("qa").setCustomValidity("Introduce un importe mayor que cero.");$("qa").reportValidity();return}
  const category=$("qc").value, subcategory=$("qs").value;
  if(!gc("gasto").includes(category)){say("Vuelve a elegir la categoría");return}
  addMovement("gasto",category,subcategory,amount,$("qdate").value,$("qnote").value.trim(),$("qpay").value);
  quick.close(); $("qform").reset(); render();say("Gasto guardado en el Diario");
};
$("qa").oninput=()=>$("qa").setCustomValidity("");
function routeExpense(){if(location.hash==="#gasto")openExpense()}
window.addEventListener("hashchange",routeExpense);
new MutationObserver(routeExpense).observe($("auth"),{attributes:true,attributeFilter:["style"]});
routeExpense();
