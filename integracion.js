window.journalInfo = month => {
  const items = S.mov.filter(m => m.t === 'inversion' && m.f.slice(0,7) === month);
  const total = rows => Math.round(rows.reduce((a,m)=>a+Number(m.i),0)*100)/100;
  return {items, count:items.length, total:total(items), manual:total(items.filter(m=>!m.portfolioMonth))};
};
window.unlinkClosing = month => { S.mov=S.mov.filter(m=>m.portfolioMonth!==month) };
window.clearClosingLinks = () => { S.mov=S.mov.filter(m=>!m.portfolioMonth) };
window.linkClosing = (month, total) => {
  const extra=Math.round((total-journalInfo(month).manual)*100)/100;
  const previous=S.mov.find(m=>m.portfolioMonth===month);
  unlinkClosing(month);
  if(extra<=0)return;
  const c=gc('inversion')[0]||'Inversión', s='Aportación de cartera';
  S.ppto.inversion[c] ||= {}; ensure('inversion',c,s);
  S.mov.push({id:previous?.id||crypto.randomUUID(),f:month+'-01',t:'inversion',c,s,i:extra,o:'Cierre mensual de cartera',portfolioMonth:month});
};
window.storePortfolio = state => { for(const m of S.mov.filter(x=>x.portfolioMonth)){
    const row=state.records.find(r=>r.month===m.portfolioMonth);
    if(row)linkClosing(row.month,row.contributions.reduce((a,b)=>a+b,0));else unlinkClosing(m.portfolioMonth)
  }
  S.portfolio=structuredClone(state);save();render() };
function recordPayment(index){
  const loan=S.pas[index], month=String(S.y)+'-'+String(+S.mes+1).padStart(2,'0');
  const expenses=S.mov.filter(m=>m.t==='gasto'&&m.f.startsWith(month)&&(!m.loanId||m.loanId===loan.loanId)&&m.i>0);
  const choices=[['new','Crear un gasto nuevo'],...expenses.map(m=>[m.id,m.f+' · '+cln(m.s)+' · '+eur(m.i)])];
  modal('Registrar cuota', 'Puedes vincular un gasto existente del mes o registrar un nuevo pago. Solo el capital amortizado reduce la deuda.',
    [{l:'Movimiento',o:choices},{l:'Fecha del pago nuevo',v:month+'-01'},{l:'Cuota total (€)',n:true,v:loan.q||''},{l:'Capital amortizado (€)',n:true}],values=>{
    const [choice,date,amount,capital]=values;
    const existing=expenses.find(m=>String(m.id)===choice), f=existing?.f||date;
    const i=existing?Number(existing.i):Number(amount), principal=Number(capital);
    const parsed=new Date(f+'T12:00:00Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(f)||Number.isNaN(+parsed)||parsed.toISOString().slice(0,10)!==f||!Number.isFinite(i)||i<=0||capital.trim()===''||!Number.isFinite(principal)||principal<0||principal>i||principal>balance(loan,'9999-12')+(existing?.principal||0)+.001){
      say('Revisa la fecha, la cuota y el capital amortizado');return false
    }
    loan.loanId ||= crypto.randomUUID();
    let m=existing;
    if(!m){
      const c='Préstamos',s=cln(loan.n)||'Cuota';
      S.ppto.gasto[c] ||= {}; ensure('gasto',c,s);
      m={id:crypto.randomUUID(),f,t:'gasto',c,s,i,o:'Cuota de préstamo'};S.mov.push(m)
    }
    Object.assign(m,{loanId:loan.loanId,principal});save();render();say('Cuota vinculada')
  },'Guardar cuota');
  $('mf1').type='date';
  $('mf0').onchange=()=>{const m=expenses.find(x=>String(x.id)===$('mf0').value);$('mf1').disabled=$('mf2').disabled=!!m;$('mf1').value=m?.f||month+'-01';$('mf2').value=m?.i||loan.q||'';$('mf3').value=m?.principal??''};
}
document.addEventListener('click',e=>{if(e.target.dataset.pay!==undefined)recordPayment(+e.target.dataset.pay)});
