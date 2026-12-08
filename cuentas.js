// Independent household calendar and standing instructions, stored with the user's account.
const adminPeriods = {};
const frequencies = ["Mensual","Trimestral","Anual"];
function bookFor(view){
 const key=view==="house"?"houseLedger":"bankDirectory";
 return S[key] ||= {banks:[],categories:[],entries:[]};
}
function htmlText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function currentPeriod(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")}
function dueIn(entry,month){
 const step={Mensual:1,Trimestral:3,Anual:12}[entry.frequency];
 return entry.active!=="Cancelado" && (12+month-Number(entry.month))%step===0;
}
function copyHouseYear(rows,from,to){
 const additions=[];
 for(const item of rows.filter(x=>x.date.startsWith(from+"-"))){
  const origin=item.origin||item.id;
  if(rows.some(x=>x.date.startsWith(to+"-")&&(x.origin||x.id)===origin))continue;
  const month=item.date.slice(5,7),day=Math.min(Number(item.date.slice(-2)),new Date(+to,+month,0).getDate());
  additions.push({...item,id:crypto.randomUUID(),origin,date:to+"-"+month+"-"+String(day).padStart(2,"0"),paid:false});
 }
 return additions;
}
function adminButton(label,action,id=""){return `<button class="btn g" data-admin="${action}" data-id="${htmlText(id)}">${htmlText(label)}</button>`}
function listName(rows,id){return rows.find(r=>r.id===id)?.name||"—"}
function cards(pairs){return '<div class="moneyCards">'+pairs.map(([label,amount])=>`<div><small>${htmlText(label)}</small><b>${eur(amount)}</b></div>`).join("")+'</div>'}
function amountOf(rows){return Math.round(rows.reduce((n,r)=>n+Math.round(r.amount*100),0))/100}
function bankMark(b){
 const color=/^#[0-9a-f]{6}$/i.test(b.color)?b.color:"#6044cc";
 const img=/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(b.logo||"")?`<img alt="" src="${b.logo}">`:htmlText(b.name.slice(0,2).toUpperCase());
 return `<span class="bankMark" style="border-color:${color}">${img}</span>`;
}
function drawAdmin(view){
 const book=bookFor(view),period=adminPeriods[view]||currentPeriod(),year=period.slice(0,4);
 const house=view==="house",monthRows=book.entries.filter(x=>x.date?.startsWith(period)).sort((a,b)=>a.date.localeCompare(b.date));
 const month=Number(period.slice(5));
 let body='';
 if(house){
 const annual=book.entries.filter(x=>x.date.startsWith(year));
 body='<div class="card"><h3>Recibos del mes</h3>'+ (monthRows.map(r=>`<article class="charge"><div><strong>${htmlText(r.name)}</strong><small>${htmlText(listName(book.categories,r.category))} · ${htmlText(listName(book.banks,r.bank))} · ${htmlText(r.date.split("-").reverse().join("/"))}</small></div><b>${eur(r.amount)}</b>${adminButton(r.paid?"✓ Pagado":"Pendiente","paid",r.id)}${adminButton("Editar","entry",r.id)}</article>`).join("")||'<p class="hint">Aún no hay recibos en este mes.</p>')+
 cards([["Total del mes",amountOf(monthRows)],["Pendiente del mes",amountOf(monthRows.filter(r=>!r.paid))],["Estimado "+year,amountOf(annual)],["Pagado "+year,amountOf(annual.filter(r=>r.paid))]])+'</div>';
 }else{
 for(const group of ["Mis cargos","Cargos casa"]){
 const rows=book.entries.filter(x=>x.group===group);
 body+=`<section class="card"><h3>${group}</h3>`+(rows.map(r=>`<article class="charge"><div><strong>${htmlText(r.name)}</strong><small>${htmlText(listName(book.banks,r.bank))} · ${htmlText(r.frequency)}${r.frequency==="Mensual"?"":" · desde "+MF[r.month-1]} · ${htmlText(r.active)}</small><small>${htmlText(r.iban||"")} ${htmlText(r.note||"")}</small></div><b>${eur(r.amount)}</b>${adminButton("Editar","entry",r.id)}</article>`).join("")||'<p class="hint">Sin domiciliaciones.</p>')+
 cards(frequencies.map(f=>[f,amountOf(rows.filter(r=>r.frequency===f&&r.active!=="Cancelado"))]).concat([["Cargo en "+MF[month-1],amountOf(rows.filter(r=>dueIn(r,month)))]]))+'</section>';
 }
 }
 body+='<div class="card"><h3>Bancos</h3>'+book.banks.map(b=>{
 const rows=book.entries.filter(x=>x.bank===b.id),pending=amountOf(monthRows.filter(r=>r.bank===b.id&&!r.paid));
 return `<article class="bankItem"><div>${bankMark(b)}<strong>${htmlText(b.name)}</strong>${adminButton("Editar","bank",b.id)}</div>${house?cards([["Saldo indicado",b.balance],["Pendiente del mes",pending],["Saldo tras pendientes",b.balance-pending]]):["Mis cargos","Cargos casa"].map(group=>{const relevant=rows.filter(r=>r.group===group&&r.active!=="Cancelado");return '<small>'+group+'</small>'+cards(frequencies.map(f=>[f,amountOf(relevant.filter(r=>r.frequency===f))]).concat([["Este mes",amountOf(relevant.filter(r=>dueIn(r,month)))]]))}).join("")}</article>`
 }).join("")+adminButton("Añadir banco","bank")+'</div>';
 if(house)body+='<details><summary>Categorías de recibos</summary>'+book.categories.map(c=>adminButton(c.name,"category",c.id)).join(" ")+adminButton("Añadir categoría","category")+'</details>';
 $("v-"+view).innerHTML=`<h2>${house?"Gestión Gastos Casa":"Bancos"}</h2><div class="tools"><label>Mes <input aria-label="Mes" type="month" data-period value="${period}"></label>${adminButton(house?"Añadir recibo":"Añadir domiciliación","entry")}${house?adminButton("Copiar un año","copy"):""}</div><div class="adminCards">${body}</div>`;
}
async function resizeLogo(file){
 const img=await createImageBitmap(file),scale=Math.min(1,96/Math.max(img.width,img.height)),canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);img.close();return canvas.toDataURL("image/png");
}
function editAdmin(view,action,id){
 const book=bookFor(view),house=view==="house",period=adminPeriods[view]||currentPeriod();
 const rows=action==="category"?book.categories:action==="bank"?book.banks:book.entries;
 const item=rows.find(x=>x.id===id),fields=[];
 const field=(key,label,type="text",options,initial="")=>fields.push({key,label,type,options,initial:item?.[key]??initial});
 if(action==="copy"){field("from","Año de origen","year",null,+period.slice(0,4)-1);field("to","Año de destino","year",null,+period.slice(0,4))}
 else{
 field("name",action==="bank"?"Nombre del banco":action==="category"?"Nombre de categoría":"Recibo / cuota");
 if(action==="bank"){field("color","Color","color",null,"#6044cc");field("logo","Logo (opcional)","file");if(house)field("balance","Saldo disponible hoy (€)","balance",null,0)}
 if(action==="entry"){
 field("amount","Importe (€)","amount");
 if(!book.banks.length||(house&&!book.categories.length)){say("Crea primero un banco"+(house?" y una categoría":""));return}
 field("bank","Banco","select",book.banks.map(b=>[b.id,b.name]));
 if(house){field("date","Fecha de cargo","date",null,period+"-01");field("category","Categoría","select",book.categories.map(c=>[c.id,c.name]))}
 else{field("group","Grupo","select",["Mis cargos","Cargos casa"]);field("frequency","Periodicidad","select",frequencies);field("month","Mes de referencia para cargos trimestrales o anuales","select",MF.map((m,i)=>[i+1,m]));field("iban","IBAN de cargo (opcional)");field("note","Observaciones (opcional)");field("active","Estado","select",["Activo","Cancelado"])}
 }}
 const dialog=document.createElement("dialog");dialog.className="accountDialog";
 const form=document.createElement("form");dialog.append(form);
 const title=document.createElement("h2");title.textContent=({entry:house?"Recibo de casa":"Domiciliación",bank:"Banco",category:"Categoría",copy:"Copiar recibos de un año"})[action];form.append(title);
 for(const f of fields){
 const label=document.createElement("label");label.textContent=f.label;const el=document.createElement(f.options?"select":"input");el.name=f.key;
 if(f.options){for(const opt of f.options){const [v,l]=Array.isArray(opt)?opt:[opt,opt];el.add(new Option(l,v))}}
 else{el.type=["amount","balance","year"].includes(f.type)?"number":f.type;if(f.type==="file")el.accept="image/png,image/jpeg,image/webp";if(f.type==="year"){el.min=1900;el.max=2100}if(f.type==="amount")el.min=0;if(["amount","balance"].includes(f.type))el.step=".01"}
 if(f.initial!==""&&f.type!=="file")el.value=f.initial;
 el.required=!["logo","note","iban"].includes(f.key);label.append(el);form.append(label)
 }
 const buttons=document.createElement("div");buttons.className="tools";form.append(buttons);
 function button(label,fn){const b=document.createElement("button");b.className="btn g";b.type="button";b.textContent=label;b.onclick=fn;buttons.append(b);return b}
 const submit=button("Guardar");submit.type="submit";button("Cancelar",()=>dialog.close());
 const finish=()=>{save();dialog.close();drawAdmin(view)};
 if(item)button("Eliminar",()=>{if(action!=="entry"&&book.entries.some(x=>x[action]===id)){say("Reasigna primero los recibos asociados");return}if(confirm("¿Eliminar este registro?")){rows.splice(rows.indexOf(item),1);finish()}});
 form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;
 try{const values={};for(const f of fields){const el=form.elements[f.key];if(f.type==="file"){if(el.files[0])values.logo=await resizeLogo(el.files[0])}else values[f.key]=["amount","balance"].includes(f.type)?Number(el.value):el.value.trim()}
 if(action==="copy"){if(values.from===values.to)throw Error("Elige dos años distintos");const added=copyHouseYear(rows,values.from,values.to);rows.push(...added);adminPeriods[view]=values.to+period.slice(4);say(added.length+" recibos copiados como pendientes")}
 else{if(!values.name)throw Error("Escribe un nombre");if(item)Object.assign(item,values);else rows.push({id:crypto.randomUUID(),...values});if(values.date)adminPeriods[view]=values.date.slice(0,7)}
 finish()}catch(error){alert(error.message||"Revisa los datos");submit.disabled=false}};
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
}
document.addEventListener("change",e=>{if(e.target.matches("[data-period]")&&e.target.value){const view=e.target.closest(".admin").id.slice(2);adminPeriods[view]=e.target.value;drawAdmin(view)}});
document.addEventListener("click",e=>{const btn=e.target.closest("[data-admin]");if(!btn)return;const view=btn.closest(".admin").id.slice(2),{admin,id}=btn.dataset;
 if(admin==="paid"){const r=bookFor(view).entries.find(x=>x.id===id);r.paid=!r.paid;save();drawAdmin(view)}else editAdmin(view,admin,id)});
