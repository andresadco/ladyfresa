import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import * as XLSX from "xlsx";

const SUPABASE_URL = "https://tnspshptvqvhhwwckzcc.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRuc3BzaHB0dnF2aGh3d2NremNjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIyOTE4MzYsImV4cCI6MjA4Nzg2NzgzNn0.VYO6LMiRfv9pTCO-jRrz4ph2S_uKgX-kqYRCyVKCwdU";
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const ROSA="#A6182E",ROSA_DARK="#672626",ROSA_BG="#FDF6F7",BLANCO="#FFFFFF";
// Marca Lady Fresa: vino, líneas rosadas, Lilita One para títulos y DM Sans para texto
const LINEA="#F3D9DF",LINEA2="#EAC6CE",LILITA="'Lilita One','DM Sans',system-ui,sans-serif";
const GRIS_DARK="#1A0508",GRIS_MED="#6E4A51",GRIS_LIGHT="#FBF1F3",GRIS_TEXT="#8F6A71";
const VERDE="#672626",VERDE_BG="#FDEEF1",AMBAR="#A6182E",AMBAR_BG="#FDEEF1";
const AZUL="#672626",AZUL_BG="#FDEEF1";

// Categorías por defecto (fallback). El estado real se lee de Supabase tabla `categorias`.
// Si Supabase falla o tarda, la app usa estas mientras tanto.
const CATS_DEFAULT=[
  {id:"fruta",label:"Fruta Fresca",emoji:"🍓",color:"#E8175D"},
  {id:"lacteos",label:"Lácteos y Cremas",emoji:"🥛",color:"#1565C0"},
  {id:"chocolate",label:"Chocolate",emoji:"🍫",color:"#4E342E"},
  {id:"toppings",label:"Toppings / Compl.",emoji:"🍯",color:"#E65100"},
  {id:"torani",label:"Jarabes Torani",emoji:"🧃",color:"#00796B"},
  {id:"azucar",label:"Azúcar / Endulz.",emoji:"🍬",color:"#F57F17"},
  {id:"bebidas",label:"Bebidas y Varios",emoji:"☕",color:"#5D4037"},
  {id:"desechables",label:"Desechables",emoji:"🥤",color:"#6A1B9A"},
  {id:"publicidad",label:"Publicidad",emoji:"📢",color:"#C62828"},
  {id:"limpieza",label:"Limpieza",emoji:"🧹",color:"#2E7D32"},
  {id:"otros",label:"Otros",emoji:"📦",color:"#546E7A"},
];
// Convertir filas de tabla `categorias` (Supabase) al shape interno {id,label,emoji,color}
const catRowToObj=(r)=>({id:r.cat_key,label:r.nombre,emoji:"",color:"#672626",sucursal_id:r.sucursal_id,_dbId:r.id,activa:r.activa!==false,orden:r.orden||0});
const EQUIPO=["Hugo","Sofía","Nueva","José Luis","Jefeson","Andres","Apolo"]; // personas a las que se les puede asignar un faltante
const EQUIPO_APP=["Andres","José Luis","Apolo"]; // quienes capturan en el app
const PUEDE_VER_NUMEROS=["José Luis","Andres"]; // Solo ellos ven resúmenes y cifras
const PUEDE_ADMIN_SUC=["Andres","José Luis"]; // Pueden crear/editar/desactivar sucursales
const PUEDE_ADMIN_CAT=["Andres","José Luis"]; // Pueden crear/editar/desactivar categorías
// Los PINs viven en la base (cifrados) y se validan en el servidor: función lfg-login.
const LOGIN_URL=SUPABASE_URL+"/functions/v1/lfg-login";
// Apolo: puede registrar gastos y recolecciones, pero las recolecciones requieren aprobación de José Luis
const APOLO_REQUIERE_APROBACION=true;
const FORMA_OPTS=["Efectivo","Mercado Pago","Transfer BBVA","Transfer Santander","Tarjeta Santander","Tarjeta Amex","Otro"];

// ── TARJETAS CON CRÉDITO AUTOMÁTICO ──────────────────────────────────────────
// En México el crédito de una tarjeta NO son "X días desde la compra":
// se cuenta desde la FECHA DE CORTE. Compras todo el mes, cortan, y a partir
// de ahí tienes N días naturales para pagar.
//   • Tarjetas de Negocios Amex (Business / Business Gold / Business Platinum):
//     corte + 20 días naturales (hasta 50 días de financiamiento).
//   • Tarjetas Corporativas Amex (Corporate / Gold / Platinum Corporate):
//     corte + 9 días naturales (hasta 39 días de financiamiento).
//   • Tarjeta de crédito bancaria estándar en México: corte + 20 días.
// dia_corte = día del mes en que corta (1-31). Se ajusta solo en meses cortos.
const TARJETAS_DEFAULT=[
  {key:"amex",      forma:"Tarjeta Amex",      label:"Amex Empresa", emoji:"💳", color:"#006FCF", dia_corte:15, dias_pago:20, perfil:"negocios"},
];
// Formas de pago que NO dan crédito aunque digan "tarjeta" (la Santander es de débito: sale al momento)
const SIN_CREDITO=["Tarjeta Santander"];
const PERFILES_TARJETA=[
  {id:"negocios",   label:"Amex Negocios",     dias:20, desc:"Business / Gold / Platinum Business — corte + 20 días"},
  {id:"corporativa",label:"Amex Corporativa",  dias:9,  desc:"Corporate Card (persona moral) — corte + 9 días"},
  {id:"credito",    label:"Crédito bancaria",  dias:20, desc:"Tarjeta de crédito estándar MX — corte + 20 días"},
];
// Paletas para sucursales nuevas (cuando se agreguen desde el panel)
const SUC_COLORS=["#E8175D","#1565C0","#2E7D32","#F57F17","#6A1B9A","#00838F","#5D4037","#C62828"];
const SUC_EMOJIS=["🍓","🍦","🧁","🍰","🥐","🍪","🍨","🍫"];

const todayISO=()=>new Date().toLocaleDateString("en-CA",{timeZone:"America/Mexico_City"});
const fmtMXN=(n)=>{if(n==null||n==="")return"—";const v=Number(n);if(isNaN(v))return"—";return(v<0?"−$":"$")+Math.abs(v).toLocaleString("es-MX",{maximumFractionDigits:2});};
const monthKey=(d)=>d?.slice(0,7)??"";
const monthLabel=(k)=>{
  if(!k)return"";
  const[y,m]=k.split("-");
  const ns=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  return`${ns[+m-1]} ${y}`;
};
const addDays=(iso,n)=>{const d=new Date(iso);d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);};
const diasEntre=(a,b)=>Math.round((new Date(b)-new Date(a))/86400000);
const yesterdayISO=()=>addDays(todayISO(),-1);
// "lun 30 nov" (y el año solo si no es el actual)
const fmtDia=(iso)=>{if(!iso)return"";const d=new Date(String(iso).slice(0,10)+"T12:00:00");if(isNaN(d))return String(iso);
  const t=d.toLocaleDateString("es-MX",{weekday:"short",day:"numeric",month:"short"}).replace(/\./g,"").replace(",","");
  return d.getFullYear()===new Date().getFullYear()?t:t+" "+d.getFullYear();};
// Efectivo que DEBE haber en la caja: lo que entró menos lo que salió
const efectivoEsperado=(v)=>num(v?.efectivo)-num(v?.salidas);
const fmtFechaCorta=(iso)=>{
  if(!iso)return"—";
  const[y,m,d]=iso.split("-").map(Number);
  const ms=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  return`${d} ${ms[m-1]}`;
};
// ── PAGO SEMANAL A PROVEEDOR (ej: la fresa se paga todos los lunes) ──────────
const DIAS_SEMANA=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
// Siguiente día de la semana DESPUÉS de la fecha dada.
// Si compras en lunes, el pago cae el lunes siguiente (7 días), no ese mismo día.
const proximoDiaSemana=(iso,dow)=>{
  if(!iso||dow==null)return null;
  const d=new Date(iso+"T12:00:00");
  const delta=((dow-d.getDay()+7)%7)||7;
  return addDays(iso,delta);
};
// Próxima fecha de corte a partir de una fecha de compra (respeta meses cortos)
const proximoCorte=(iso,diaCorte)=>{
  if(!iso||!diaCorte)return null;
  const[y,m,d]=iso.split("-").map(Number);
  const ultimoDia=(yy,mm)=>new Date(yy,mm,0).getDate();
  const corteEn=(yy,mm)=>Math.min(diaCorte,ultimoDia(yy,mm));
  let yy=y,mm=m;
  if(d>corteEn(y,m)){mm++;if(mm>12){mm=1;yy++;}}
  return`${yy}-${String(mm).padStart(2,"0")}-${String(corteEn(yy,mm)).padStart(2,"0")}`;
};
// Fecha límite de pago = corte + días de pago de esa tarjeta
const vencimientoTarjeta=(isoCompra,t)=>{
  const c=proximoCorte(isoCompra,t?.dia_corte);
  return c?addDays(c,parseInt(t.dias_pago)||0):null;
};
// Días reales de crédito que te dio la compra (varían según dónde caiga en el ciclo)
const creditoRealDias=(isoCompra,t)=>{
  const v=vencimientoTarjeta(isoCompra,t);
  return v?diasEntre(isoCompra,v):0;
};
const lsLoad=(k)=>{try{return JSON.parse(localStorage.getItem(k)||"[]");}catch{return[];}};
const num=(v)=>{const n=parseFloat(v);return isNaN(n)?0:n;};
// Normaliza texto: sin acentos, minúsculas, sin espacios extras
const norm=(s)=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const lsSave=(k,d)=>{try{localStorage.setItem(k,JSON.stringify(d));}catch{}};

const exportExcel=(gastos,ventas,recolecciones,mk,sucursales=[],sucursalId=null,cats=CATS_DEFAULT,mermas=[])=>{
  const cl=(id)=>cats.find(c=>c.id===id)?.label??id;
  const sucName=(id)=>sucursales.find(s=>s.id===id)?.nombre||"—";
  // Si viene sucursalId, filtra todo a esa sucursal
  const fSuc=(arr)=>sucursalId?arr.filter(x=>x.sucursal_id===sucursalId):arr;
  const lista=fSuc(gastos).filter(g=>!mk||monthKey(g.fecha)===mk).sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const wsD=XLSX.utils.json_to_sheet(lista.map(g=>({
    "Fecha":g.fecha,"Sucursal":sucName(g.sucursal_id),"Concepto":g.concepto,"Categoría":cl(g.cat),
    "Monto ($)":g.monto,"Forma de Pago":g.forma,"Tipo de Pago":g.tipo_pago||"",
    "Días Crédito":g.dias_credito||"","Vence":g.fecha_vencimiento||"","Pagado":g.pagado?"Sí":"No",
    "Fecha Pago":g.fecha_pago||"","Cajas":g.cajas||"","Kg":g.kg||"","$ por Caja":g.precio_caja||"",
    "Quién":g.quien||"","Nota":g.nota||"",
  })));
  wsD["!cols"]=[{wch:12},{wch:14},{wch:28},{wch:20},{wch:11},{wch:18},{wch:14},{wch:12},{wch:12},{wch:8},{wch:12},{wch:8},{wch:8},{wch:11},{wch:14},{wch:22}];
  const totC={},totG=lista.reduce((s,g)=>s+num(g.monto),0);
  lista.forEach(g=>{totC[g.cat]=(totC[g.cat]||0)+g.monto;});
  const rRows=cats.filter(c=>totC[c.id]).sort((a,b)=>totC[b.id]-totC[a.id])
    .map(c=>({Categoría:c.label,"Monto ($)":totC[c.id],"% del Total":totG?+((totC[c.id]/totG)*100).toFixed(1):0}));
  rRows.push({Categoría:"TOTAL","Monto ($)":totG,"% del Total":100});
  const wsR=XLSX.utils.json_to_sheet(rRows);
  // Por sucursal (sólo si NO se está filtrando por una específica)
  let wsS=null;
  if(!sucursalId && sucursales.length>0){
    const porSuc={};
    lista.forEach(g=>{const k=sucName(g.sucursal_id);porSuc[k]=(porSuc[k]||0)+num(g.monto);});
    const sRows=Object.entries(porSuc).sort((a,b)=>b[1]-a[1])
      .map(([n,v])=>({Sucursal:n,"Gastos ($)":v,"% del Total":totG?+((v/totG)*100).toFixed(1):0}));
    sRows.push({Sucursal:"TOTAL","Gastos ($)":totG,"% del Total":100});
    wsS=XLSX.utils.json_to_sheet(sRows);
  }
  const vLista=fSuc(ventas).filter(v=>!mk||monthKey(v.fecha)===mk).sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const wsV=XLSX.utils.json_to_sheet(vLista.map(v=>({"Fecha":v.fecha,"Sucursal":sucName(v.sucursal_id),"Entró ($)":num(v.efectivo),"Salió ($)":num(v.salidas),"Esperado ($)":num(v.efectivo)-num(v.salidas),"¿En qué salió?":v.salidas_nota||"","Registró":v.quien||"","Nota":v.nota||""})));
  const rLista=fSuc(recolecciones);
  const wsC=XLSX.utils.json_to_sheet(rLista.map(r=>({"Fecha":r.fecha_recoleccion,"Sucursal":sucName(r.sucursal_id),"Monto ($)":r.monto_total,"Monto Físico ($)":r.monto_fisico??"","Faltante ($)":r.faltante??"","Quién":r.quien||"","Nota":r.nota||""})));
  // Hoja Fresa: unidad económica (kilos y $/kg) de las compras registradas con cajas
  const fresa=lista.filter(g=>num(g.kg)>0);
  let wsF=null;
  if(fresa.length>0){
    const fRows=fresa.map(g=>({
      "Fecha":g.fecha,"Sucursal":sucName(g.sucursal_id),"Proveedor":g.concepto,
      "Tipo Caja (kg)":g.tipo_caja||"","Cajas":num(g.cajas),"Kilos":num(g.kg),
      "$ por Caja":num(g.precio_caja),"$ por Kilo":num(g.kg)?+(num(g.monto)/num(g.kg)).toFixed(2):0,
      "Total ($)":num(g.monto),
    }));
    const tKg=fresa.reduce((s,g)=>s+num(g.kg),0),tMonto=fresa.reduce((s,g)=>s+num(g.monto),0);
    fRows.push({"Fecha":"TOTAL","Cajas":fresa.reduce((s,g)=>s+num(g.cajas),0),"Kilos":tKg,
      "$ por Kilo":tKg?+(tMonto/tKg).toFixed(2):0,"Total ($)":tMonto});
    wsF=XLSX.utils.json_to_sheet(fRows);
    wsF["!cols"]=[{wch:12},{wch:14},{wch:22},{wch:13},{wch:8},{wch:9},{wch:11},{wch:11},{wch:12}];
  }
  // Hoja Merma: lo que se tiró por día y sucursal (informativo, no se suma a gastos)
  const mLista=fSuc(mermas).filter(m=>!mk||monthKey(m.fecha)===mk).sort((a,b)=>a.fecha.localeCompare(b.fecha));
  let wsM=null;
  if(mLista.length>0){
    const mRows=mLista.map(m=>({"Fecha":m.fecha,"Sucursal":sucName(m.sucursal_id),"Insumo":m.insumo,
      "Cantidad":num(m.cantidad),"Unidad":m.unidad,"Kg":m.kg!=null?num(m.kg):"","Motivo":m.motivo||"",
      "$ por unidad":m.costo_unit!=null?num(m.costo_unit):"","Valor ($)":m.monto!=null?num(m.monto):"",
      "Registró":m.quien||"","Nota":m.nota||""}));
    const tKgFresa=mLista.filter(m=>m.insumo==="Fresa").reduce((a,m)=>a+num(m.kg),0);
    mRows.push({"Fecha":"TOTAL","Kg":tKgFresa?`${+tKgFresa.toFixed(2)} kg fresa`:"","Valor ($)":mLista.reduce((a,m)=>a+num(m.monto),0)});
    wsM=XLSX.utils.json_to_sheet(mRows);
    wsM["!cols"]=[{wch:12},{wch:14},{wch:16},{wch:9},{wch:7},{wch:14},{wch:20},{wch:12},{wch:11},{wch:12},{wch:22}];
  }
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,wsD,"Gastos");
  XLSX.utils.book_append_sheet(wb,wsR,"Por Categoría");
  if(wsF)XLSX.utils.book_append_sheet(wb,wsF,"Fresa");
  if(wsM)XLSX.utils.book_append_sheet(wb,wsM,"Merma");
  if(wsS)XLSX.utils.book_append_sheet(wb,wsS,"Por Sucursal");
  XLSX.utils.book_append_sheet(wb,wsV,"Ventas");
  XLSX.utils.book_append_sheet(wb,wsC,"Recolecciones");
  const sufijo=sucursalId?`_${sucName(sucursalId).replace(/\s+/g,"_")}`:"";
  XLSX.writeFile(wb,`LadyFresa_${mk?monthLabel(mk).replace(" ","_"):"Todos"}${sufijo}.xlsx`);
};

const FORM0={fecha:todayISO(),cat:"",monto:"",concepto:"",forma:"Efectivo",tipo_pago:"contado",dias_credito:"",quien:"",nota:"",foto:null,sucursal_id:null};
const VFORM0={fecha:yesterdayISO(),efectivo:"",salidas:"",salidas_nota:"",quien:"",nota:"",sucursal_id:null};
const RFORM0={fecha_recoleccion:todayISO(),quien:"",nota:"",selDias:[],monto_fisico:"",quien_faltante:"",sucursal_id:null};
// Compra de fresa: una o más "líneas" (tipo de caja + precio) y el reparto por sucursal
// Proveedores de fresa conocidos y la caja que manejan (si siempre es la misma)
const PROVEEDORES_FRESA=[
  {nombre:"Fresa Méx",caja:null},            // Ricardo — cajas de 4 o 6 kg según precio
  {nombre:"Susana Sanvicente",caja:"7"},     // Factura a Groventia — cajas de 7 kg, retiene ISR 1.25%
  {nombre:"Dayma",caja:"4"},                 // Proveedor nuevo (nov 2026) — canasta de 4 kg
];
const TIPOS_CAJA=["4","5","6","7"];
// Nombre del proveedor para el corte semanal ("Compra de fresa" sin proveedor = Fresa Méx, el de siempre)
const provCorte=(concepto)=>{
  const c=(concepto||"").trim();
  if(!c||/^compra de fresa/i.test(c)||/fresa m/i.test(c))return"Fresa Méx";
  const k=PROVEEDORES_FRESA.find(p=>p.nombre.toLowerCase().split(" ")[0]===c.toLowerCase().split(" ")[0]);
  return k?k.nombre:c;
};
const esCompraFresa=(g)=>g.cat==="fruta"&&(num(g.cajas)>0||/^🍓/.test(g.nota||""));
const nuevaLinea=(tipo="6")=>({tipo,precio:"",cajas:{},cortesia:false});
const FRESA0={fecha:todayISO(),proveedor:"Fresa Méx",lineas:[nuevaLinea("6")],forma:"Efectivo",tipo_pago:"semanal",dias_credito:"",quien:"",nota:"",foto:null};
// Merma del día: lo que se tira en tienda (no es gasto nuevo, ya está en la compra)
const INSUMOS_MERMA=["Fresa","Crema","Yogurt griego","Chocolate","Crumble","Toppings","Desechables","Otro"];
const MOTIVOS_MERMA=["Golpeada / aplastada","Pasada / madura","Caducó","Se cayó / accidente","Error al preparar","Otro"];
const unidadesMerma=(insumo)=>insumo==="Fresa"?["kg","caja"]:["kg","L","pz"];
const MFORM0={fecha:yesterdayISO(),sucursal_id:null,insumo:"Fresa",insumo_otro:"",unidad:"kg",cantidad:"",motivo:"",costo_unit:"",quien:"",nota:""};
// Config por defecto del pago semanal: 1 = lunes (0=domingo … 6=sábado)
const SEMANAL_DEFAULT={dia:1};

export default function App(){
  const[view,setView]=useState("inicio");
  const[gastosRaw,setGastos]=useState([]);
  const[ventasRaw,setVentas]=useState([]);
  const[recoleccionesRaw,setRecolecciones]=useState([]);
  const[mermasRaw,setMermas]=useState([]);
  const[ventasPos,setVentasPos]=useState([]); // venta total por día y tienda, traída del punto de venta (solo la ven los socios)
  const[mForm,setMForm]=useState(MFORM0);
  const[mSaved,setMSaved]=useState(false);
  const[sucursalesRaw,setSucursales]=useState([]);
  const[cats,setCats]=useState(CATS_DEFAULT);
  // sucursalActiva: null = todas. Persistida en localStorage.
  const[sucursalActiva,setSucursalActivaState]=useState(()=>{
    const v=localStorage.getItem("lf_sucursal_activa");
    return v?parseInt(v):null;
  });
  const setSucursalActiva=(id)=>{
    setSucursalActivaState(id);
    if(id==null)localStorage.removeItem("lf_sucursal_activa");
    else localStorage.setItem("lf_sucursal_activa",String(id));
  };
  // ── EMPRESA ───────────────────────────────────────────────────────────────
  // G1 = Groventia 1 (tiendas propias) · G2 = Groventia Group (tiendas con inversionistas).
  // Cada empresa ve SOLO sus sucursales, gastos, ventas, recolecciones y mermas:
  // los totales de "Todas" y los Excel nunca mezclan las dos.
  const[empresaActiva,setEmpresaActivaState]=useState(()=>localStorage.getItem("lf_empresa")||"G1");
  const setEmpresaActiva=(e)=>{
    setEmpresaActivaState(e);localStorage.setItem("lf_empresa",e);
    setSucursalActiva(null);
  };
  const hayG2=sucursalesRaw.some(s=>empresaDe(s)==="G2");
  const sucursales=sucursalesRaw.filter(s=>empresaDe(s)===empresaActiva);
  const idsEmpresa=new Set(sucursales.map(s=>s.id));
  const deEmpresa=(x)=>idsEmpresa.has(x.sucursal_id);
  const gastos=gastosRaw.filter(deEmpresa);
  const ventas=ventasRaw.filter(deEmpresa);
  const recolecciones=recoleccionesRaw.filter(deEmpresa);
  const mermas=mermasRaw.filter(deEmpresa);
  const ventasPosE=ventasPos.filter(deEmpresa);
  // Venta del mes: la completa del punto de venta si ya llegó; si no, solo el efectivo capturado
  const ventaMesDe=(mk,sucId=null,respetaFiltro=true)=>{
    const suc=sucId!=null?sucId:(respetaFiltro?sucursalActiva:null);
    const f=ventasPosE.filter(v=>monthKey(v.fecha)===mk&&(suc==null||v.sucursal_id===suc));
    if(f.length>0)return{total:f.reduce((a,v)=>a+num(v.total),0),pos:true,dias:new Set(f.map(v=>v.fecha)).size};
    const c=ventas.filter(v=>monthKey(v.fecha)===mk&&(sucId==null||v.sucursal_id===sucId));
    return{total:c.reduce((a,v)=>a+num(v.efectivo),0),pos:false,dias:new Set(c.map(v=>v.fecha)).size};
  };
  // Si la sucursal guardada en el teléfono es de la otra empresa, regresar a "Todas"
  useEffect(()=>{
    if(sucursalActiva!=null&&sucursalesRaw.length>0&&!sucursalesRaw.some(s=>s.id===sucursalActiva&&empresaDe(s)===empresaActiva))
      setSucursalActiva(null);
  },[sucursalesRaw,empresaActiva,sucursalActiva]);
  const[loading,setLoading]=useState(true);
  const[usuarioActual,setUsuarioActual]=useState(null);
  const[sesionOk,setSesionOk]=useState(null); // null = revisando · false = sin sesión · true = con sesión
  const[equipoLogin,setEquipoLogin]=useState(EQUIPO_APP);
  const[pinMsg,setPinMsg]=useState("");
  const[pinBusy,setPinBusy]=useState(false);
  // Sesión: sin PIN válido no se ve nada (la base ya no deja leer sin sesión)
  useEffect(()=>{
    sb.rpc("lfg_equipo").then(({data})=>{if(Array.isArray(data)&&data.length)setEquipoLogin(data.map(r=>r.nombre));});
    sb.auth.getSession().then(({data})=>{
      const u=data?.session?.user;
      if(u&&u.app_metadata?.lfg_id){setUsuarioActual(u.user_metadata?.name||localStorage.getItem("lf_usuario"));setSesionOk(true);}
      else{localStorage.removeItem("lf_usuario");setSesionOk(false);}
    });
    const{data:sub}=sb.auth.onAuthStateChange((ev)=>{
      if(ev==="SIGNED_OUT"){localStorage.removeItem("lf_usuario");setUsuarioActual(null);setSesionOk(false);}
    });
    return()=>sub?.subscription?.unsubscribe();
  },[]);
  const entrarConPin=async(nombre,pin)=>{
    setPinBusy(true);setPinMsg("");
    try{
      const r=await fetch(LOGIN_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nombre,pin})});
      const j=await r.json().catch(()=>({ok:false}));
      if(j.ok&&j.session){
        await sb.auth.setSession(j.session);
        localStorage.setItem("lf_usuario",j.user.nombre);
        setUsuarioActual(j.user.nombre);setSesionOk(true);
        setPinUsuario(null);setPinInput("");
      }else{
        setPinError(true);
        setPinMsg(j.error==="bloqueado"?"Demasiados intentos. Espera 15 minutos.":"PIN incorrecto, intenta de nuevo");
        setTimeout(()=>setPinInput(""),600);
      }
    }catch(e){setPinError(true);setPinMsg("Sin conexión. Intenta de nuevo.");setTimeout(()=>setPinInput(""),600);}
    setPinBusy(false);
  };
  const salir=async()=>{localStorage.removeItem("lf_usuario");await sb.auth.signOut().catch(()=>{});setUsuarioActual(null);setSesionOk(false);};
  const[selMonth,setSelMonth]=useState(null);
  const[selRec,setSelRec]=useState(null);
  const[selVentaDia,setSelVentaDia]=useState(null);
  const[filtroQ,setFiltroQ]=useState("todos");
  const[resMK,setResMK]=useState(null); // null = mes actual
  const[resCat,setResCat]=useState("todos");
  const[resBuscar,setResBuscar]=useState("");
  const[resDesde,setResDesde]=useState("");
  const[resHasta,setResHasta]=useState("");
  const[resFiltrosOpen,setResFiltrosOpen]=useState(false);
  const[resTab,setResTab]=useState("resumen"); // resumen | gastos | recolecciones
  const[showMonthPicker,setShowMonthPicker]=useState(false);
  const[error,setError]=useState(null);
  const[pinUsuario,setPinUsuario]=useState(null); // usuario pendiente de PIN
  const[pinInput,setPinInput]=useState("");
  const[pinError,setPinError]=useState(false);
  const[form,setForm]=useState(FORM0);
  const[editandoId,setEditandoId]=useState(null);
  const[vForm,setVForm]=useState(VFORM0);
  const[rForm,setRForm]=useState(RFORM0);
  const[editRecForm,setEditRecForm]=useState(null);
  const[comentario,setComentario]=useState("");
  const[saved,setSaved]=useState(false);
  const[vSaved,setVSaved]=useState(false);
  const[rSaved,setRSaved]=useState(false);
  const[catErr,setCatErr]=useState(false);
  const[abre,setAbre]=useState(null); // sección abierta en Nuevo gasto: cat | pago | fecha | quien | nota
  const[llenado,setLlenado]=useState(false); // el proveedor llenó categoría y pago
  const[uploadingFoto,setUploadingFoto]=useState(false);
  const[pagoForm,setPagoForm]=useState(null); // {id, forma, fecha, nota}
  const[corteForm,setCorteForm]=useState(null); // {prov, ids, forma, fecha} — liquidar el corte semanal de un proveedor de fresa
  const[tarjetas,setTarjetas]=useState(()=>{
    try{const v=JSON.parse(localStorage.getItem("lf_tarjetas")||"null");return Array.isArray(v)&&v.length?v:TARJETAS_DEFAULT;}
    catch{return TARJETAS_DEFAULT;}
  });
  const[fForm,setFForm]=useState(FRESA0);
  const[fSaved,setFSaved]=useState(false);
  const[semanal,setSemanal]=useState(()=>{
    try{const v=JSON.parse(localStorage.getItem("lf_semanal")||"null");return v?.dia!=null?v:SEMANAL_DEFAULT;}
    catch{return SEMANAL_DEFAULT;}
  });
  const fileRef=useRef();
  const guardandoRef=useRef(false); // evita guardar dos veces con doble toque
  const unaVez=(fn)=>async(...a)=>{if(guardandoRef.current)return;guardandoRef.current=true;try{return await fn(...a);}finally{setTimeout(()=>{guardandoRef.current=false;},1500);}};
  const camaraRef=useRef();

  // ── TARJETAS (config de corte / días de pago) ─────────────────────────────
  const tarjetaDe=(forma)=>SIN_CREDITO.includes(forma)?null:(tarjetas.find(t=>t.forma===forma)||null);
  const fetchT=async()=>{
    const{data,error}=await sb.from("app_config").select("clave,valor").in("clave",["tarjetas","pago_semanal"]);
    if(error||!data)return;
    const t=data.find(r=>r.clave==="tarjetas")?.valor;
    if(Array.isArray(t)&&t.length){setTarjetas(t);lsSave("lf_tarjetas",t);}
    const s=data.find(r=>r.clave==="pago_semanal")?.valor;
    if(s&&s.dia!=null){setSemanal(s);lsSave("lf_semanal",s);}
  };
  const saveTarjetas=async(nuevas,nuevoSemanal)=>{
    setTarjetas(nuevas);lsSave("lf_tarjetas",nuevas);
    // Si la tabla app_config no existe todavía, queda guardado en el dispositivo
    await sb.from("app_config").upsert({clave:"tarjetas",valor:nuevas},{onConflict:"clave"});
    if(nuevoSemanal){
      setSemanal(nuevoSemanal);lsSave("lf_semanal",nuevoSemanal);
      await sb.from("app_config").upsert({clave:"pago_semanal",valor:nuevoSemanal},{onConflict:"clave"});
    }
  };

  // ── SUPABASE ─────────────────────────────────────────────────────────────
  const fetchG=async()=>{const{data}=await sb.from("gastos").select("*").is("borrado_at",null).order("fecha",{ascending:false});if(data)setGastos(data);};
  const fetchV=async()=>{const{data}=await sb.from("ventas").select("*").order("fecha",{ascending:false});if(data)setVentas(data);};
  const fetchR=async()=>{const{data}=await sb.from("recolecciones").select("*").order("created_at",{ascending:false});if(data)setRecolecciones(data);};
  const fetchVP=async()=>{
    const cols="fecha,sucursal_id,total,ordenes,efectivo,tarjeta,otros,fuente";
    const a=await sb.from("ventas_pos_dia").select(cols).order("fecha",{ascending:false}).range(0,999);
    if(a.error||!a.data)return;
    let filas=a.data;
    if(filas.length===1000){const b=await sb.from("ventas_pos_dia").select(cols).order("fecha",{ascending:false}).range(1000,1999);if(b.data)filas=filas.concat(b.data);}
    setVentasPos(filas);
  };
  const fetchM=async()=>{const{data}=await sb.from("mermas").select("*").order("fecha",{ascending:false});if(data)setMermas(data);};
  const fetchS=async()=>{const{data}=await sb.from("sucursales").select("*").order("orden",{ascending:true});if(data)setSucursales(data.map(x=>({...x,color:ROSA,emoji:""})));};
  const fetchC=async()=>{
    const{data}=await sb.from("categorias").select("*").order("orden",{ascending:true});
    if(data&&data.length>0)setCats(data.map(catRowToObj));
  };

  // Auto-seleccionar quien=usuarioActual cuando alguien abre el form de recolección
  useEffect(()=>{
    if(view==="recoleccion"&&usuarioActual){
      setRForm(f=>f.quien===usuarioActual?f:{...f,quien:usuarioActual});
    }
  },[view,usuarioActual]);

  // Quien captura venta, compra de fresa o merma es quien entró al app (se puede cambiar)
  useEffect(()=>{
    if(!usuarioActual)return;
    if(view==="ventas")setVForm(f=>f.quien?f:{...f,quien:usuarioActual});
    if(view==="fresa")setFForm(f=>f.quien?f:{...f,quien:usuarioActual});
    if(view==="merma")setMForm(f=>f.quien?f:{...f,quien:usuarioActual});
  },[view,usuarioActual]);

  // Aplicar sucursalActiva como default en los formularios cuando se abren
  useEffect(()=>{
    if(view==="nuevo"&&sucursalActiva!=null){
      setForm(f=>f.sucursal_id?f:{...f,sucursal_id:sucursalActiva});
    }
    if(view==="ventas"&&sucursalActiva!=null){
      setVForm(f=>f.sucursal_id?f:{...f,sucursal_id:sucursalActiva});
    }
    if(view==="merma"&&sucursalActiva!=null){
      setMForm(f=>f.sucursal_id?f:{...f,sucursal_id:sucursalActiva});
    }
    if(view==="merma"&&usuarioActual){
      setMForm(f=>f.quien?f:{...f,quien:usuarioActual});
    }
    if(view==="recoleccion"&&sucursalActiva!=null){
      setRForm(f=>f.sucursal_id?f:{...f,sucursal_id:sucursalActiva});
    }
  },[view,sucursalActiva]);

  // Si la forma de pago es una tarjeta configurada, el crédito se calcula solo
  // (desde la fecha de corte, no desde la fecha de compra)
  useEffect(()=>{
    const t=tarjetaDe(form.forma);
    if(!t||!form.fecha)return;
    const dias=String(creditoRealDias(form.fecha,t));
    setForm(f=>(f.tipo_pago==="credito"&&f.dias_credito===dias)?f:{...f,tipo_pago:"credito",dias_credito:dias});
  },[form.forma,form.fecha,tarjetas]);

  useEffect(()=>{
    const t=tarjetaDe(fForm.forma);
    if(!t||!fForm.fecha)return;
    const dias=String(creditoRealDias(fForm.fecha,t));
    setFForm(f=>(f.tipo_pago==="credito"&&f.dias_credito===dias)?f:{...f,tipo_pago:"credito",dias_credito:dias});
  },[fForm.forma,fForm.fecha,tarjetas]);

  useEffect(()=>{
    if(sesionOk===null)return;
    if(!sesionOk){setLoading(false);return;}
    (async()=>{setLoading(true);await Promise.all([fetchG(),fetchV(),fetchR(),fetchS(),fetchC(),fetchT(),fetchM(),fetchVP()]);setLoading(false);})();
    const uid=Math.random().toString(36).slice(2);
    const chG=sb.channel("g-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"gastos"},fetchG).subscribe();
    const chV=sb.channel("v-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"ventas"},fetchV).subscribe();
    const chR=sb.channel("r-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"recolecciones"},fetchR).subscribe();
    const chS=sb.channel("s-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"sucursales"},fetchS).subscribe();
    const chM=sb.channel("m-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"mermas"},fetchM).subscribe();
    const chC=sb.channel("c-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"categorias"},fetchC).subscribe();
    return()=>{sb.removeChannel(chG);sb.removeChannel(chV);sb.removeChannel(chR);sb.removeChannel(chS);sb.removeChannel(chC);sb.removeChannel(chM);};
  },[sesionOk]);

  // Subir el ticket a un gasto ya guardado (solo agrega la foto, no cambia nada más)
  const subirTicket=async(g,file)=>{
    if(!file||!g||g.foto)return;
    const ext=file.name.split(".").pop().toLowerCase();
    const path=`tickets/${Date.now()}.${ext}`;
    const{error:ue}=await sb.storage.from("tickets").upload(path,file,{contentType:file.type});
    if(ue){avisoFlotante("No se pudo subir la foto");return;}
    const{data}=sb.storage.from("tickets").getPublicUrl(path);
    const{error:e2}=await sb.from("gastos").update({foto:data.publicUrl}).eq("id",g.id).is("foto",null);
    if(e2){avisoFlotante("No se pudo guardar el ticket");return;}
    await fetchG();avisoFlotante("Ticket guardado");
  };

  // ── FOTO UPLOAD ───────────────────────────────────────────────────────────
  const handleFoto=async(e)=>{
    const file=e.target.files[0];if(!file)return;
    setUploadingFoto(true);
    const ext=file.name.split(".").pop().toLowerCase();
    const path=`tickets/${Date.now()}.${ext}`;
    const{error:ue}=await sb.storage.from("tickets").upload(path,file,{contentType:file.type});
    if(ue){setError("Error foto: "+ue.message);setUploadingFoto(false);return;}
    const{data}=sb.storage.from("tickets").getPublicUrl(path);
    // Para PDFs guardamos la URL igual, la vista distingue por extensión
    setForm(f=>({...f,foto:data.publicUrl,fotoEsPdf:file.type==="application/pdf"}));
    setUploadingFoto(false);
    // Limpiar el input para permitir subir el mismo archivo otra vez
    e.target.value="";
  };

  // ── GASTOS ────────────────────────────────────────────────────────────────
  const promedios={};
  cats.forEach(c=>{const ms=gastos.filter(g=>g.cat===c.id).map(g=>g.monto);if(ms.length>1)promedios[c.id]=ms.reduce((s,m)=>s+m,0)/ms.length;});
  const esInusual=(cat,monto)=>promedios[cat]&&monto>promedios[cat]*2.5;

  const saveGasto=unaVez(async()=>{
    if(!form.cat){setCatErr(true);setTimeout(()=>setCatErr(false),2000);return;}
    if(!form.monto||!form.concepto)return;
    if(!form.sucursal_id){setError("Selecciona una sucursal");setTimeout(()=>setError(null),3000);return;}
    // "Todas": el gasto se reparte en partes iguales entre las tiendas de Groventia (un gasto por tienda)
    const tiendasReparto=form.sucursal_id==="todas"?sucursalesRaw.filter(x=>x.activa!==false&&empresaDe(x)==="G1"):null;
    if(tiendasReparto&&tiendasReparto.length===0){setError("No hay tiendas para repartir");setTimeout(()=>setError(null),3000);return;}
    // Si Apolo, forzar quien=Apolo
    const quienFinal=usuarioActual==="Apolo"?"Apolo":(form.quien||usuarioActual||"");
    const dias=parseInt(form.dias_credito)||0;
    const tj=tarjetaDe(form.forma);
    // Con tarjeta el vencimiento sale de la fecha de corte; si no, son días desde la compra
    const vence=form.tipo_pago!=="credito"?null
      :tj?vencimientoTarjeta(form.fecha,tj)
      :dias?addDays(form.fecha,dias):null;
    const payload={
      fecha:form.fecha,concepto:form.concepto,cat:form.cat,
      monto:parseFloat(form.monto),forma:form.forma,tipo_pago:form.tipo_pago,
      dias_credito:dias||null,
      fecha_vencimiento:vence,
      pagado:form.tipo_pago==="contado",
      quien:quienFinal,nota:form.nota,foto:form.foto,
      sucursal_id:form.sucursal_id,
    };
    let e;
    if(editandoId){({error:e}=await sb.from("gastos").update(payload).eq("id",editandoId));}
    else if(tiendasReparto){
      const n=tiendasReparto.length,total=Math.round(parseFloat(form.monto)*100);
      const base=Math.floor(total/n);
      const filas=tiendasReparto.map((x,i)=>({...payload,sucursal_id:x.id,monto:(base+(i===0?total-base*n:0))/100,
        nota:(form.nota?form.nota+" · ":"")+`Repartido entre ${n} tiendas (total ${fmtMXN(total/100)})`}));
      ({error:e}=await sb.from("gastos").insert(filas));
    }
    else{({error:e}=await sb.from("gastos").insert([payload]));}
    if(e){setError("Error: "+e.message);return;}
    await fetchG();
    setSaved(true);
    setTimeout(()=>{setSaved(false);setEditandoId(null);setForm(FORM0);setAbre(null);setLlenado(false);setView("inicio");},1200);
  });

  // ── COMPRA DE FRESA ───────────────────────────────────────────────────────
  const KG_CAJA={"6":6,"4":4,"5":5,"7":7};
  const cajasLinea=(l)=>Object.values(l.cajas||{}).reduce((s,n)=>s+(parseInt(n)||0),0);
  const totalLinea=(l)=>l.cortesia?0:cajasLinea(l)*num(l.precio);
  const kgLinea=(l)=>cajasLinea(l)*(KG_CAJA[l.tipo]||0);
  const cajasSucLinea=(l,sid)=>parseInt(l.cajas?.[sid])||0;
  const totalFresa=fForm.lineas.reduce((s,l)=>s+totalLinea(l),0);
  const kgFresa=fForm.lineas.reduce((s,l)=>s+kgLinea(l),0);
  const cajasFresa=fForm.lineas.reduce((s,l)=>s+cajasLinea(l),0);
  const totalFresaSuc=(sid)=>fForm.lineas.reduce((s,l)=>s+(l.cortesia?0:cajasSucLinea(l,sid)*num(l.precio)),0);
  const kgFresaSuc=(sid)=>fForm.lineas.reduce((s,l)=>s+cajasSucLinea(l,sid)*(KG_CAJA[l.tipo]||0),0);
  const cajasFresaSuc=(sid)=>fForm.lineas.reduce((s,l)=>s+cajasSucLinea(l,sid),0);
  const setLinea=(i,patch)=>setFForm(f=>({...f,lineas:f.lineas.map((l,ix)=>ix===i?{...l,...patch}:l)}));
  const setCajas=(i,sid,n)=>setFForm(f=>({...f,lineas:f.lineas.map((l,ix)=>
    ix===i?{...l,cajas:{...l.cajas,[sid]:Math.max(0,n)}}:l)}));
  // Último precio pagado por tipo de caja (para sugerirlo de un toque)
  const ultimoPrecioCaja=(tipo)=>{
    const prov=provCorte(fForm.proveedor);
    const g=gastos.find(x=>x.tipo_caja===tipo&&num(x.precio_caja)>0&&provCorte(x.concepto)===prov)
      ||gastos.find(x=>x.tipo_caja===tipo&&num(x.precio_caja)>0);
    if(g)return num(g.precio_caja);
    const ls=num(localStorage.getItem("lf_precio_caja_"+tipo));
    return ls>0?ls:null;
  };
  // Proveedores para elegir de un toque: los conocidos + los que ya se han usado en compras con cajas
  const proveedoresFresa=[...new Set([...PROVEEDORES_FRESA.map(p=>p.nombre),
    ...gastos.filter(esCompraFresa).map(g=>provCorte(g.concepto))])].slice(0,5);
  const elegirProveedor=(nombre)=>setFForm(f=>{
    const caja=PROVEEDORES_FRESA.find(p=>p.nombre===nombre)?.caja;
    return{...f,proveedor:nombre,lineas:caja?f.lineas.map(l=>({...l,tipo:caja})):f.lineas};
  });

  const saveFresa=unaVez(async()=>{
    if(cajasFresa===0){setError("Agrega al menos una caja");setTimeout(()=>setError(null),3000);return;}
    const sinPrecio=fForm.lineas.some(l=>cajasLinea(l)>0&&!l.cortesia&&num(l.precio)<=0);
    if(sinPrecio){setError("Falta el precio por caja");setTimeout(()=>setError(null),3000);return;}
    const quienFinal=usuarioActual==="Apolo"?"Apolo":(fForm.quien||usuarioActual||"");
    const tj=tarjetaDe(fForm.forma);
    // Pago semanal al proveedor: vence el próximo día acordado (por defecto, lunes)
    const esSemanal=fForm.tipo_pago==="semanal";
    const fechaSemanal=esSemanal?proximoDiaSemana(fForm.fecha,semanal.dia):null;
    const tipoDB=esSemanal?"credito":fForm.tipo_pago;
    const dias=esSemanal?diasEntre(fForm.fecha,fechaSemanal):(parseInt(fForm.dias_credito)||0);
    const vence=esSemanal?fechaSemanal
      :fForm.tipo_pago!=="credito"?null
      :tj?vencimientoTarjeta(fForm.fecha,tj)
      :dias?addDays(fForm.fecha,dias):null;
    const grupo="fresa-"+Date.now();
    const concepto=fForm.proveedor?.trim()||"Fresa Méx";
    // Un gasto por sucursal: así el costo queda repartido correcto en el P&L
    const rows=sucActivas.filter(s=>cajasFresaSuc(s.id)>0).map(s=>{
      const detalle=fForm.lineas.filter(l=>cajasSucLinea(l,s.id)>0).map(l=>
        `${cajasSucLinea(l,s.id)} caja${cajasSucLinea(l,s.id)!==1?"s":""} de ${l.tipo}kg`+
        (l.cortesia?" (cortesía)":` @ ${fmtMXN(num(l.precio))}`)).join(" + ");
      const kg=kgFresaSuc(s.id),monto=totalFresaSuc(s.id);
      return{
        fecha:fForm.fecha,concepto,cat:"fruta",monto,
        forma:fForm.forma,tipo_pago:tipoDB,
        dias_credito:dias||null,fecha_vencimiento:vence,
        pagado:tipoDB==="contado",
        quien:quienFinal,sucursal_id:s.id,foto:fForm.foto,
        nota:`🍓 ${detalle} · ${kg} kg`+(monto>0?` · ${fmtMXN(+(monto/kg).toFixed(2))}/kg`:"")+(fForm.nota?`\n${fForm.nota}`:""),
        // Columnas nuevas (si aún no existen en Supabase, se guarda igual sin ellas)
        cajas:cajasFresaSuc(s.id),kg,
        precio_caja:num(fForm.lineas.find(l=>cajasSucLinea(l,s.id)>0)?.precio)||null,
        tipo_caja:fForm.lineas.find(l=>cajasSucLinea(l,s.id)>0)?.tipo||null,
        grupo,
      };
    });
    let{error:e}=await sb.from("gastos").insert(rows);
    if(e&&/column|schema cache/i.test(e.message||"")){ // Fallback: solo si faltan las columnas nuevas
      const base=rows.map(({cajas,kg,precio_caja,tipo_caja,grupo,...r})=>r);
      ({error:e}=await sb.from("gastos").insert(base));
    }
    if(e){setError("Error: "+e.message);return;}
    fForm.lineas.forEach(l=>{if(!l.cortesia&&num(l.precio)>0)lsSave("lf_precio_caja_"+l.tipo,num(l.precio));});
    await fetchG();
    setFSaved(true);
    setTimeout(()=>{setFSaved(false);setFForm({...FRESA0,fecha:todayISO(),lineas:[nuevaLinea("6")]});setView("inicio");},1200);
  });

  const startEdit=(g)=>{
    if(usuarioActual!=="Andres"&&g.quien!==usuarioActual)return;
    setForm({fecha:g.fecha,cat:g.cat,monto:String(g.monto),concepto:g.concepto,
      forma:g.forma||"Efectivo",tipo_pago:g.tipo_pago||"contado",
      dias_credito:g.dias_credito?String(g.dias_credito):"",
      quien:g.quien||"",nota:g.nota||"",foto:g.foto||null,
      sucursal_id:g.sucursal_id||null});
    setEditandoId(g.id);
    setView("nuevo");
  };

  const deleteGasto=async(id)=>{
    const g=gastos.find(x=>x.id===id);
    if(usuarioActual==="Apolo")return false;
    const esAdmin=usuarioActual==="Andres"||usuarioActual==="José Luis";
    if(!esAdmin&&g?.quien!==usuarioActual){avisoFlotante("Solo puedes borrar tus propios gastos");return false;}
    const{error:e}=await sb.from("gastos").update({borrado_at:new Date().toISOString(),borrado_por:usuarioActual}).eq("id",id);
    if(e){avisoFlotante("No se pudo borrar: "+e.message);return false;}
    await fetchG();
    avisoFlotante("Gasto borrado"+(g?" · "+g.concepto+" "+fmtMXN(g.monto):""),"Deshacer",async()=>{
      await sb.from("gastos").update({borrado_at:null,borrado_por:null}).eq("id",id);
      await fetchG();avisoFlotante("↩︎ Recuperado");
    });
    return true;
  };
  const recuperarGasto=async(id)=>{
    await sb.from("gastos").update({borrado_at:null,borrado_por:null}).eq("id",id);
    await fetchG();avisoFlotante("↩︎ Recuperado");
  };

  const marcarPagado=async()=>{
    if(!pagoForm)return;
    await sb.from("gastos").update({
      pagado:true,tipo_pago:"contado",
      fecha_pago:pagoForm.fecha,
      forma:pagoForm.forma,
      nota:(gastos.find(g=>g.id===pagoForm.id)?.nota||"")+(pagoForm.nota?"\nPago: "+pagoForm.nota:""),
    }).eq("id",pagoForm.id);
    await fetchG();
    setPagoForm(null);
  };

  // Liquidar el corte semanal de un proveedor de fresa: marca pagadas todas sus compras pendientes
  // (no se captura gasto nuevo, para no duplicar)
  const liquidarCorte=unaVez(async()=>{
    if(!corteForm||!corteForm.ids.length)return;
    const txt=`Pago: corte semanal ${fmtFechaCorta(corteForm.fecha)} · ${corteForm.forma}`;
    for(const id of corteForm.ids){
      const g=gastos.find(x=>x.id===id);
      await sb.from("gastos").update({pagado:true,fecha_pago:corteForm.fecha,forma:corteForm.forma,
        nota:(g?.nota||"")+"\n"+txt}).eq("id",id);
    }
    await fetchG();
    avisoFlotante(`Corte de ${corteForm.prov} liquidado`);
    setCorteForm(null);
  });

  // ── VENTAS ────────────────────────────────────────────────────────────────
  const saveVenta=async()=>{
    if(!vForm.efectivo)return;
    if(!vForm.sucursal_id){setError("Selecciona una sucursal");setTimeout(()=>setError(null),3000);return;}
    const payload={efectivo:parseFloat(vForm.efectivo),salidas:num(vForm.salidas)||null,
      salidas_nota:vForm.salidas_nota||null,quien:vForm.quien,nota:vForm.nota,sucursal_id:vForm.sucursal_id};
    // Buscar si ya existe por fecha + sucursal
    const{data:existing}=await sb.from("ventas").select("id").eq("fecha",vForm.fecha).eq("sucursal_id",vForm.sucursal_id).limit(1);
    let err;
    const guardar=async(p)=>{
      if(existing&&existing.length>0){
        const{error:e}=await sb.from("ventas").update(p).eq("id",existing[0].id);return e;
      }
      const{error:e}=await sb.from("ventas").insert([{...p,fecha:vForm.fecha}]);return e;
    };
    err=await guardar(payload);
    if(err){ // Fallback por si las columnas de salidas aún no existen
      const{salidas:_s,salidas_nota:_sn,...base}=payload;
      err=await guardar({...base,nota:[vForm.nota,num(vForm.salidas)>0?`Salidas: ${fmtMXN(num(vForm.salidas))}${vForm.salidas_nota?" — "+vForm.salidas_nota:""}`:""].filter(Boolean).join("\n")});
    }
    if(err){setError("Error: "+err.message);return;}
    const{data}=await sb.from("ventas").select("*").order("fecha",{ascending:false});
    if(data)setVentas(data);
    setVSaved(true);
    setTimeout(()=>{setVSaved(false);setVForm(VFORM0);setView("inicio");},1200);
  };

  // ── MERMA ─────────────────────────────────────────────────────────────────
  // Última compra de fresa (de esa sucursal si hay; si no, la más reciente de cualquiera)
  const ultimaFresa=(sucId)=>{
    const f=gastosRaw.filter(g=>num(g.kg)>0&&num(g.monto)>0).sort((a,b)=>b.fecha.localeCompare(a.fecha));
    return f.find(g=>g.sucursal_id===sucId)||f[0]||null;
  };
  const infoFresa=(sucId)=>{
    const u=ultimaFresa(sucId);if(!u)return null;
    const kgCaja=num(u.tipo_caja)||(num(u.cajas)?num(u.kg)/num(u.cajas):0);
    return{precioKg:num(u.monto)/num(u.kg),kgCaja,fecha:u.fecha};
  };
  // Costo unitario que se usará: fresa sale de la compra; lo demás del campo o de la última merma igual
  const costoMerma=(f)=>{
    const ins=f.insumo==="Otro"?(f.insumo_otro||"").trim():f.insumo;
    if(f.insumo==="Fresa"){
      const i=infoFresa(f.sucursal_id);if(!i)return null;
      return f.unidad==="caja"?i.precioKg*i.kgCaja:i.precioKg;
    }
    if(f.costo_unit!=="")return num(f.costo_unit)||null;
    const prev=mermas.find(m=>norm(m.insumo)===norm(ins)&&m.unidad===f.unidad&&m.costo_unit!=null);
    return prev?num(prev.costo_unit):null;
  };
  const kgMerma=(f)=>{
    if(f.unidad==="kg")return num(f.cantidad);
    if(f.insumo==="Fresa"&&f.unidad==="caja"){const i=infoFresa(f.sucursal_id);return i?.kgCaja?num(f.cantidad)*i.kgCaja:null;}
    return null;
  };
  const saveMerma=async()=>{
    const ins=mForm.insumo==="Otro"?(mForm.insumo_otro||"").trim():mForm.insumo;
    if(!mForm.sucursal_id){setError("Selecciona una sucursal");setTimeout(()=>setError(null),3000);return;}
    if(!ins||!(num(mForm.cantidad)>0))return;
    const cu=costoMerma(mForm);
    const payload={fecha:mForm.fecha,sucursal_id:mForm.sucursal_id,insumo:ins,cantidad:num(mForm.cantidad),
      unidad:mForm.unidad,kg:kgMerma(mForm),motivo:mForm.motivo||null,
      costo_unit:cu!=null?+cu.toFixed(2):null,monto:cu!=null?+(cu*num(mForm.cantidad)).toFixed(2):null,
      quien:mForm.quien||usuarioActual||null,nota:mForm.nota||null};
    const{error:e}=await sb.from("mermas").insert([payload]);
    if(e){setError("Error: "+e.message);return;}
    await fetchM();
    setMSaved(true);
    // Se queda en la pantalla para capturar otro insumo del mismo día
    setTimeout(()=>{setMSaved(false);setMForm(f=>({...f,cantidad:"",motivo:"",nota:"",costo_unit:"",insumo_otro:""}));},1000);
  };
  const deleteMerma=async(id)=>{
    if(!window.confirm("¿Eliminar este registro de merma?"))return;
    await sb.from("mermas").delete().eq("id",id);
    await fetchM();
  };

  // ── RECOLECCIONES ─────────────────────────────────────────────────────────
  const saveRecoleccion=async()=>{
    // Forzar quien=usuarioActual si es Apolo (no toca chips)
    const quienFinal=usuarioActual==="Apolo"?"Apolo":rForm.quien;
    if(!rForm.sucursal_id){setError("Selecciona una sucursal");setTimeout(()=>setError(null),3000);return;}
    if(!rForm.selDias.length){setError("Selecciona al menos un día para recolectar");setTimeout(()=>setError(null),3000);return;}
    if(!quienFinal){setError("Indica quién recolecta");setTimeout(()=>setError(null),3000);return;}
    // Los montos vienen de las ventas de ESA sucursal en esas fechas
    const montoTotal=rForm.selDias.reduce((s,f)=>{const v=ventasRaw.find(v=>v.fecha===f&&v.sucursal_id===rForm.sucursal_id);return s+efectivoEsperado(v);},0);
    const montoFisico=rForm.monto_fisico?parseFloat(rForm.monto_fisico):null;
    const faltante=montoFisico!=null?Math.max(0,montoTotal-montoFisico):0;
    const requiereAprobacion=quienFinal==="Apolo";
    const payload={
      fecha_recoleccion:rForm.fecha_recoleccion,
      fechas_cubiertas:rForm.selDias,
      monto_total:montoTotal,
      monto_fisico:montoFisico,
      faltante:faltante||null,
      quien:quienFinal,
      quien_faltante:faltante>0?(rForm.quien_faltante||quienFinal):null,
      nota:rForm.nota,
      aprobada:requiereAprobacion?false:true,
      aprobada_por:requiereAprobacion?null:"auto",
      sucursal_id:rForm.sucursal_id,
    };
    const{error:e}=await sb.from("recolecciones").insert([payload]);
    if(e){setError("Error: "+e.message);return;}
    const{data}=await sb.from("recolecciones").select("*").order("created_at",{ascending:false});
    if(data)setRecolecciones(data);
    setRSaved(true);
    setTimeout(()=>{setRSaved(false);setRForm(RFORM0);},1200);
  };

  const updateRecoleccion=async(id,updates)=>{
    const{error:e}=await sb.from("recolecciones").update(updates).eq("id",id);
    if(e){setError("Error: "+e.message);return;}
    const{data}=await sb.from("recolecciones").select("*").order("created_at",{ascending:false});
    if(data){
      setRecolecciones(data);
      const updated=data.find(r=>r.id===id);
      if(updated)setSelRec(updated);
    }
    setEditRecForm(null);
  };
  const deleteRecoleccion=async(id)=>{
    const{error:e}=await sb.from("recolecciones").delete().eq("id",id);
    if(e){setError("Error: "+e.message);return;}
    const{data}=await sb.from("recolecciones").select("*").order("created_at",{ascending:false});
    if(data)setRecolecciones(data);
    setSelRec(null);
    setView("recoleccion");
  };
  const agregarComentario=async(id,notaActual)=>{
    const nueva=(notaActual?notaActual+"\n":"")+comentario;
    await sb.from("recolecciones").update({nota:nueva}).eq("id",id);
    await new Promise(r=>setTimeout(r,300));
    const{data}=await sb.from("recolecciones").select("*").order("created_at",{ascending:false});
    if(data){setRecolecciones(data);const updated=data.find(r=>r.id===id);if(updated)setSelRec(updated);}
    setComentario("");
  };

  // ── DATOS DERIVADOS ───────────────────────────────────────────────────────
  // Filtro por sucursal activa (null = todas)
  const filtroSuc=(arr)=>sucursalActiva==null?arr:arr.filter(x=>x.sucursal_id===sucursalActiva);
  const gastosF=filtroSuc(gastos);
  const ventasF=filtroSuc(ventas);
  const recoleccionesF=filtroSuc(recolecciones);
  // Helpers visuales
  const sucActivaObj=sucursales.find(s=>s.id===sucursalActiva)||null;
  const sucName=(id)=>sucursales.find(s=>s.id===id)?.nombre||"—";
  const sucEmoji=(id)=>sucursales.find(s=>s.id===id)?.emoji||"";
  const sucColor=(id)=>sucursales.find(s=>s.id===id)?.color||GRIS_MED;
  // Para CAPTURAR se muestran todas las sucursales activas (de las dos empresas):
  // cada registro se va solo a la empresa de su sucursal. El filtro por empresa
  // aplica únicamente a resultados, resúmenes y Excel.
  const sucActivasObj=sucursalesRaw.filter(s=>s.activa!==false)
    .sort((a,b)=>(empresaDe(a)===empresaDe(b)?(a.orden||0)-(b.orden||0):empresaDe(a)==="G1"?-1:1));
  const sucActivas=sucActivasObj;
  // Helper: cuando viendo "Todas", devolver label para mostrar; si filtrando, devolver null
  const mkSucLabel=(sucId)=>{
    if(sucursalActiva!=null)return null; // viendo solo una, no hace falta etiquetar
    const s=sucursales.find(x=>x.id===sucId);
    if(!s)return null;
    return{nombre:s.nombre,emoji:s.emoji||"",color:s.color||GRIS_MED,bg:(s.color||GRIS_MED)+"18"};
  };

  const currentMK=monthKey(todayISO());
  const months=[...new Set(gastosF.map(g=>monthKey(g.fecha)))].filter(Boolean).sort().reverse();
  const gMes=(mk)=>gastosF.filter(g=>monthKey(g.fecha)===mk);
  const totG=(mk)=>gMes(mk).reduce((s,g)=>s+num(g.monto),0);
  const porCat=(mk)=>{const m={};gMes(mk).forEach(g=>{m[g.cat]=(m[g.cat]||0)+g.monto;});return m;};
  const porQuien=(mk)=>{
    const m={};
    gMes(mk).filter(g=>filtroQ==="todos"||g.quien===filtroQ).forEach(g=>{const k=g.quien||"Sin asignar";m[k]=(m[k]||0)+g.monto;});
    return m;
  };
  const diasConVenta=ventasF.map(v=>v.fecha);
  const diasRecolectados=recoleccionesF.flatMap(r=>r.fechas_cubiertas||[]);
  // Pendiente por (fecha, sucursal): un día puede estar pendiente en una sucursal y recolectado en otra
  const ventasFiltradasParaPend=ventasF;
  // Para cada venta filtrada, ver si su (fecha, sucursal_id) está cubierta por alguna recolección de la misma sucursal
  const pendVentaIds=ventasFiltradasParaPend.filter(v=>{
    const recosMismaSuc=recolecciones.filter(r=>r.sucursal_id===v.sucursal_id);
    return !recosMismaSuc.some(r=>(r.fechas_cubiertas||[]).includes(v.fecha));
  });
  // Lista de fechas (únicas) pendientes — usadas en pantallas de recolección cuando hay sucursal activa
  const diasPendientes=[...new Set(pendVentaIds.map(v=>v.fecha))].sort();
  const montoPendiente=pendVentaIds.reduce((s,v)=>s+efectivoEsperado(v),0);
  const todayG=gastosF.filter(g=>g.fecha===todayISO());
  const todayTG=todayG.reduce((s,g)=>s+num(g.monto),0);
  const todayV=ventasF.find(v=>v.fecha===todayISO());
  const creditosPendientes=gastosF.filter(g=>g.tipo_pago==="credito"&&!g.pagado);
  const recoleccionesPendientesAprobacion=recoleccionesF.filter(r=>r.quien==="Apolo"&&!r.aprobada);
  const vencidos=creditosPendientes.filter(g=>g.fecha_vencimiento&&g.fecha_vencimiento<todayISO());

  if(loading)return(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",background:ROSA}}>
      <img src="/logo-blanco.png" alt="Lady Fresa" style={{height:92,width:"auto",marginBottom:14}}/>
      <div style={{fontSize:13,color:"rgba(255,255,255,0.75)",fontFamily:"'DM Sans',system-ui,sans-serif"}}>Conectando…</div>
    </div>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // PANTALLA: SELECCIONAR USUARIO
  // ══════════════════════════════════════════════════════════════════════════
  if(!usuarioActual)return(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",background:ROSA,padding:24,fontFamily:"'DM Sans',system-ui,sans-serif"}}>
      <img src="/logo-blanco.png" alt="Lady Fresa" style={{height:96,width:"auto",marginBottom:6}}/>
      <div style={{fontSize:14,fontWeight:600,color:"#FAD3DB",marginBottom:34}}>Gastos y efectivo</div>
      <div style={{width:"100%",maxWidth:340}}>
        <div style={{fontSize:13,fontWeight:600,color:"#FAD3DB",marginBottom:8}}>¿Quién eres?</div>
        <div style={{display:"grid",gridTemplateColumns:equipoLogin.length<=3?`repeat(${Math.max(1,equipoLogin.length)},minmax(0,1fr))`:"repeat(2,minmax(0,1fr))",gap:8}}>
          {equipoLogin.map(nombre=>(
            <button key={nombre} onClick={()=>{setPinUsuario(nombre);setPinInput("");setPinError(false);setPinMsg("");}}
              style={{minHeight:56,borderRadius:14,border:"none",background:"rgba(255,255,255,0.14)",
                color:BLANCO,fontSize:15,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
              {nombre==="Andres"?"Andrés":nombre}
            </button>
          ))}
        </div>
      </div>

      {/* PANTALLA PIN */}
      {pinUsuario&&(
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.6)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:24}}>
          <div style={{background:BLANCO,borderRadius:24,padding:"32px 24px",width:"100%",maxWidth:320,textAlign:"center",boxShadow:"0 20px 60px rgba(0,0,0,0.3)"}}>
            <div style={{fontFamily:LILITA,fontSize:22,color:ROSA_DARK,marginBottom:4}}>Tu PIN</div>
            <div style={{fontSize:13,color:GRIS_MED,marginBottom:24}}>Entra como <strong>{pinUsuario==="Andres"?"Andrés":pinUsuario}</strong></div>
            {/* Mostrar puntos */}
            <div style={{display:"flex",justifyContent:"center",gap:14,marginBottom:24}}>
              {[0,1,2,3].map(i=>(
                <div key={i} style={{width:16,height:16,borderRadius:"50%",
                  background:pinInput.length>i?ROSA:LINEA2,
                  transition:"background 0.15s"}}/>
              ))}
            </div>
            {pinError&&<div style={{fontSize:12,color:"#A6182E",fontWeight:700,marginBottom:12}}>{(pinMsg||"PIN incorrecto, intenta de nuevo").replace("❌ ","")}</div>}
            {pinBusy&&<div style={{fontSize:12,color:GRIS_TEXT,marginBottom:12}}>Revisando…</div>}
            {/* Teclado numérico */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:12}}>
              {["1","2","3","4","5","6","7","8","9","","0","⌫"].map((k,i)=>(
                <button key={i} disabled={k===""||pinBusy} onClick={()=>{
                  if(k==="⌫"){setPinInput(p=>p.slice(0,-1));setPinError(false);}
                  else if(pinInput.length<4){
                    const nuevo=pinInput+k;
                    setPinInput(nuevo);setPinError(false);
                    if(nuevo.length===4)entrarConPin(pinUsuario,nuevo);
                  }
                }}
                  style={{padding:"16px 0",borderRadius:14,border:`1.5px solid ${LINEA}`,
                    background:k===""?"transparent":GRIS_LIGHT,fontSize:22,fontFamily:k==="⌫"?"inherit":LILITA,fontWeight:k==="⌫"?700:400,
                    color:GRIS_DARK,cursor:k===""?"default":"pointer",fontFamily:"inherit",
                    opacity:k===""?0:1}}>
                  {k}
                </button>
              ))}
            </div>
            <button onClick={()=>{setPinUsuario(null);setPinInput("");setPinError(false);}}
              style={{width:"100%",padding:"12px 0",borderRadius:12,border:"1.5px solid #EAC6CE",
                background:GRIS_LIGHT,color:GRIS_MED,fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: NUEVO / EDITAR GASTO
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="papelera")return(
    <Papelera sb={sb} onBack={()=>setView("inicio")} onRecuperar={recuperarGasto} mkSucLabel={mkSucLabel} cats={cats}/>
  );
  if(view==="nuevo"){
    const hoyISO=todayISO(),ayerISO=yesterdayISO();
    const catObj=cats.find(c=>c.id===form.cat)||null;
    const catsVis=cats.filter(c=>c.id===form.cat||(c.activa!==false&&(c.sucursal_id==null||c.sucursal_id===form.sucursal_id)));
    // Proveedores más usados (sin las compras de fresa, que tienen su propia pantalla)
    const freq=(()=>{const m={};gastosRaw.forEach(g=>{if(!g.concepto||g.grupo)return;const k=g.concepto.trim();if(k)m[k]=(m[k]||0)+1;});
      return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);})();
    const q=(form.concepto||"").trim().toLowerCase();
    const sugs=(q?freq.filter(c=>c.toLowerCase().includes(q)&&c.toLowerCase()!==q):freq).slice(0,4);
    // Al elegir proveedor se propone lo último que se le registró: categoría y forma de pago
    const aplicarProveedor=(nombre)=>{
      const k=nombre.trim().toLowerCase();
      const prev=gastosRaw.filter(g=>!g.grupo&&g.concepto&&g.concepto.trim().toLowerCase()===k)
        .sort((a,b)=>(b.fecha||"").localeCompare(a.fecha||"")||(b.id-a.id))[0];
      setForm(f=>({...f,concepto:nombre,...(prev?{
        cat:cats.some(c=>c.id===prev.cat&&c.activa!==false)?prev.cat:f.cat,
        forma:FORMA_OPTS.includes(prev.forma)?prev.forma:f.forma,
        tipo_pago:(SIN_CREDITO.includes(prev.forma)&&prev.tipo_pago==="credito")?"contado":(prev.tipo_pago||f.tipo_pago),
        dias_credito:(SIN_CREDITO.includes(prev.forma)||!prev.dias_credito)?"":String(prev.dias_credito),
      }:{})}));
      if(prev){setLlenado(true);setCatErr(false);}
    };
    const quienTxt=usuarioActual==="Apolo"?"Apolo":(form.quien||usuarioActual||"");
    const pagoTxt=form.forma+(form.tipo_pago==="credito"?" · a crédito":form.tipo_pago==="cuenta"?" · a cuenta":"");
    const fechaTxt=form.fecha===hoyISO?"Hoy":form.fecha===ayerISO?"Ayer":"";
    const fechaLarga=form.fecha?new Date(form.fecha+"T12:00:00").toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"short"}):"";
    const falta=!form.monto?"Pon el monto":!form.sucursal_id?"Elige la tienda":!form.concepto?"Pon a quién se le pagó":!form.cat?"Elige la categoría":null;
    const cerrar=()=>{setEditandoId(null);setForm(FORM0);setAbre(null);setLlenado(false);setView("inicio");};
    const btnOp=(sel)=>({minHeight:46,padding:"0 12px",borderRadius:12,border:`1.5px solid ${sel?ROSA:LINEA2}`,background:sel?ROSA:BLANCO,
      color:sel?BLANCO:GRIS_DARK,fontSize:13.5,fontWeight:700,cursor:"pointer",fontFamily:"inherit"});
    const etq={fontSize:12.5,fontWeight:600,color:GRIS_MED,marginBottom:6};
    const Fila=({k,nombre,valor,alerta,ultima})=>(
      <button onClick={()=>setAbre(abre===k?null:k)}
        style={{width:"100%",display:"flex",alignItems:"center",gap:10,background:BLANCO,border:"none",
          borderBottom:ultima&&abre!==k?"none":`1px solid ${LINEA}`,padding:"0 14px",minHeight:52,textAlign:"left",cursor:"pointer",fontFamily:"inherit"}}>
        <span style={{width:78,fontSize:12.5,fontWeight:600,color:GRIS_MED}}>{nombre}</span>
        <span style={{flex:1,fontSize:14.5,fontWeight:700,color:alerta?ROSA:GRIS_DARK}}>{valor}</span>
        <span style={{fontSize:12.5,fontWeight:700,color:ROSA}}>{abre===k?"Listo":"Cambiar"}</span>
      </button>
    );
    return(
      <div style={{...S.root,paddingBottom:130}}>
        <div style={S.screenHeader}>
          <button onClick={cerrar} style={{background:"none",border:"none",color:ROSA,fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit",minHeight:44,padding:0}}>Cancelar</button>
          <div style={S.screenTitle}>{editandoId?"Editar gasto":"Nuevo gasto"}</div>
          <div style={{width:62}}/>
        </div>

        <div style={{padding:"14px 18px 0",textAlign:"center"}}>
          <label htmlFor="g-monto" style={{fontSize:12.5,fontWeight:600,color:GRIS_MED}}>¿Cuánto fue?</label>
          <div style={{display:"flex",justifyContent:"center",alignItems:"baseline",gap:4,marginTop:2}}>
            <span style={{fontFamily:LILITA,fontSize:30,color:"#C58E99"}}>$</span>
            <input id="g-monto" type="number" inputMode="decimal" placeholder="0" value={form.monto}
              onChange={e=>setForm(f=>({...f,monto:e.target.value}))}
              style={{width:170,border:"none",background:"transparent",textAlign:"center",fontFamily:LILITA,fontSize:54,color:ROSA_DARK,outline:"none",padding:0}}/>
          </div>
          {form.cat&&form.monto&&esInusual(form.cat,parseFloat(form.monto))&&(
            <div style={{fontSize:12.5,fontWeight:700,color:ROSA,marginTop:2}}>Es bastante más de lo normal en esta categoría. Revisa el monto.</div>
          )}
        </div>

        <div style={{padding:"14px 18px 0"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
            <div style={etq}>¿De qué tienda?</div>
            {!form.sucursal_id&&<div style={{fontSize:12,fontWeight:700,color:ROSA}}>Se elige siempre</div>}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
            {sucActivas.map(s=>(
              <button key={s.id} onClick={()=>setForm(f=>({...f,sucursal_id:s.id}))} style={btnOp(form.sucursal_id===s.id)}>
                {s.nombre}{empresaDe(s)!=="G1"?" · Group":""}
              </button>
            ))}
            {!editandoId&&sucActivas.filter(x=>empresaDe(x)==="G1").length>1&&(
              <button onClick={()=>setForm(f=>({...f,sucursal_id:"todas"}))} style={{...btnOp(form.sucursal_id==="todas"),gridColumn:"1 / -1"}}>
                Todas: se reparte entre las {sucActivas.filter(x=>empresaDe(x)==="G1").length} de Groventia
              </button>
            )}
          </div>
          {form.sucursal_id==="todas"&&parseFloat(form.monto)>0&&(
            <div style={{fontSize:12.5,color:GRIS_MED,marginTop:6}}>Quedan {fmtMXN(Math.round(parseFloat(form.monto)/sucActivas.filter(x=>empresaDe(x)==="G1").length*100)/100)} por tienda. Sirve para nómina y gastos generales.</div>
          )}
        </div>

        <div style={{padding:"14px 18px 0"}}>
          <label htmlFor="g-prov" style={{...etq,display:"block"}}>¿A quién se le pagó?</label>
          <input id="g-prov" style={{...S.input,height:50,fontSize:16,fontWeight:600}} placeholder="Proveedor o concepto" value={form.concepto}
            onChange={e=>{setForm(f=>({...f,concepto:e.target.value}));setLlenado(false);}}
            onBlur={()=>{if(!form.cat&&form.concepto&&freq.some(c=>c.toLowerCase()===q))aplicarProveedor(form.concepto.trim());}}/>
          {sugs.length>0&&(
            <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:10}}>
              {sugs.map(n=>(
                <button key={n} onClick={()=>aplicarProveedor(n)}
                  style={{minHeight:44,padding:"0 14px",borderRadius:22,border:`1.5px solid ${LINEA2}`,background:BLANCO,color:GRIS_DARK,
                    fontSize:13.5,fontWeight:600,cursor:"pointer",fontFamily:"inherit",maxWidth:"100%",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{n}</button>
              ))}
            </div>
          )}
        </div>

        <div style={{padding:"14px 18px 0"}}>
          <label htmlFor="g-nota" style={{...etq,display:"block"}}>Nota: qué se compró y cuánto</label>
          <textarea id="g-nota" style={{...S.input,height:72,resize:"none",fontSize:15}} placeholder="Ej: 8 kilos de piloncillo y 1 de canela"
            value={form.nota} onChange={e=>setForm(f=>({...f,nota:e.target.value}))}/>
        </div>

        <div style={{padding:"18px 18px 0"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
            <div style={{fontFamily:LILITA,fontSize:17,color:ROSA_DARK}}>{llenado?"Se llenó solo":"Detalles"}</div>
            {llenado&&<div style={{fontSize:12.5,color:GRIS_MED}}>Con lo último de este proveedor</div>}
          </div>
          <div style={{background:BLANCO,border:`1.5px solid ${catErr?ROSA:LINEA}`,borderRadius:16,overflow:"hidden"}}>
            <Fila k="cat" nombre="Categoría" valor={catObj?catObj.label:"Elige una"} alerta={!catObj}/>
            {abre==="cat"&&(
              <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8,padding:12,borderBottom:`1px solid ${LINEA}`,background:ROSA_BG}}>
                {catsVis.map(c=>(
                  <button key={c.id} onClick={()=>{setForm(f=>({...f,cat:c.id}));setCatErr(false);setAbre(null);}}
                    style={{...btnOp(form.cat===c.id),fontSize:13,padding:"8px 10px",minHeight:46,lineHeight:1.2}}>{c.label}</button>
                ))}
              </div>
            )}
            <Fila k="pago" nombre="Pago" valor={pagoTxt}/>
            {abre==="pago"&&(
              <div style={{padding:12,borderBottom:`1px solid ${LINEA}`,background:ROSA_BG}}>
                <div style={etq}>Con qué se pagó</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
                  {FORMA_OPTS.map(o=>(
                    <button key={o} style={btnOp(form.forma===o)}
                      onClick={()=>setForm(f=>({...f,forma:o,...(tarjetaDe(o)?{}:{tipo_pago:f.tipo_pago==="credito"&&tarjetaDe(f.forma)?"contado":f.tipo_pago})}))}>{o}</button>
                  ))}
                </div>
                <div style={{...etq,marginTop:14}}>Cuándo se paga</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
                  {[{id:"contado",label:"De contado"},{id:"credito",label:"A crédito"},{id:"cuenta",label:"A cuenta"}].map(t=>(
                    <button key={t.id} style={btnOp(form.tipo_pago===t.id)} onClick={()=>setForm(f=>({...f,tipo_pago:t.id}))}>{t.label}</button>
                  ))}
                </div>
                {form.tipo_pago==="cuenta"&&<div style={{fontSize:12.5,color:GRIS_MED,marginTop:8}}>A cuenta: alguien lo pagó de su bolsa y hay que reembolsarlo.</div>}
                {form.tipo_pago==="credito"&&tarjetaDe(form.forma)&&(
                  <div style={{marginTop:12}}>
                    <TarjetaCreditoBox t={tarjetaDe(form.forma)} fecha={form.fecha}
                      onConfig={PUEDE_VER_NUMEROS.includes(usuarioActual)?()=>setView("admin-tarjetas"):null}/>
                  </div>
                )}
                {form.tipo_pago==="credito"&&!tarjetaDe(form.forma)&&(
                  <div style={{marginTop:14}}>
                    <div style={etq}>Días de crédito</div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:8,marginBottom:8}}>
                      {["7","14","30","60"].map(d=>(
                        <button key={d} style={btnOp(form.dias_credito===d)} onClick={()=>setForm(f=>({...f,dias_credito:d}))}>{d}</button>
                      ))}
                    </div>
                    <input type="number" inputMode="numeric" style={S.input} placeholder="O escribe los días" value={form.dias_credito}
                      onChange={e=>setForm(f=>({...f,dias_credito:e.target.value}))}/>
                    {form.dias_credito&&form.fecha&&(
                      <div style={{fontSize:12.5,fontWeight:700,color:ROSA_DARK,marginTop:8}}>Vence el {addDays(form.fecha,parseInt(form.dias_credito)||0)}</div>
                    )}
                  </div>
                )}
              </div>
            )}
            <Fila k="fecha" nombre="Fecha" valor={fechaTxt?`${fechaTxt}, ${fechaLarga}`:fechaLarga} ultima={usuarioActual==="Apolo"}/>
            {abre==="fecha"&&(
              <div style={{padding:12,borderBottom:usuarioActual==="Apolo"?"none":`1px solid ${LINEA}`,background:ROSA_BG}}>
                <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8,marginBottom:8}}>
                  <button style={btnOp(form.fecha===hoyISO)} onClick={()=>setForm(f=>({...f,fecha:hoyISO}))}>Hoy</button>
                  <button style={btnOp(form.fecha===ayerISO)} onClick={()=>setForm(f=>({...f,fecha:ayerISO}))}>Ayer</button>
                </div>
                <input type="date" aria-label="Otra fecha" style={S.input} value={form.fecha} onChange={e=>setForm(f=>({...f,fecha:e.target.value}))}/>
              </div>
            )}
            {usuarioActual!=="Apolo"&&<Fila k="quien" nombre="Lo pagó" valor={quienTxt==="Andres"?"Andrés":quienTxt} ultima/>}
            {usuarioActual!=="Apolo"&&abre==="quien"&&(
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,padding:12,background:ROSA_BG}}>
                {[...new Set([...equipoLogin,...(form.quien?[form.quien]:[])])].map(o=>(
                  <button key={o} style={btnOp(quienTxt===o)} onClick={()=>{setForm(f=>({...f,quien:o}));setAbre(null);}}>{o==="Andres"?"Andrés":o}</button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{padding:"12px 18px 0"}}>
          <input ref={camaraRef} type="file" accept="image/*" capture="environment" style={{display:"none"}} onChange={handleFoto}/>
          <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{display:"none"}} onChange={handleFoto}/>
          {form.foto&&(
            <div style={{position:"relative",marginBottom:8}}>
              {form.foto.match(/\.pdf(\?|$)/i)
                ?<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:14,borderRadius:12,background:BLANCO,border:`1px solid ${LINEA}`}}>
                   <a href={form.foto} target="_blank" rel="noreferrer" style={{fontSize:13.5,fontWeight:700,color:ROSA,textDecoration:"none"}}>PDF adjunto, toca para verlo</a>
                   <button onClick={()=>setForm(f=>({...f,foto:null,fotoEsPdf:false}))} style={{background:"none",border:"none",cursor:"pointer",fontSize:13,fontWeight:700,color:GRIS_MED,minHeight:44,fontFamily:"inherit"}}>Quitar</button>
                 </div>
                :<><img src={form.foto} alt="Ticket" style={{width:"100%",borderRadius:12,objectFit:"cover",maxHeight:160}}/>
                   <button onClick={()=>setForm(f=>({...f,foto:null,fotoEsPdf:false}))}
                     style={{position:"absolute",top:8,right:8,background:"rgba(26,5,8,0.6)",border:"none",borderRadius:20,color:BLANCO,padding:"8px 12px",cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:"inherit"}}>Quitar</button>
                 </>}
            </div>
          )}
          <div style={{display:form.foto?"none":"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
            {!form.foto&&<button onClick={()=>camaraRef.current.click()} disabled={uploadingFoto} style={{...btnOp(false),fontWeight:600,opacity:uploadingFoto?0.6:1}}>{uploadingFoto?"Subiendo…":"Foto del ticket"}</button>}
            {!form.foto&&<button onClick={()=>fileRef.current.click()} disabled={uploadingFoto} style={{...btnOp(false),fontWeight:600,opacity:uploadingFoto?0.6:1}}>Galería o PDF</button>}
          </div>
          {error&&<div style={S.errorBanner}>{error}</div>}
          {editandoId&&<BorrarEnEditar onBorrar={async()=>{const ok=await deleteGasto(editandoId);if(ok!==false)cerrar();}}/>}
        </div>

        <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:430,background:BLANCO,
          borderTop:`1px solid ${LINEA}`,padding:"12px 18px 16px",zIndex:100,boxSizing:"border-box"}}>
          <button onClick={()=>{if(!form.cat){setAbre("cat");}saveGasto();}} disabled={!form.monto||!form.concepto||!form.sucursal_id}
            style={{width:"100%",minHeight:56,borderRadius:14,border:"none",background:ROSA,color:BLANCO,fontSize:16,fontWeight:700,cursor:"pointer",fontFamily:"inherit",
              opacity:(!form.monto||!form.concepto||!form.sucursal_id)?0.45:1}}>
            {saved?"Guardado":falta?falta:editandoId?"Guardar cambios":`Guardar gasto de ${fmtMXN(parseFloat(form.monto)||0)}`}
          </button>
          <div style={{textAlign:"center",fontSize:12.5,color:GRIS_MED,marginTop:8}}>Queda a nombre de {quienTxt==="Andres"?"Andrés":quienTxt}</div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: COMPRA DE FRESA
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="fresa"){
    const hoyISO=todayISO(),ayerISO=yesterdayISO();
    const salir_=()=>{setFForm({...FRESA0,fecha:todayISO(),lineas:[nuevaLinea("6")]});setAbre(null);setView("inicio");};
    const etq={fontSize:12.5,fontWeight:600,color:GRIS_MED,marginBottom:6};
    const btnOp=(sel)=>({minHeight:46,padding:"0 10px",borderRadius:12,border:`1.5px solid ${sel?ROSA:LINEA2}`,background:sel?ROSA:BLANCO,
      color:sel?BLANCO:GRIS_DARK,fontSize:13.5,fontWeight:700,cursor:"pointer",fontFamily:"inherit"});
    const tiendasFresa=sucActivas.filter(s=>empresaDe(s)!=="G2");
    const nTiendas=sucActivas.filter(s=>cajasFresaSuc(s.id)>0).length;
    const pagoSem=proximoDiaSemana(fForm.fecha,semanal.dia);
    const pagoTxt=fForm.tipo_pago==="semanal"?`Se paga el ${DIAS_SEMANA[semanal.dia].toLowerCase()} ${fmtFechaCorta(pagoSem)}`
      :fForm.tipo_pago==="contado"?`De contado · ${fForm.forma}`:`A crédito · ${fForm.forma}`;
    const fechaLarga=fForm.fecha?new Date(fForm.fecha+"T12:00:00").toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"short"}):"";
    const fechaTxt=(fForm.fecha===hoyISO?"Hoy, ":fForm.fecha===ayerISO?"Ayer, ":"")+fechaLarga;
    const quienTxt=usuarioActual==="Apolo"?"Apolo":(fForm.quien||usuarioActual||"");
    const Fila=({k,nombre,valor,ultima})=>(
      <button onClick={()=>setAbre(abre===k?null:k)}
        style={{width:"100%",display:"flex",alignItems:"center",gap:10,background:BLANCO,border:"none",
          borderBottom:ultima&&abre!==k?"none":`1px solid ${LINEA}`,padding:"0 14px",minHeight:52,textAlign:"left",cursor:"pointer",fontFamily:"inherit"}}>
        <span style={{width:64,fontSize:12.5,fontWeight:600,color:GRIS_MED}}>{nombre}</span>
        <span style={{flex:1,fontSize:14.5,fontWeight:700,color:GRIS_DARK}}>{valor}</span>
        <span style={{fontSize:12.5,fontWeight:700,color:ROSA}}>{abre===k?"Listo":"Cambiar"}</span>
      </button>
    );
    return(
      <div style={{...S.root,paddingBottom:130}}>
        <div style={S.screenHeader}>
          <button onClick={salir_} style={{background:"none",border:"none",color:ROSA,fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit",minHeight:44,padding:0}}>Cancelar</button>
          <div style={S.screenTitle}>Compra de fresa</div>
          <div style={{width:62}}/>
        </div>

        <div style={{padding:"14px 18px 0"}}>
          <div style={etq}>Proveedor</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
            {proveedoresFresa.map(p=>(
              <button key={p} onClick={()=>elegirProveedor(p)} style={{...btnOp(fForm.proveedor===p),fontSize:13,lineHeight:1.15,padding:"6px 8px"}}>{p}</button>
            ))}
          </div>
          <input aria-label="Otro proveedor" style={{...S.input,marginTop:8}} placeholder="Otro proveedor" value={fForm.proveedor}
            onChange={e=>setFForm(f=>({...f,proveedor:e.target.value}))}/>
        </div>

        {fForm.lineas.map((l,i)=>{
          const ultimo=ultimoPrecioCaja(l.tipo);
          const precioKg=num(l.precio)>0?num(l.precio)/(KG_CAJA[l.tipo]||1):0;
          return(
            <div key={i} style={{margin:"16px 18px 0",background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:16,padding:14}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                <div style={etq}>Caja de</div>
                {fForm.lineas.length>1&&(
                  <button onClick={()=>setFForm(f=>({...f,lineas:f.lineas.filter((_,ix)=>ix!==i)}))}
                    style={{background:"none",border:"none",cursor:"pointer",fontSize:12.5,color:ROSA,fontWeight:700,fontFamily:"inherit",minHeight:32}}>Quitar esta caja</button>
                )}
              </div>
              <div style={{display:"grid",gridTemplateColumns:`repeat(${TIPOS_CAJA.length},minmax(0,1fr))`,gap:8}}>
                {TIPOS_CAJA.map(t=><button key={t} onClick={()=>setLinea(i,{tipo:t})} style={btnOp(l.tipo===t)}>{t} kg</button>)}
              </div>

              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginTop:14}}>
                <label htmlFor={"f-precio-"+i} style={etq}>{l.cortesia?"Cortesía o reposición, sin costo":"Precio por caja"}</label>
                {!l.cortesia&&ultimo&&<button onClick={()=>setLinea(i,{precio:String(ultimo)})}
                  style={{background:"none",border:"none",cursor:"pointer",fontSize:12.5,fontWeight:700,color:ROSA,fontFamily:"inherit",minHeight:32,padding:0}}>La última fue {fmtMXN(ultimo)}</button>}
              </div>
              {!l.cortesia&&(
                <div style={{position:"relative"}}>
                  <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",fontFamily:LILITA,fontSize:22,color:"#C58E99"}}>$</span>
                  <input id={"f-precio-"+i} type="number" inputMode="decimal" placeholder="0" value={l.precio} onChange={e=>setLinea(i,{precio:e.target.value})}
                    style={{...S.input,paddingLeft:34,fontFamily:LILITA,fontSize:26,color:ROSA_DARK,height:56}}/>
                </div>
              )}
              {!l.cortesia&&precioKg>0&&(
                <div style={{fontSize:12.5,color:GRIS_MED,marginTop:6}}>
                  Sale a <strong style={{color:GRIS_DARK}}>${precioKg.toFixed(2)} el kilo</strong>
                  {l.tipo==="6"&&num(l.precio)<400&&<span style={{color:ROSA,fontWeight:700}}> · a menos de $400 normalmente la caja es de 4 kg</span>}
                </div>
              )}
              <button onClick={()=>setLinea(i,{cortesia:!l.cortesia,precio:l.cortesia?l.precio:""})}
                style={{background:"none",border:"none",cursor:"pointer",fontSize:12.5,fontWeight:700,color:l.cortesia?ROSA:GRIS_MED,fontFamily:"inherit",minHeight:36,padding:0,marginTop:4}}>
                {l.cortesia?"Quitar cortesía (sí tuvo costo)":"Fue cortesía o reposición del proveedor"}
              </button>

              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginTop:10}}>
                <div style={etq}>Cajas por tienda</div>
                {hayG2&&<div style={{fontSize:12,color:GRIS_MED}}>Condesa no entra aquí</div>}
              </div>
              {tiendasFresa.length===0
                ?<div style={{fontSize:13,color:ROSA,fontWeight:600}}>No hay tiendas activas</div>
                :<div style={{border:`1px solid ${LINEA}`,borderRadius:14,overflow:"hidden"}}>
                  {tiendasFresa.map((s,ix)=>{
                    const n=cajasSucLinea(l,s.id);
                    return(
                      <div key={s.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 12px",borderBottom:ix===tiendasFresa.length-1?"none":`1px solid ${LINEA}`}}>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontSize:14.5,fontWeight:700,color:GRIS_DARK}}>{s.nombre}</div>
                          {n>0&&<div style={{fontSize:12,color:GRIS_MED}}>{n*(KG_CAJA[l.tipo]||0)} kg{!l.cortesia&&num(l.precio)>0?` · ${fmtMXN(n*num(l.precio))}`:""}</div>}
                        </div>
                        <button aria-label={"Quitar una caja a "+s.nombre} onClick={()=>setCajas(i,s.id,n-1)} disabled={n===0}
                          style={{width:44,height:44,borderRadius:12,border:`1.5px solid ${LINEA2}`,background:BLANCO,fontSize:22,fontWeight:700,color:n===0?"#EAC6CE":ROSA_DARK,cursor:n===0?"default":"pointer",fontFamily:"inherit"}}>−</button>
                        <div style={{width:30,textAlign:"center",fontFamily:LILITA,fontSize:22,color:n>0?ROSA_DARK:"#C58E99"}}>{n}</div>
                        <button aria-label={"Agregar una caja a "+s.nombre} onClick={()=>setCajas(i,s.id,n+1)}
                          style={{width:44,height:44,borderRadius:12,border:"none",background:ROSA,fontSize:22,fontWeight:700,color:BLANCO,cursor:"pointer",fontFamily:"inherit"}}>+</button>
                      </div>
                    );
                  })}
                </div>}
            </div>
          );
        })}

        {fForm.lineas.length<3&&(
          <div style={{padding:"10px 18px 0"}}>
            <button onClick={()=>setFForm(f=>({...f,lineas:[...f.lineas,nuevaLinea(PROVEEDORES_FRESA.find(p=>p.nombre===f.proveedor)?.caja||(f.lineas[f.lineas.length-1]?.tipo==="6"?"4":"6"))]}))}
              style={{width:"100%",minHeight:46,borderRadius:12,border:`1px solid ${LINEA2}`,background:BLANCO,color:GRIS_DARK,fontSize:13.5,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
              Agregar otro tipo de caja
            </button>
          </div>
        )}

        <div style={{margin:"16px 18px 0",background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:18,padding:"14px 18px"}}>
          <div style={{fontSize:12.5,fontWeight:600,color:GRIS_MED}}>Total de la compra</div>
          <div style={{fontFamily:LILITA,fontSize:34,lineHeight:1.15,color:ROSA_DARK}}>{fmtMXN(totalFresa)}</div>
          <div style={{fontSize:12.5,color:GRIS_MED}}>
            {cajasFresa} caja{cajasFresa!==1?"s":""} · {kgFresa} kg{totalFresa>0&&kgFresa>0?` · $${(totalFresa/kgFresa).toFixed(2)} el kilo`:""}
          </div>
          {nTiendas>1&&(
            <div style={{marginTop:10,borderTop:`1px solid ${LINEA}`,paddingTop:8}}>
              {sucActivas.filter(s=>cajasFresaSuc(s.id)>0).map(s=>(
                <div key={s.id} style={{display:"flex",justifyContent:"space-between",fontSize:13,padding:"3px 0"}}>
                  <span style={{fontWeight:600,color:GRIS_DARK}}>{s.nombre}</span>
                  <span style={{color:GRIS_MED}}>{cajasFresaSuc(s.id)} cajas · {kgFresaSuc(s.id)} kg · {fmtMXN(totalFresaSuc(s.id))}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{padding:"14px 18px 0"}}>
          <div style={{background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:16,overflow:"hidden"}}>
            <Fila k="fpago" nombre="Pago" valor={pagoTxt}/>
            {abre==="fpago"&&(
              <div style={{padding:12,borderBottom:`1px solid ${LINEA}`,background:ROSA_BG}}>
                <div style={etq}>Cuándo se paga</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
                  {[{id:"semanal",label:"Los "+DIAS_SEMANA[semanal.dia].toLowerCase()},{id:"contado",label:"De contado"},{id:"credito",label:"Otro plazo"}].map(t=>(
                    <button key={t.id} style={{...btnOp(fForm.tipo_pago===t.id),fontSize:13,padding:"0 6px"}} onClick={()=>setFForm(f=>({...f,tipo_pago:t.id}))}>{t.label}</button>
                  ))}
                </div>
                {fForm.tipo_pago==="semanal"&&(
                  <div style={{fontSize:12.5,color:GRIS_MED,marginTop:10,lineHeight:1.45}}>
                    Se paga el <strong style={{color:GRIS_DARK}}>{DIAS_SEMANA[semanal.dia].toLowerCase()} {fmtFechaCorta(pagoSem)}</strong>, en {diasEntre(fForm.fecha,pagoSem)} días. Queda en "Por pagar" hasta que lo marques pagado, junto con lo demás de la semana.
                    {PUEDE_VER_NUMEROS.includes(usuarioActual)&&<> <button onClick={()=>setView("admin-tarjetas")} style={{background:"none",border:"none",cursor:"pointer",fontSize:12.5,fontWeight:700,color:ROSA,fontFamily:"inherit",padding:0}}>Cambiar el día</button></>}
                  </div>
                )}
                <div style={{...etq,marginTop:14}}>Con qué se paga</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
                  {FORMA_OPTS.map(o=><button key={o} style={btnOp(fForm.forma===o)} onClick={()=>setFForm(f=>({...f,forma:o}))}>{o}</button>)}
                </div>
                {fForm.tipo_pago==="credito"&&tarjetaDe(fForm.forma)&&(
                  <div style={{marginTop:12}}>
                    <TarjetaCreditoBox t={tarjetaDe(fForm.forma)} fecha={fForm.fecha}
                      onConfig={PUEDE_VER_NUMEROS.includes(usuarioActual)?()=>setView("admin-tarjetas"):null}/>
                  </div>
                )}
                {fForm.tipo_pago==="credito"&&!tarjetaDe(fForm.forma)&&(
                  <>
                    <div style={{...etq,marginTop:14}}>Días de crédito</div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
                      {["7","14","30"].map(d=><button key={d} style={btnOp(fForm.dias_credito===d)} onClick={()=>setFForm(f=>({...f,dias_credito:d}))}>{d} días</button>)}
                    </div>
                  </>
                )}
              </div>
            )}
            <Fila k="ffecha" nombre="Fecha" valor={fechaTxt} ultima={usuarioActual==="Apolo"}/>
            {abre==="ffecha"&&(
              <div style={{padding:12,borderBottom:usuarioActual==="Apolo"?"none":`1px solid ${LINEA}`,background:ROSA_BG}}>
                <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8,marginBottom:8}}>
                  <button style={btnOp(fForm.fecha===hoyISO)} onClick={()=>setFForm(f=>({...f,fecha:hoyISO}))}>Hoy</button>
                  <button style={btnOp(fForm.fecha===ayerISO)} onClick={()=>setFForm(f=>({...f,fecha:ayerISO}))}>Ayer</button>
                </div>
                <input type="date" aria-label="Otra fecha" style={S.input} value={fForm.fecha} onChange={e=>setFForm(f=>({...f,fecha:e.target.value}))}/>
              </div>
            )}
            {usuarioActual!=="Apolo"&&<Fila k="fquien" nombre="Lo pagó" valor={quienTxt==="Andres"?"Andrés":quienTxt} ultima/>}
            {usuarioActual!=="Apolo"&&abre==="fquien"&&(
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,padding:12,background:ROSA_BG}}>
                {EQUIPO_APP.map(o=><button key={o} style={btnOp(quienTxt===o)} onClick={()=>{setFForm(f=>({...f,quien:o}));setAbre(null);}}>{o==="Andres"?"Andrés":o}</button>)}
              </div>
            )}
          </div>
        </div>

        <div style={{padding:"14px 18px 0"}}>
          <label htmlFor="f-nota" style={{...etq,display:"block"}}>Nota</label>
          <textarea id="f-nota" style={{...S.input,height:64,resize:"none"}} placeholder="Ej: fresa chica, vino con merma"
            value={fForm.nota} onChange={e=>setFForm(f=>({...f,nota:e.target.value}))}/>
          {error&&<div style={S.errorBanner}>{error}</div>}
        </div>

        <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:430,background:BLANCO,
          borderTop:`1px solid ${LINEA}`,padding:"12px 18px 16px",zIndex:100,boxSizing:"border-box"}}>
          <button onClick={saveFresa} disabled={cajasFresa===0}
            style={{width:"100%",minHeight:56,borderRadius:14,border:"none",background:ROSA,color:BLANCO,fontSize:16,fontWeight:700,cursor:"pointer",fontFamily:"inherit",opacity:cajasFresa===0?0.45:1}}>
            {fSaved?"Guardado":cajasFresa===0?"Pon cuántas cajas van a cada tienda":`Guardar compra de ${fmtMXN(totalFresa)}`}
          </button>
          <div style={{textAlign:"center",fontSize:12.5,color:GRIS_MED,marginTop:8}}>
            {cajasFresa===0?"Se registra un gasto por tienda":`${cajasFresa} caja${cajasFresa!==1?"s":""} en ${nTiendas} tienda${nTiendas!==1?"s":""} · a nombre de ${quienTxt==="Andres"?"Andrés":quienTxt}`}
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: MERMA DEL DÍA
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="merma"){
    const verNum=PUEDE_VER_NUMEROS.includes(usuarioActual);
    const cu=costoMerma(mForm);
    const iF=infoFresa(mForm.sucursal_id);
    const valor=cu!=null&&num(mForm.cantidad)>0?cu*num(mForm.cantidad):null;
    const kgPrev=kgMerma(mForm);
    const delDia=mermasRaw.filter(m=>m.fecha===mForm.fecha&&m.sucursal_id===mForm.sucursal_id);
    const insNombre=mForm.insumo==="Otro"?(mForm.insumo_otro||"").trim():mForm.insumo;
    const listo=mForm.sucursal_id&&insNombre&&num(mForm.cantidad)>0;
    return(
    <Screen title="Merma del día" onBack={()=>{setMForm(MFORM0);setView("inicio");}}>
      <FL>¿De qué tienda?</FL>
      <SucursalChips sucursales={sucActivas} value={mForm.sucursal_id}
        onChange={(id)=>setMForm(f=>({...f,sucursal_id:id}))}/>
      <FL>Fecha</FL>
      <div style={{...S.chipRow,marginBottom:8}}>
        <Chip active={mForm.fecha===yesterdayISO()} color={ROSA} onClick={()=>setMForm(f=>({...f,fecha:yesterdayISO()}))}>Ayer</Chip>
        <Chip active={mForm.fecha===todayISO()} color={ROSA} onClick={()=>setMForm(f=>({...f,fecha:todayISO()}))}>Hoy</Chip>
      </div>
      <input type="date" style={S.input} value={mForm.fecha} onChange={e=>setMForm(f=>({...f,fecha:e.target.value}))}/>

      <FL>¿Qué se tiró?</FL>
      <div style={S.chipRow}>{INSUMOS_MERMA.map(o=><Chip key={o} active={mForm.insumo===o} color={ROSA}
        onClick={()=>setMForm(f=>({...f,insumo:o,unidad:unidadesMerma(o)[0],costo_unit:""}))}>{o==="Fresa"?"Fresa":o}</Chip>)}</div>
      {mForm.insumo==="Otro"&&(
        <input style={{...S.input,marginTop:8}} placeholder="¿Qué insumo?" value={mForm.insumo_otro}
          onChange={e=>setMForm(f=>({...f,insumo_otro:e.target.value}))}/>
      )}

      <FL>¿Cuánto?</FL>
      <div style={{display:"flex",gap:8,alignItems:"center"}}>
        <input type="number" inputMode="decimal" style={{...S.input,flex:1,fontSize:24,fontWeight:800,color:ROSA}}
          placeholder="0" value={mForm.cantidad} onChange={e=>setMForm(f=>({...f,cantidad:e.target.value}))}/>
        <div style={{display:"flex",gap:6}}>{unidadesMerma(mForm.insumo).map(u=>(
          <Chip key={u} active={mForm.unidad===u} color={ROSA} onClick={()=>setMForm(f=>({...f,unidad:u,costo_unit:""}))}>
            {u==="caja"&&iF?.kgCaja?`caja (${+iF.kgCaja.toFixed(1)} kg)`:u}
          </Chip>))}</div>
      </div>
      {mForm.insumo==="Fresa"&&mForm.unidad==="caja"&&kgPrev!=null&&num(mForm.cantidad)>0&&(
        <div style={{fontSize:12,color:GRIS_TEXT,marginTop:6}}>= {+kgPrev.toFixed(2)} kg de fresa</div>
      )}

      <FL>¿Por qué?</FL>
      <div style={S.chipRow}>{MOTIVOS_MERMA.map(o=><Chip key={o} active={mForm.motivo===o} color={GRIS_MED}
        onClick={()=>setMForm(f=>({...f,motivo:f.motivo===o?"":o}))}>{o}</Chip>)}</div>

      {verNum&&mForm.insumo!=="Fresa"&&(
        <>
          <FL>$ por {mForm.unidad} (opcional)</FL>
          <input type="number" inputMode="decimal" style={S.input}
            placeholder={cu!=null?`Último: ${fmtMXN(+cu.toFixed(2))}`:"Ej: 60"}
            value={mForm.costo_unit} onChange={e=>setMForm(f=>({...f,costo_unit:e.target.value}))}/>
        </>
      )}
      {verNum&&(
        <div style={{background:ROSA_BG,border:`1px solid ${ROSA}33`,borderRadius:14,padding:"14px 16px",marginTop:16}}>
          <div style={{fontSize:12.5,color:GRIS_MED,fontWeight:600}}>Valor de lo que se tiró</div>
          <div style={{fontFamily:LILITA,fontSize:30,color:ROSA_DARK,lineHeight:1.2}}>{valor!=null?fmtMXN(+valor.toFixed(2)):"—"}</div>
          <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>
            {mForm.insumo==="Fresa"
              ?(iF?`Con la última compra (${iF.fecha}): ${fmtMXN(+iF.precioKg.toFixed(2))}/kg`:"Aún no hay compras de fresa para calcular el precio")
              :(cu!=null?`${fmtMXN(+cu.toFixed(2))} por ${mForm.unidad}`:"Sin costo: se guarda la cantidad sin valor en pesos")}
            {" · No se suma a gastos: ya se pagó en la compra."}
          </div>
        </div>
      )}

      <FL>Nota</FL>
      <textarea style={{...S.input,height:56,resize:"none"}} value={mForm.nota} onChange={e=>setMForm(f=>({...f,nota:e.target.value}))}/>
      {error&&<div style={S.errorBanner}>{error}</div>}
      <button onClick={saveMerma} disabled={!listo}
        style={{...S.btnPri,opacity:listo?1:0.4,background:mSaved?VERDE:ROSA}}>
        {mSaved?"Guardada":!mForm.sucursal_id?"Elige la tienda":!insNombre?"Elige qué se tiró":!(num(mForm.cantidad)>0)?"Pon cuánto se tiró":"Guardar merma"}
      </button>

      {mForm.sucursal_id&&delDia.length>0&&(
        <>
          <ST>Merma de {sucName(mForm.sucursal_id)} · {mForm.fecha}</ST>
          <div style={{background:BLANCO,borderRadius:14,padding:"6px 14px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
            {delDia.map((m,i)=>(
              <div key={m.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 0",borderBottom:i<delDia.length-1?"1px solid #F3D9DF":"none"}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:800,color:GRIS_DARK}}>{m.insumo} · {+num(m.cantidad).toFixed(2)} {m.unidad}</div>
                  <div style={{fontSize:11,color:GRIS_TEXT}}>{[m.motivo,m.quien].filter(Boolean).join(" · ")||"—"}</div>
                </div>
                {verNum&&<div style={{fontSize:14,fontWeight:900,color:ROSA}}>{m.monto!=null?fmtMXN(num(m.monto)):"—"}</div>}
                {(verNum||m.quien===usuarioActual)&&(
                  <button onClick={()=>deleteMerma(m.id)} style={{background:"none",border:"none",color:ROSA,fontSize:12.5,fontWeight:700,cursor:"pointer",padding:"8px 0 8px 6px",fontFamily:"inherit"}}>Borrar</button>
                )}
              </div>
            ))}
            {verNum&&(
              <div style={{display:"flex",justifyContent:"space-between",padding:"10px 0 6px",borderTop:"1px solid #F3D9DF",fontSize:13,fontWeight:900}}>
                <span style={{color:GRIS_MED}}>Total del día</span>
                <span style={{color:ROSA_DARK}}>{fmtMXN(+delDia.reduce((a,m)=>a+num(m.monto),0).toFixed(2))}</span>
              </div>
            )}
          </div>
        </>
      )}
    </Screen>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: VENTA DEL DÍA
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="ventas")return(
    <Screen title="Venta de Efectivo" onBack={()=>{setVForm(VFORM0);setView("inicio");}}>
      <div style={{...S.infoBox,marginBottom:16}}>Registra lo que entró y lo que salió de la caja. El esperado es lo que se debe recolectar.</div>
      <FL>Sucursal *</FL>
      <SucursalChips sucursales={sucActivas} value={vForm.sucursal_id}
        onChange={(id)=>setVForm(f=>({...f,sucursal_id:id}))}/>
      <FL>Fecha</FL>
      <div style={{...S.chipRow,marginBottom:8}}>
        <Chip active={vForm.fecha===yesterdayISO()} color={VERDE} onClick={()=>setVForm(f=>({...f,fecha:yesterdayISO()}))}>Ayer</Chip>
        <Chip active={vForm.fecha===todayISO()} color={VERDE} onClick={()=>setVForm(f=>({...f,fecha:todayISO()}))}>Hoy</Chip>
      </div>
      <input type="date" style={S.input} value={vForm.fecha} onChange={e=>setVForm(f=>({...f,fecha:e.target.value}))}/>
      {vForm.sucursal_id&&ventasRaw.find(v=>v.fecha===vForm.fecha&&v.sucursal_id===vForm.sucursal_id)&&(
        <div style={{...S.alertaBanner,background:AZUL_BG,color:AZUL,border:`1px solid ${AZUL}`,marginBottom:4}}>Ya existe venta de {sucName(vForm.sucursal_id)} el {vForm.fecha} — se sobreescribirá</div>
      )}
      <FL>Efectivo que entró ($) *</FL>
      <div style={{position:"relative"}}>
        <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",fontSize:20,fontWeight:800,color:VERDE}}>$</span>
        <input type="number" inputMode="decimal"
          style={{...S.input,paddingLeft:32,fontSize:28,fontWeight:800,color:VERDE}}
          placeholder="0" value={vForm.efectivo} onChange={e=>setVForm(f=>({...f,efectivo:e.target.value}))}/>
      </div>

      <FL>Efectivo que salió de la caja ($)</FL>
      <div style={{position:"relative"}}>
        <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",fontSize:20,fontWeight:800,color:vForm.salidas?"#A6182E":"#C58E99"}}>$</span>
        <input type="number" inputMode="decimal"
          style={{...S.input,paddingLeft:32,fontSize:24,fontWeight:800,color:"#A6182E"}}
          placeholder="0" value={vForm.salidas} onChange={e=>setVForm(f=>({...f,salidas:e.target.value}))}/>
      </div>
      {num(vForm.salidas)>0&&(
        <input style={{...S.input,marginTop:8}} placeholder="¿En qué se fue? Ej: fresa, gas, taxi…"
          value={vForm.salidas_nota} onChange={e=>setVForm(f=>({...f,salidas_nota:e.target.value}))}/>
      )}

      {/* Efectivo esperado en caja */}
      <div style={{background:`linear-gradient(135deg,${VERDE},#672626)`,borderRadius:16,padding:"18px 20px",color:BLANCO,marginTop:18,boxShadow:"0 6px 20px rgba(46,125,50,0.25)"}}>
        <div style={{fontSize:11,color:"rgba(255,255,255,0.75)",fontWeight:700,letterSpacing:0.5}}>EFECTIVO ESPERADO EN CAJA</div>
        <div style={{fontSize:36,fontWeight:900,letterSpacing:-1.5,lineHeight:1.15}}>
          {fmtMXN(num(vForm.efectivo)-num(vForm.salidas))}
        </div>
        <div style={{fontSize:12,color:"rgba(255,255,255,0.8)",marginTop:4}}>
          {fmtMXN(num(vForm.efectivo))} entró − {fmtMXN(num(vForm.salidas))} salió
        </div>
      </div>
      {num(vForm.salidas)>0&&(
        <div style={{...S.infoBox,marginTop:10,lineHeight:1.45}}>
          Si esa salida fue una compra, regístrala también en Gastos para que aparezca en el P&L. Aquí solo sirve para cuadrar la caja.
        </div>
      )}

      <FL>¿Quién registra?</FL>
      <div style={S.chipRow}>{EQUIPO_APP.map(o=><Chip key={o} active={vForm.quien===o} color={VERDE} onClick={()=>setVForm(f=>({...f,quien:o}))}>{o}</Chip>)}</div>
      <FL>Nota</FL>
      <textarea style={{...S.input,height:56,resize:"none"}} value={vForm.nota} onChange={e=>setVForm(f=>({...f,nota:e.target.value}))}/>
      {error&&<div style={S.errorBanner}>{error}</div>}
      <button onClick={saveVenta} disabled={!vForm.efectivo||!vForm.sucursal_id}
        style={{...S.btnPri,opacity:(!vForm.efectivo||!vForm.sucursal_id)?0.4:1,background:vSaved?VERDE:ROSA}}>
        {vSaved?"¡Guardado!":!vForm.sucursal_id?"Selecciona una sucursal":"Guardar Venta"}
      </button>
    </Screen>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: RECOLECCIÓN
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="recoleccion")return(
    <RecoleccionView
      rForm={rForm} setRForm={setRForm} ventas={ventasRaw} recolecciones={recoleccionesRaw}
      recoleccionesF={recoleccionesF} sucursales={sucursales} sucActivas={sucActivas}
      sucursalActiva={sucursalActiva} setView={setView} setSelRec={setSelRec}
      setSelVentaDia={setSelVentaDia} fetchV={fetchV}
      usuarioActual={usuarioActual} saveRecoleccion={saveRecoleccion} rSaved={rSaved}
      error={error} sucName={sucName} sucEmoji={sucEmoji} sucColor={sucColor} onAprobadas={fetchR}/>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: DETALLE RECOLECCIÓN
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="detalle-recoleccion"&&selRec){
    const r=recolecciones.find(x=>x.id===selRec.id)||selRec;
    const dias=r.fechas_cubiertas||[];
    return(
      <Screen title="Detalle Recolección" onBack={()=>{setView("recoleccion");setSelRec(null);setEditRecForm(null);}}>
        <div style={{background:r.faltante>0?`linear-gradient(135deg,#A6182E,#A6182E)`:`linear-gradient(135deg,${VERDE},#672626)`,borderRadius:18,padding:"22px 20px",color:BLANCO,marginBottom:12,boxShadow:"0 8px 24px rgba(46,125,50,0.25)"}}>
          <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",marginBottom:4}}>{r.fecha_recoleccion}</div>
          <div style={{fontSize:13,color:"rgba(255,255,255,0.6)",marginBottom:2}}>Declarado</div>
          <div style={{fontSize:36,fontWeight:900,letterSpacing:-1.5}}>{fmtMXN(r.monto_total)}</div>
          {r.monto_fisico!=null&&(
            <div style={{marginTop:8,display:"flex",gap:20}}>
              <div><div style={{fontSize:10,color:"rgba(255,255,255,0.6)"}}>Físico entregado</div><div style={{fontSize:18,fontWeight:900}}>{fmtMXN(r.monto_fisico)}</div></div>
              {r.faltante>0&&<div><div style={{fontSize:10,color:"rgba(255,255,255,0.6)"}}>Faltante</div><div style={{fontSize:18,fontWeight:900,color:"#EAC6CE"}}>{fmtMXN(r.faltante)}</div></div>}
            </div>
          )}
          <div style={{fontSize:13,color:"rgba(255,255,255,0.7)",marginTop:8}}>Recolectó: <strong>{r.quien||"—"}</strong> · {dias.length} días</div>
          {r.faltante>0&&r.quien_faltante&&<div style={{fontSize:12,color:"#EAC6CE",marginTop:4}}>Faltante a cargo de: <strong>{r.quien_faltante}</strong></div>}
        </div>
        {r.faltante>0&&(
          <div style={{background:"#FDEEF1",borderRadius:12,padding:"12px 16px",marginBottom:16,border:"1.5px solid #EAC6CE"}}>
            <div style={{fontSize:13,fontWeight:800,color:"#A6182E",marginBottom:4}}>Deuda pendiente: {fmtMXN(r.faltante)}</div>
            <div style={{fontSize:12,color:"#A6182E"}}>
              {r.quien_faltante?`${r.quien_faltante} debe entregar este monto en el siguiente corte.`:"Asigna a quién corresponde el faltante editando esta recolección."}
            </div>
          </div>
        )}

        {/* BANNER DE APROBACIÓN */}
        {r.quien==="Apolo"&&(
          !r.aprobada
            ?<div style={{background:"#FDEEF1",borderRadius:14,padding:"14px 16px",marginBottom:12,border:"2px solid #EAC6CE"}}>
               <div style={{fontSize:13,fontWeight:800,color:"#A6182E",marginBottom:4}}>Pendiente de aprobación</div>
               <div style={{fontSize:12,color:"#6E4A51",marginBottom:PUEDE_VER_NUMEROS.includes(usuarioActual)?10:0}}>
                 Esta recolección de <strong>Apolo</strong> requiere que <strong>José Luis o Andrés</strong> la aprueben.
               </div>
               {PUEDE_VER_NUMEROS.includes(usuarioActual)&&(
                 <button onClick={async()=>{
                   await sb.from("recolecciones").update({aprobada:true,aprobada_por:usuarioActual,nota:(r.nota||"")+(r.nota?"\n":"")+"Aprobada por "+usuarioActual+" el "+todayISO()}).eq("id",r.id);
                   await fetchR();
                   const{data}=await sb.from("recolecciones").select("*").order("created_at",{ascending:false});
                   if(data){setRecolecciones(data);const upd=data.find(x=>x.id===r.id);if(upd)setSelRec(upd);}
                 }}
                   style={{width:"100%",padding:"12px 0",background:"#672626",color:"#FFF",border:"none",borderRadius:12,fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>
                   Aprobar esta recolección
                 </button>
               )}
             </div>
            :<div style={{background:"#FDEEF1",borderRadius:14,padding:"12px 16px",marginBottom:12,border:"1.5px solid #EAC6CE"}}>
               <div style={{fontSize:13,fontWeight:800,color:"#672626"}}>Aprobada por {r.aprobada_por||"sistema"}</div>
             </div>
        )}

        {!editRecForm&&(usuarioActual==="José Luis"||usuarioActual==="Andres")?(
          <div style={{display:"flex",gap:8,marginBottom:16}}>
            <button onClick={()=>setEditRecForm({quien:r.quien,nota:r.nota||"",fecha_recoleccion:r.fecha_recoleccion,quien_faltante:r.quien_faltante||""})}
              style={{flex:1,...S.actionBtn,color:AZUL,borderColor:AZUL,background:AZUL_BG}}>✏️ Editar</button>
            <button onClick={()=>{if(window.confirm("¿Cancelar esta recolección?"))deleteRecoleccion(r.id);}}
              style={{flex:1,...S.actionBtn,color:"#A6182E",borderColor:"#EAC6CE",background:"#FDEEF1"}}>Cancelar</button>
          </div>
        ):(
          <div style={{background:AZUL_BG,borderRadius:14,padding:16,marginBottom:16,border:"1.5px solid #EAC6CE"}}>
            <div style={{fontWeight:800,fontSize:13,color:AZUL,marginBottom:12}}>✏️ Editar</div>
            <FL>Fecha</FL>
            <input type="date" style={S.input} value={editRecForm.fecha_recoleccion} onChange={e=>setEditRecForm(f=>({...f,fecha_recoleccion:e.target.value}))}/>
            <FL>¿Quién recolectó?</FL>
            <div style={S.chipRow}>{["José Luis","Jefeson"].map(o=><Chip key={o} active={editRecForm.quien===o} color={VERDE} onClick={()=>setEditRecForm(f=>({...f,quien:o}))}>{o}</Chip>)}</div>
            <FL>Nota</FL>
            <textarea style={{...S.input,height:56,resize:"none"}} value={editRecForm.nota} onChange={e=>setEditRecForm(f=>({...f,nota:e.target.value}))}/>
            {r.faltante>0&&(
              <>
                <FL>¿Quién tiene el faltante? ({fmtMXN(r.faltante)})</FL>
                <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                  {EQUIPO.map(p=>(
                    <button key={p} onClick={()=>setEditRecForm(f=>({...f,quien_faltante:p}))}
                      style={{padding:"7px 13px",borderRadius:16,border:"none",
                        background:editRecForm.quien_faltante===p?"#A6182E":"#EAC6CE",
                        color:editRecForm.quien_faltante===p?BLANCO:"#A6182E",
                        fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                      {p}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div style={{display:"flex",gap:8,marginTop:12}}>
              <button onClick={()=>setEditRecForm(null)} style={{flex:1,...S.btnSec,marginTop:0,padding:"12px 0"}}>Cancelar</button>
              <button onClick={()=>updateRecoleccion(r.id,editRecForm)} style={{flex:1,...S.btnPri,marginTop:0,padding:"12px 0",background:AZUL}}>Guardar</button>
            </div>
          </div>
        )}

        <ST>Días cubiertos</ST>
        {dias.sort().map(fecha=>{
          const v=ventas.find(v=>v.fecha===fecha);
          return(
            <button key={fecha} onClick={()=>{setSelVentaDia(fecha);setView("detalle-venta");}}
              style={{...S.card,display:"flex",justifyContent:"space-between",alignItems:"center",width:"100%",border:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",marginBottom:8}}>
              <div>
                <div style={{fontWeight:700,fontSize:14}}>{fecha}</div>
                <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>Registró: {v?.quien||"—"}</div>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <div style={{fontWeight:900,color:VERDE,fontSize:16}}>{fmtMXN(efectivoEsperado(v))}</div>
                <span style={{fontSize:11,background:VERDE_BG,color:VERDE,borderRadius:6,padding:"2px 7px",fontWeight:700}}>✓</span>
                <span style={{color:"#C58E99",fontSize:18}}>›</span>
              </div>
            </button>
          );
        })}

        <ST>Comentarios</ST>
        {r.nota&&<div style={{background:GRIS_LIGHT,borderRadius:12,padding:"12px 14px",marginBottom:12,fontSize:13,color:GRIS_DARK}}>{r.nota}</div>}
        <textarea style={{...S.input,height:72,resize:"none"}} placeholder="Agregar comentario…" value={comentario} onChange={e=>setComentario(e.target.value)}/>
        <button onClick={()=>agregarComentario(r.id,r.nota)} disabled={!comentario.trim()}
          style={{...S.btnPri,opacity:!comentario.trim()?0.4:1,background:AZUL,boxShadow:"0 6px 20px rgba(21,101,192,0.25)"}}>
          Agregar comentario
        </button>
      </Screen>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: DETALLE VENTA DÍA
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="detalle-venta"&&selVentaDia){
    const v=ventas.find(v=>v.fecha===selVentaDia);
    const recol=recolecciones.find(r=>(r.fechas_cubiertas||[]).includes(selVentaDia));
    const gastosDia=gastos.filter(g=>g.fecha===selVentaDia);
    const totalGDia=gastosDia.reduce((s,g)=>s+num(g.monto),0);
    const backView=selRec?"detalle-recoleccion":"recoleccion";
    return(
      <Screen title={`Día · ${selVentaDia}`} onBack={()=>setView(backView)}>
        <div style={{background:`linear-gradient(135deg,${v?VERDE:"#6E4A51"},${v?"#672626":"#37474F"})`,borderRadius:18,padding:"22px 20px",color:BLANCO,marginBottom:16,boxShadow:"0 8px 24px rgba(0,0,0,0.15)"}}>
          <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",marginBottom:4}}>{v?"Efectivo esperado en caja":"Sin registro"}</div>
          <div style={{fontSize:40,fontWeight:900,letterSpacing:-1.5}}>{v?fmtMXN(efectivoEsperado(v)):"$0"}</div>
          {v&&num(v.salidas)>0&&(
            <div style={{fontSize:12,color:"rgba(255,255,255,0.85)",marginTop:6}}>
              {fmtMXN(num(v.efectivo))} entró − {fmtMXN(num(v.salidas))} salió{v.salidas_nota?` (${v.salidas_nota})`:""}
            </div>
          )}
          {v&&<div style={{fontSize:13,color:"rgba(255,255,255,0.7)",marginTop:6}}>Registró: <strong>{v.quien||"—"}</strong></div>}
        </div>

        <div style={{borderRadius:12,padding:"12px 16px",marginBottom:16,
          background:recol?VERDE_BG:AMBAR_BG,border:`1.5px solid ${recol?"#EAC6CE":AMBAR}`}}>
          <div style={{fontWeight:800,fontSize:13,color:recol?VERDE:AMBAR}}>
            {recol?"Efectivo recolectado":"Pendiente de recolectar"}
          </div>
          {recol&&<div style={{fontSize:11,color:GRIS_TEXT,marginTop:4}}>Recolectó {recol.quien} el {recol.fecha_recoleccion}</div>}
        </div>

        <div style={{display:"flex",gap:8,marginBottom:16}}>
          {v?(
            <button onClick={()=>{setVForm({fecha:v.fecha,efectivo:String(v.efectivo),salidas:v.salidas?String(v.salidas):"",salidas_nota:v.salidas_nota||"",quien:v.quien||"",nota:v.nota||"",sucursal_id:v.sucursal_id||null});setView("ventas");}}
              style={{flex:1,...S.actionBtn,color:AZUL,borderColor:AZUL,background:AZUL_BG}}>✏️ Editar venta</button>
          ):(
            <button onClick={()=>{setVForm({...VFORM0,fecha:selVentaDia});setView("ventas");}}
              style={{flex:1,...S.actionBtn,color:VERDE,borderColor:VERDE,background:VERDE_BG}}>+ Registrar venta</button>
          )}
        </div>

        {v?.nota&&<div style={{background:GRIS_LIGHT,borderRadius:12,padding:"12px 14px",marginBottom:16,fontSize:13,color:GRIS_DARK,fontStyle:"italic"}}>{v.nota}</div>}

        {gastosDia.length>0&&(
          <>
            <ST>Gastos del mismo día · {fmtMXN(totalGDia)}</ST>
            {gastosDia.map(g=><GastoRow key={g.id} g={g} onDelete={deleteGasto} onEdit={startEdit} inusual={esInusual(g.cat,g.monto)} canEdit={usuarioActual==="Andres"||usuarioActual==="José Luis"||(usuarioActual!=="Apolo"&&g.quien===usuarioActual)} sucursalLabel={mkSucLabel(g.sucursal_id)} cats={cats}/>)}
          </>
        )}
      </Screen>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: CRÉDITOS
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="creditos"){
    const pendientes=gastos.filter(g=>g.tipo_pago==="credito"&&!g.pagado).sort((a,b)=>(a.fecha_vencimiento||"9").localeCompare(b.fecha_vencimiento||"9"));
    const pagados=gastos.filter(g=>g.tipo_pago==="credito"&&g.pagado).sort((a,b)=>(b.fecha_pago||"").localeCompare(a.fecha_pago||""));
    const totalPendiente=pendientes.reduce((s,g)=>s+num(g.monto),0);
    return(
      <Screen title="Créditos" onBack={()=>setView("inicio")}
        action={<button onClick={()=>setView("admin-tarjetas")}
          style={{background:AZUL_BG,border:`1.5px solid ${AZUL}`,borderRadius:10,padding:"7px 11px",
            fontSize:12,fontWeight:800,color:AZUL,cursor:"pointer",fontFamily:"inherit"}}>Tarjetas</button>}>
        <div style={{background:`linear-gradient(135deg,${AMBAR},#A6182E)`,borderRadius:18,padding:"22px 20px",color:BLANCO,marginBottom:16,boxShadow:"0 8px 24px rgba(245,127,23,0.3)"}}>
          <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",marginBottom:4}}>Total pendiente de pago</div>
          <div style={{fontSize:40,fontWeight:900,letterSpacing:-1.5}}>{fmtMXN(totalPendiente)}</div>
          <div style={{fontSize:13,color:"rgba(255,255,255,0.7)",marginTop:6}}>{pendientes.length} compra{pendientes.length!==1?"s":""} · {vencidos.length} vencida{vencidos.length!==1?"s":""}</div>
        </div>

        {/* Saldo por tarjeta: lo que se junta para cada fecha límite */}
        {tarjetas.map(t=>{
          const delaTarjeta=pendientes.filter(g=>g.forma===t.forma);
          if(delaTarjeta.length===0)return null;
          const porVence={};
          delaTarjeta.forEach(g=>{const k=g.fecha_vencimiento||"—";porVence[k]=(porVence[k]||0)+num(g.monto);});
          return(
            <div key={t.key} style={{background:BLANCO,borderRadius:14,padding:"12px 14px",marginBottom:10,
              boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderLeft:`4px solid ${ROSA_DARK}`}}>
              <div style={{fontSize:13,fontWeight:900,color:GRIS_DARK}}>{t.label} · corte día {t.dia_corte}</div>
              {Object.entries(porVence).sort().map(([f,m])=>(
                <div key={f} style={{display:"flex",justifyContent:"space-between",marginTop:6,fontSize:12}}>
                  <span style={{color:GRIS_MED}}>Pagar antes del <strong>{fmtFechaCorta(f)}</strong></span>
                  <span style={{fontWeight:900,color:ROSA_DARK}}>{fmtMXN(m)}</span>
                </div>
              ))}
            </div>
          );
        })}

        {/* Corte semanal de fresa, separado por proveedor */}
        {(()=>{
          const fresaPend=pendientes.filter(esCompraFresa);
          if(fresaPend.length===0)return null;
          const porProv={};
          fresaPend.forEach(g=>{
            const k=provCorte(g.concepto);
            const p=porProv[k]||(porProv[k]={ids:[],cajas:0,kg:0,monto:0,cortesia:0,desde:g.fecha,hasta:g.fecha,vence:g.fecha_vencimiento,tipos:new Set()});
            p.ids.push(g.id);p.cajas+=num(g.cajas);p.kg+=num(g.kg);p.monto+=num(g.monto);
            if(num(g.monto)===0)p.cortesia+=num(g.cajas);
            if(g.tipo_caja)p.tipos.add(g.tipo_caja+" kg");
            if(g.fecha<p.desde)p.desde=g.fecha;if(g.fecha>p.hasta)p.hasta=g.fecha;
            if(g.fecha_vencimiento&&(!p.vence||g.fecha_vencimiento<p.vence))p.vence=g.fecha_vencimiento;
          });
          return(
            <div style={{background:BLANCO,borderRadius:14,padding:"12px 14px",marginBottom:12,
              boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderLeft:`4px solid ${ROSA}`}}>
              <div style={{fontSize:13,fontWeight:900,color:GRIS_DARK,marginBottom:4}}>Corte de fresa por proveedor</div>
              {Object.entries(porProv).sort((a,b)=>b[1].monto-a[1].monto).map(([prov,p])=>(
                <div key={prov} style={{borderTop:"1px solid #F3D9DF",paddingTop:8,marginTop:8}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                    <span style={{fontSize:14,fontWeight:800,color:GRIS_DARK}}>{prov}</span>
                    <span style={{fontSize:16,fontWeight:900,color:ROSA}}>{fmtMXN(+p.monto.toFixed(2))}</span>
                  </div>
                  <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>
                    {fmtFechaCorta(p.desde)}{p.hasta!==p.desde?` al ${fmtFechaCorta(p.hasta)}`:""} · {p.cajas} caja{p.cajas!==1?"s":""}{p.tipos.size?` (${[...p.tipos].join(", ")})`:""} · {+p.kg.toFixed(2)} kg
                    {p.kg>0&&p.monto>0?` · ${fmtMXN(+(p.monto/p.kg).toFixed(2))}/kg`:""}
                    {p.cortesia>0?` · ${p.cortesia} de cortesía`:""}
                    {p.vence?` · se paga ${fmtFechaCorta(p.vence)}`:""}
                  </div>
                  {corteForm?.prov===prov?(
                    <div style={{background:VERDE_BG,borderRadius:12,padding:12,marginTop:8,border:"1.5px solid #EAC6CE"}}>
                      <FL>Fecha de pago</FL>
                      <input type="date" style={S.input} value={corteForm.fecha} onChange={e=>setCorteForm(f=>({...f,fecha:e.target.value}))}/>
                      <FL>¿Cómo se pagó?</FL>
                      <div style={S.chipRow}>{FORMA_OPTS.map(o=><Chip key={o} active={corteForm.forma===o} color={VERDE} onClick={()=>setCorteForm(f=>({...f,forma:o}))}>{o}</Chip>)}</div>
                      <div style={{display:"flex",gap:8,marginTop:10}}>
                        <button onClick={()=>setCorteForm(null)} style={{flex:1,...S.btnSec,marginTop:0,padding:"10px 0"}}>Cancelar</button>
                        <button onClick={liquidarCorte} style={{flex:2,...S.btnPri,marginTop:0,padding:"10px 0",background:VERDE}}>Liquidar {fmtMXN(+p.monto.toFixed(2))}</button>
                      </div>
                    </div>
                  ):(
                    <button onClick={()=>setCorteForm({prov,ids:p.ids,fecha:todayISO(),forma:"Transfer Santander"})}
                      style={{...S.actionBtn,marginTop:8,width:"100%",color:VERDE,borderColor:VERDE,background:VERDE_BG,fontSize:12}}>
                      Liquidar corte de {prov}
                    </button>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {vencidos.length>0&&(
          <div style={{...S.alertaBanner,marginBottom:12}}>
            {vencidos.length} crédito{vencidos.length!==1?"s":""} vencido{vencidos.length!==1?"s":""} — requiere atención
          </div>
        )}

        {/* Modal pagar */}
        {pagoForm&&(
          <div style={{background:VERDE_BG,borderRadius:14,padding:16,marginBottom:16,border:"2px solid #EAC6CE"}}>
            <div style={{fontWeight:800,fontSize:14,color:VERDE,marginBottom:12}}>
              Registrar pago — {gastos.find(g=>g.id===pagoForm.id)?.concepto}
            </div>
            <FL>Fecha de pago</FL>
            <input type="date" style={S.input} value={pagoForm.fecha} onChange={e=>setPagoForm(f=>({...f,fecha:e.target.value}))}/>
            <FL>¿Cómo se pagó?</FL>
            <div style={S.chipRow}>{FORMA_OPTS.map(o=><Chip key={o} active={pagoForm.forma===o} color={VERDE} onClick={()=>setPagoForm(f=>({...f,forma:o}))}>{o}</Chip>)}</div>
            <FL>Nota (opcional)</FL>
            <input style={S.input} placeholder="Ej: pagado en tienda, transferencia confirmada…" value={pagoForm.nota} onChange={e=>setPagoForm(f=>({...f,nota:e.target.value}))}/>
            <div style={{display:"flex",gap:8,marginTop:12}}>
              <button onClick={()=>setPagoForm(null)} style={{flex:1,...S.btnSec,marginTop:0,padding:"12px 0"}}>Cancelar</button>
              <button onClick={marcarPagado} style={{flex:1,...S.btnPri,marginTop:0,padding:"12px 0",background:VERDE}}>Confirmar pago</button>
            </div>
          </div>
        )}

        <ST>Pendientes de pago ({pendientes.length})</ST>
        {pendientes.length===0?<Empty>Sin créditos pendientes</Empty>:pendientes.map(g=>{
          const venc=g.fecha_vencimiento;
          const isVencido=venc&&venc<todayISO();
          const diasFalta=venc?Math.round((new Date(venc)-new Date(todayISO()))/(1000*60*60*24)):null;
          return(
            <div key={g.id} style={{...S.card,borderLeft:`4px solid ${isVencido?"#A6182E":AMBAR}`,marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                <div>
                  <div style={{fontWeight:800,fontSize:15}}>{g.concepto}</div>
                  <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>
                    {g.fecha} · {g.quien||"—"} · {cats.find(c=>c.id===g.cat)?.emoji} {cats.find(c=>c.id===g.cat)?.label}
                  </div>
                </div>
                <div style={{fontWeight:900,color:isVencido?"#A6182E":AMBAR,fontSize:18}}>{fmtMXN(g.monto)}</div>
              </div>
              {venc&&(
                <div style={{fontSize:12,fontWeight:700,marginBottom:8,
                  color:isVencido?"#A6182E":diasFalta<=7?AMBAR:VERDE,
                  background:isVencido?"#FDEEF1":diasFalta<=7?AMBAR_BG:VERDE_BG,
                  borderRadius:8,padding:"4px 10px",display:"inline-block"}}>
                  {isVencido?`Vencido (${Math.abs(diasFalta)} días)`:diasFalta===0?"Vence hoy":`Vence ${venc} (${diasFalta} días)`}
                </div>
              )}
              {g.nota&&<div style={{fontSize:11,color:GRIS_TEXT,fontStyle:"italic",marginBottom:8}}>{g.nota}</div>}
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>startEdit(g)} style={{flex:1,...S.actionBtn,color:AZUL,borderColor:AZUL,background:AZUL_BG,fontSize:12}}>✏️ Editar</button>
                <button onClick={()=>setPagoForm({id:g.id,fecha:todayISO(),forma:"Efectivo",nota:""})}
                  style={{flex:2,...S.actionBtn,color:VERDE,borderColor:VERDE,background:VERDE_BG,fontSize:12}}>Registrar pago</button>
              </div>
            </div>
          );
        })}

        {pagados.length>0&&(
          <>
            <ST>Pagados ({pagados.length})</ST>
            {pagados.slice(0,20).map(g=>(
              <div key={g.id} style={{...S.card,borderLeft:"4px solid #EAC6CE",opacity:0.85,marginBottom:8}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div>
                    <div style={{fontWeight:700,fontSize:14}}>{g.concepto}</div>
                    <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>
                      Compra: {g.fecha} · Pagado: {g.fecha_pago||"—"} · {g.forma}
                    </div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontWeight:900,color:VERDE,fontSize:15}}>{fmtMXN(g.monto)}</div>
                    <div style={{fontSize:10,background:VERDE_BG,color:VERDE,borderRadius:6,padding:"2px 6px",marginTop:2}}>✓ pagado</div>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
      </Screen>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: RESUMEN MES
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="resumen"){if(!PUEDE_VER_NUMEROS.includes(usuarioActual))return null;
    const mk=resMK||currentMK;
    // Aplicar todos los filtros
    const listaCompleta=gMes(mk).filter(g=>{
      if(filtroQ!=="todos"&&g.quien!==filtroQ)return false;
      if(resCat!=="todos"&&g.cat!==resCat)return false;
      if(resBuscar&&!norm(g.concepto).includes(norm(resBuscar)))return false;
      if(resDesde&&g.fecha<resDesde)return false;
      if(resHasta&&g.fecha>resHasta)return false;
      return true;
    });
    const tg=listaCompleta.reduce((s,g)=>s+num(g.monto),0);
    // Desglose por método de pago (efectivo vs otros)
    const tgEfectivo=listaCompleta.filter(g=>g.forma==="Efectivo").reduce((s,g)=>s+num(g.monto),0);
    const tgOtros=tg-tgEfectivo;
    // Desglose detallado por forma de pago (para tarjeta/Mercado Pago/etc)
    const porForma={};listaCompleta.forEach(g=>{const k=g.forma||"Sin método";porForma[k]=(porForma[k]||0)+g.monto;});
    // Categorías de la lista filtrada
    const catTot={};listaCompleta.forEach(g=>{catTot[g.cat]=(catTot[g.cat]||0)+g.monto;});
    // Personas de la lista filtrada
    const quien={};listaCompleta.forEach(g=>{const k=g.quien||"Sin asignar";quien[k]=(quien[k]||0)+g.monto;});
    const lista=listaCompleta.sort((a,b)=>b.fecha.localeCompare(a.fecha));
    const ventasMes=ventas.filter(v=>monthKey(v.fecha)===mk);
    const totalVentasMes=ventasMes.reduce((s,v)=>s+num(v.efectivo),0);
    const vTot=ventaMesDe(mk);const ventaTot=vTot.total; // venta completa (o efectivo si aún no hay)
    const credMes=gMes(mk).filter(g=>g.tipo_pago==="credito"&&!g.pagado);
    const totCred=credMes.reduce((s,g)=>s+num(g.monto),0);
    const diasConV=ventasMes.length;
    const diasDelMes=new Date(parseInt(mk.slice(0,4)),parseInt(mk.slice(5,7)),0).getDate();
    // RECOLECCIÓN DEL MES
    const recoleccionesMes=recolecciones.filter(r=>monthKey(r.fecha_recoleccion)===mk);
    const totalRecolectadoMes=recoleccionesMes.reduce((s,r)=>s+num(r.monto_fisico??r.monto_total),0);
    // Pendiente SOLO del mes seleccionado: días con venta del mes que no estén recolectados
    const diasMesConVenta=ventasMes.map(v=>v.fecha);
    const diasMesPendientes=diasMesConVenta.filter(d=>!diasRecolectados.includes(d));
    const pendienteMes=diasMesPendientes.reduce((s,d)=>{const v=ventas.find(v=>v.fecha===d);return s+efectivoEsperado(v);},0);
    // Faltantes del mes (diferencia entre lo que debió recolectarse y lo físico)
    const faltantesMes=recoleccionesMes.reduce((s,r)=>s+num(r.faltante),0);
    // Recolectado por persona en el mes
    const recoPorPersona={};
    recoleccionesMes.forEach(r=>{
      const k=r.quien||"—";
      const m=num(r.monto_fisico!=null?r.monto_fisico:r.monto_total);
      recoPorPersona[k]=(recoPorPersona[k]||0)+m;
    });
    // Top proveedores de la lista filtrada
    const provMap={};listaCompleta.forEach(g=>{const k=g.concepto||"Sin nombre";provMap[k]=(provMap[k]||0)+g.monto;});
    const topProv=Object.entries(provMap).sort((a,b)=>b[1]-a[1]).slice(0,8);
    // ── COMPARACIÓN MES ANTERIOR (para mostrar tendencia ▲▼) ──
    const mkPrev=(()=>{const [y,m]=mk.split("-").map(Number);const d=new Date(y,m-2,1);return monthKey(d.toISOString());})();
    const tgPrev=totG(mkPrev);
    const tvPrev=ventaMesDe(mkPrev).total;
    const diff=(curr,prev)=>{if(!prev)return null;const pct=Math.round(((curr-prev)/prev)*100);return{pct,up:pct>=0};};
    const diffVentas=diff(ventaTot,tvPrev);
    const diffGastos=diff(tg,tgPrev);
    return(
      <Screen title={`Resumen ${monthLabel(mk)}`} onBack={()=>setView("inicio")}
        action={<ExportBtn onClick={()=>exportExcel(gastos,ventas,recolecciones,mk,sucursales,sucursalActiva,cats,mermas)}/>}>

        <PestanasResumen activa="mes" setView={setView}/>
        {/* ═══ HERO: BALANCES + MINI-CARDS ═══ */}
        <div style={{marginBottom:14}}>
          {/* Selector de mes + título */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10,padding:"0 2px"}}>
            <div style={{fontSize:11,color:GRIS_TEXT,fontWeight:800,textTransform:"uppercase",letterSpacing:0.8}}>Balance del mes</div>
            <button onClick={()=>{setShowMonthPicker(true);}}
              style={{background:BLANCO,border:`1.5px solid ${ROSA}33`,borderRadius:10,padding:"6px 12px",color:ROSA,fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              {monthLabel(mk)} ▼
            </button>
          </div>

          {/* Lo que queda del mes y la venta */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
            <div style={{background:ROSA,borderRadius:16,padding:"14px 14px 12px",color:BLANCO}}>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.85)",fontWeight:700,marginBottom:4}}>Queda del mes</div>
              <div style={{fontFamily:LILITA,fontSize:24,lineHeight:1.1}}>{fmtMXN(ventaTot-tg)}</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.8)",marginTop:4}}>{vTot.pos?`Venta total − todos los gastos${ventaTot>0?` · ${Math.round((ventaTot-tg)/ventaTot*100)}%`:""}`:"Solo efectivo − todos los gastos"}</div>
            </div>
            {vTot.pos
              ?<div style={{background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:16,padding:"14px 14px 12px"}}>
                 <div style={{fontSize:11,color:GRIS_MED,fontWeight:700,marginBottom:4}}>Venta total</div>
                 <div style={{fontFamily:LILITA,fontSize:24,lineHeight:1.1,color:ROSA_DARK}}>{fmtMXN(ventaTot)}</div>
                 <div style={{fontSize:11,color:GRIS_MED,marginTop:4}}>Punto de venta · {vTot.dias} días · con IVA</div>
               </div>
              :<div style={{background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:16,padding:"14px 14px 12px"}}>
                 <div style={{fontSize:11,color:GRIS_MED,fontWeight:700,marginBottom:4}}>En caja</div>
                 <div style={{fontFamily:LILITA,fontSize:24,lineHeight:1.1,color:ROSA_DARK}}>{fmtMXN(totalVentasMes-tgEfectivo)}</div>
                 <div style={{fontSize:11,color:GRIS_MED,marginTop:4}}>Efectivo − gastos en efectivo. Este mes no tiene venta completa.</div>
               </div>}
          </div>

          {/* Cuatro mini-cards: Ventas, Efectivo, Otros, Recolectado */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <div style={{background:BLANCO,borderRadius:12,padding:"10px 12px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderLeft:`3px solid ${VERDE}`}}>
              <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:800,textTransform:"uppercase",letterSpacing:0.4}}>Efectivo que entró</div>
              <div style={{fontSize:16,fontWeight:900,color:VERDE,marginTop:2}}>{fmtMXN(totalVentasMes)}</div>
            </div>
            <div style={{background:BLANCO,borderRadius:12,padding:"10px 12px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderLeft:`3px solid ${AZUL}`}}>
              <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:800,textTransform:"uppercase",letterSpacing:0.4}}>Recolectado</div>
              <div style={{fontSize:16,fontWeight:900,color:AZUL,marginTop:2}}>{fmtMXN(totalRecolectadoMes)}</div>
            </div>
            <div style={{background:BLANCO,borderRadius:12,padding:"10px 12px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderLeft:`3px solid ${ROSA}`}}>
              <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:800,textTransform:"uppercase",letterSpacing:0.4}}>Gastos efectivo</div>
              <div style={{fontSize:16,fontWeight:900,color:ROSA,marginTop:2}}>{fmtMXN(tgEfectivo)}</div>
            </div>
            <div style={{background:BLANCO,borderRadius:12,padding:"10px 12px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderLeft:`3px solid #672626`}}>
              <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:800,textTransform:"uppercase",letterSpacing:0.4}}>Gastos otros</div>
              <div style={{fontSize:16,fontWeight:900,color:"#672626",marginTop:2}}>{fmtMXN(tgOtros)}</div>
            </div>
          </div>
        </div>

        {/* ═══ MODAL SELECTOR DE MES ═══ */}
        {showMonthPicker&&(
          <div onClick={()=>setShowMonthPicker(false)}
            style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",padding:24}}>
            <div onClick={e=>e.stopPropagation()}
              style={{background:BLANCO,borderRadius:20,padding:"20px",width:"100%",maxWidth:340,maxHeight:"70vh",overflowY:"auto"}}>
              <div style={{fontSize:16,fontWeight:900,color:GRIS_DARK,marginBottom:14}}>Selecciona el mes</div>
              {months.map(m=>{
                const tgM=totG(m);
                return(
                  <button key={m} onClick={()=>{setResMK(m===currentMK?null:m);setShowMonthPicker(false);}}
                    style={{display:"flex",justifyContent:"space-between",alignItems:"center",width:"100%",padding:"12px 14px",borderRadius:12,border:mk===m?`2px solid ${ROSA}`:"1.5px solid #F3D9DF",background:mk===m?ROSA_BG:BLANCO,marginBottom:8,cursor:"pointer",fontFamily:"inherit"}}>
                    <span style={{fontWeight:800,fontSize:14,color:mk===m?ROSA:GRIS_DARK}}>{monthLabel(m)}</span>
                    <span style={{fontSize:12,color:GRIS_TEXT,fontWeight:700}}>{fmtMXN(tgM)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ BARRA DE TABS ═══ */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6,marginBottom:14,background:GRIS_LIGHT,padding:4,borderRadius:12}}>
          {[
            {id:"resumen",icon:"",label:"Resumen"},
            {id:"gastos",icon:"",label:`Gastos ${lista.length>0?`(${lista.length})`:""}`},
            {id:"recolecciones",icon:"",label:"Cobranza"},
          ].map(t=>(
            <button key={t.id} onClick={()=>setResTab(t.id)}
              style={{
                padding:"10px 4px",borderRadius:9,border:"none",cursor:"pointer",fontFamily:"inherit",
                background:resTab===t.id?BLANCO:"transparent",
                boxShadow:resTab===t.id?"0 2px 6px rgba(0,0,0,0.08)":"none",
                color:resTab===t.id?ROSA:GRIS_MED,
                fontSize:11,fontWeight:800,transition:"all 0.15s",
                display:"flex",flexDirection:"column",alignItems:"center",gap:2
              }}>
              <span style={{fontSize:16}}>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* ═══════════════════════════════════════════════════ */}
        {/* TAB 1: RESUMEN — vista de un vistazo */}
        {/* ═══════════════════════════════════════════════════ */}
        {resTab==="resumen"&&(
          <>
            {/* Alertas rápidas */}
            {totCred>0&&<button onClick={()=>setView("creditos")} style={{...S.alertaBanner,marginBottom:8,width:"100%",border:`1px solid ${AMBAR}`,cursor:"pointer",fontFamily:"inherit",textAlign:"left"}}>
              <strong>{fmtMXN(totCred)}</strong> en créditos pendientes →
            </button>}
            {pendienteMes>0&&<div style={{...S.alertaBanner,background:VERDE_BG,color:VERDE,border:`1px solid ${VERDE}`,marginBottom:8}}>
              <strong>{fmtMXN(pendienteMes)}</strong> de efectivo sin recolectar ({diasMesPendientes.length} días)
            </div>}
            {faltantesMes>0&&<div style={{...S.alertaBanner,background:"#FDEEF1",color:"#A6182E",border:"1px solid #EAC6CE",marginBottom:8}}>
              <strong>{fmtMXN(faltantesMes)}</strong> en faltantes este mes
            </div>}

            {/* Comparación con mes anterior */}
            {tvPrev>0&&(
              <>
                <ST>Este mes vs anterior</ST>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
                  <div style={{background:BLANCO,borderRadius:12,padding:"12px 14px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderTop:`3px solid ${VERDE}`}}>
                    <div style={{fontSize:10,color:VERDE,fontWeight:800,marginBottom:4}}>VENTAS</div>
                    <div style={{fontSize:17,fontWeight:900,color:VERDE}}>{fmtMXN(ventaTot)}</div>
                    <div style={{fontSize:10,color:GRIS_TEXT,marginTop:2}}>{fmtMXN(tvPrev)} mes pasado</div>
                    {diffVentas&&<div style={{fontSize:11,fontWeight:800,color:diffVentas.up?VERDE:"#A6182E",marginTop:2}}>{diffVentas.up?"▲":"▼"} {Math.abs(diffVentas.pct)}%</div>}
                  </div>
                  <div style={{background:BLANCO,borderRadius:12,padding:"12px 14px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderTop:`3px solid ${ROSA}`}}>
                    <div style={{fontSize:10,color:ROSA,fontWeight:800,marginBottom:4}}>GASTOS</div>
                    <div style={{fontSize:17,fontWeight:900,color:ROSA}}>{fmtMXN(tg)}</div>
                    <div style={{fontSize:10,color:GRIS_TEXT,marginTop:2}}>{fmtMXN(tgPrev)} mes pasado</div>
                    {diffGastos&&<div style={{fontSize:11,fontWeight:800,color:diffGastos.up?"#A6182E":VERDE,marginTop:2}}>{diffGastos.up?"▲":"▼"} {Math.abs(diffGastos.pct)}%</div>}
                  </div>
                </div>
              </>
            )}

            {/* Top 3 categorías del mes */}
            {Object.keys(catTot).length>0&&(
              <>
                <ST>Top categorías de gasto</ST>
                <div style={{background:BLANCO,borderRadius:14,padding:"14px",marginBottom:16,boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                  {cats.filter(c=>catTot[c.id]).sort((a,b)=>(catTot[b.id]||0)-(catTot[a.id]||0)).slice(0,3).map((c,i)=>{
                    const pct=tg?Math.round((catTot[c.id]/tg)*100):0;
                    return(
                      <div key={c.id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:i<2?12:0}}>
                        <div style={{width:24,height:24,borderRadius:"50%",background:c.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900,color:BLANCO,flexShrink:0}}>{i+1}</div>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:4}}>
                            <span style={{color:GRIS_DARK,fontWeight:700}}>{c.emoji} {c.label}</span>
                            <span style={{color:c.color,fontWeight:900}}>{fmtMXN(catTot[c.id])}</span>
                          </div>
                          <div style={{height:5,background:"#F3D9DF",borderRadius:3,overflow:"hidden"}}>
                            <div style={{height:"100%",width:`${pct}%`,background:c.color,borderRadius:3}}/>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* ── COMPARACIÓN ENTRE SUCURSALES (solo viendo "Todas" y con ≥2 sucursales) ── */}
            {sucursalActiva==null&&sucursales.length>=2&&(()=>{
              // Calcular por cada sucursal: gastos, ventas, balance, recolectado, pendiente del mes
              const filas=sucursales.map(s=>{
                const gMesS=gastos.filter(g=>g.sucursal_id===s.id&&monthKey(g.fecha)===mk);
                const vMesS=ventas.filter(v=>v.sucursal_id===s.id&&monthKey(v.fecha)===mk);
                const rMesS=recolecciones.filter(r=>r.sucursal_id===s.id&&monthKey(r.fecha_recoleccion)===mk);
                const gt=gMesS.reduce((a,g)=>a+num(g.monto),0);
                const vt=ventaMesDe(mk,s.id).total;
                const rt=rMesS.reduce((a,r)=>a+num(r.monto_fisico??r.monto_total),0);
                const ge=gMesS.filter(g=>g.forma==="Efectivo").reduce((a,g)=>a+num(g.monto),0);
                // Pendiente: días con venta en esta sucursal cuya (fecha,suc) no esté cubierta por una reco de la misma suc
                const recosSucCubre=recolecciones.filter(r=>r.sucursal_id===s.id).flatMap(r=>r.fechas_cubiertas||[]);
                const pend=vMesS.filter(v=>!recosSucCubre.includes(v.fecha)).reduce((a,v)=>a+efectivoEsperado(v),0);
                const mt=mermas.filter(m=>m.sucursal_id===s.id&&monthKey(m.fecha)===mk).reduce((a,m)=>a+num(m.monto),0);
                return{s,gt,vt,rt,ge,mt,balance:vt-gt,balanceEf:vt-ge,pend};
              }).filter(f=>f.gt>0||f.vt>0||f.rt>0); // ocultar sucursales sin movimiento
              if(filas.length<2)return null;
              const maxGT=Math.max(...filas.map(f=>f.gt),1);
              const maxVT=Math.max(...filas.map(f=>f.vt),1);
              return(
                <>
                  <ST>Comparativa entre sucursales</ST>
                  <div style={{background:BLANCO,borderRadius:14,padding:"14px",marginBottom:16,boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                    {filas.map((f,i)=>(
                      <div key={f.s.id} style={{paddingBottom:i<filas.length-1?12:0,marginBottom:i<filas.length-1?12:0,borderBottom:i<filas.length-1?"1px solid #F3D9DF":"none"}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                          <button onClick={()=>setSucursalActiva(f.s.id)}
                            style={{display:"flex",alignItems:"center",gap:6,background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",padding:0}}>
                            <span style={{fontSize:18}}>{f.s.emoji}</span>
                            <span style={{fontSize:14,fontWeight:900,color:f.s.color||GRIS_DARK}}>{f.s.nombre}</span>
                            <span style={{fontSize:10,color:GRIS_TEXT,marginLeft:4}}>ver →</span>
                          </button>
                          <div style={{fontSize:14,fontWeight:900,color:f.balance>=0?VERDE:"#A6182E"}}>{f.balance>=0?"+":""}{fmtMXN(f.balance)}</div>
                        </div>
                        {/* Barra ventas */}
                        <div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:3}}>
                          <span style={{color:VERDE,fontWeight:700}}>Ventas</span>
                          <span style={{color:VERDE,fontWeight:800}}>{fmtMXN(f.vt)}</span>
                        </div>
                        <div style={{height:5,background:"#F3D9DF",borderRadius:3,overflow:"hidden",marginBottom:6}}>
                          <div style={{height:"100%",width:`${Math.round((f.vt/maxVT)*100)}%`,background:VERDE,borderRadius:3}}/>
                        </div>
                        {/* Barra gastos */}
                        <div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:3}}>
                          <span style={{color:ROSA,fontWeight:700}}>Gastos</span>
                          <span style={{color:ROSA,fontWeight:800}}>{fmtMXN(f.gt)}</span>
                        </div>
                        <div style={{height:5,background:"#F3D9DF",borderRadius:3,overflow:"hidden",marginBottom:6}}>
                          <div style={{height:"100%",width:`${Math.round((f.gt/maxGT)*100)}%`,background:ROSA,borderRadius:3}}/>
                        </div>
                        {/* Mini KPIs */}
                        <div style={{display:"flex",gap:8,marginTop:6,fontSize:10,color:GRIS_TEXT}}>
                          <span>Recolectado: <strong style={{color:AZUL}}>{fmtMXN(f.rt)}</strong></span>
                          {f.pend>0&&<span>Pendiente: <strong style={{color:AMBAR}}>{fmtMXN(f.pend)}</strong></span>}
                          {f.mt>0&&<span>Merma: <strong style={{color:ROSA_DARK}}>{fmtMXN(+f.mt.toFixed(0))}</strong></span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}

            {/* ── MERMA DEL MES ── */}
            {(()=>{
              const mMes=filtroSuc(mermas).filter(m=>monthKey(m.fecha)===mk);
              if(mMes.length===0)return null;
              const tM=mMes.reduce((a,m)=>a+num(m.monto),0);
              const kgTirados=mMes.filter(m=>m.insumo==="Fresa").reduce((a,m)=>a+num(m.kg),0);
              const kgComprados=gMes(mk).filter(g=>num(g.kg)>0).reduce((a,g)=>a+num(g.kg),0);
              const pctFresa=kgComprados?(kgTirados/kgComprados)*100:null;
              const sinValor=mMes.filter(m=>m.monto==null).length;
              const porSucM={};mMes.forEach(m=>{porSucM[m.sucursal_id]=(porSucM[m.sucursal_id]||0)+num(m.monto);});
              const filasS=Object.entries(porSucM).map(([id,v])=>({id:Number(id),v})).sort((a,b)=>b.v-a.v);
              const maxS=Math.max(...filasS.map(f=>f.v),1);
              const porIns={};mMes.forEach(m=>{porIns[m.insumo]=(porIns[m.insumo]||0)+num(m.monto);});
              const topIns=Object.entries(porIns).sort((a,b)=>b[1]-a[1]).slice(0,4);
              const porMot={};mMes.forEach(m=>{const k=m.motivo||"Sin motivo";porMot[k]=(porMot[k]||0)+1;});
              const topMot=Object.entries(porMot).sort((a,b)=>b[1]-a[1]).slice(0,3);
              return(
                <>
                  <ST>Merma del mes</ST>
                  <div style={{background:BLANCO,borderRadius:14,padding:"14px",marginBottom:16,boxShadow:"0 2px 8px rgba(0,0,0,0.05)",borderTop:`3px solid ${ROSA}`}}>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
                      <div>
                        <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:800}}>VALOR TIRADO</div>
                        <div style={{fontSize:20,fontWeight:900,color:ROSA_DARK}}>{fmtMXN(+tM.toFixed(0))}</div>
                        <div style={{fontSize:10,color:GRIS_TEXT}}>{mMes.length} registros</div>
                      </div>
                      <div>
                        <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:800}}>FRESA TIRADA</div>
                        <div style={{fontSize:20,fontWeight:900,color:GRIS_DARK}}>{+kgTirados.toFixed(1)} kg</div>
                        <div style={{fontSize:10,color:GRIS_TEXT}}>{pctFresa!=null?`${pctFresa.toFixed(1)}% de ${+kgComprados.toFixed(0)} kg comprados`:"sin compras registradas"}</div>
                      </div>
                    </div>
                    {sucursalActiva==null&&filasS.length>1&&filasS.map(f=>(
                      <div key={f.id} style={{marginBottom:8}}>
                        <div style={{display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:3}}>
                          <span style={{fontWeight:700,color:GRIS_DARK}}>{sucEmoji(f.id)} {sucName(f.id)}</span>
                          <span style={{fontWeight:800,color:ROSA}}>{fmtMXN(+f.v.toFixed(0))}</span>
                        </div>
                        <div style={{height:5,background:"#F3D9DF",borderRadius:3,overflow:"hidden"}}>
                          <div style={{height:"100%",width:`${Math.round((f.v/maxS)*100)}%`,background:ROSA,borderRadius:3}}/>
                        </div>
                      </div>
                    ))}
                    <div style={{fontSize:11,color:GRIS_MED,marginTop:8,lineHeight:1.5}}>
                      <div><strong>Qué se tira:</strong> {topIns.map(([k,v])=>`${k} ${fmtMXN(+v.toFixed(0))}`).join(" · ")}</div>
                      <div><strong>Por qué:</strong> {topMot.map(([k,v])=>`${k} (${v})`).join(" · ")}</div>
                      {sinValor>0&&<div style={{color:GRIS_TEXT}}>{sinValor} registro{sinValor!==1?"s":""} sin valor en pesos (insumo sin costo)</div>}
                      <div style={{color:GRIS_TEXT,marginTop:4}}>Informativo: no se suma a gastos porque ya está en la compra.</div>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Acceso rápido a tabs */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:8}}>
              <button onClick={()=>setResTab("gastos")}
                style={{background:BLANCO,border:"none",borderRadius:14,padding:"14px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",cursor:"pointer",fontFamily:"inherit",textAlign:"left",borderLeft:`3px solid ${ROSA}`}}>
                <div style={{fontSize:11,color:GRIS_TEXT,fontWeight:800,textTransform:"uppercase",letterSpacing:0.4}}>Ver gastos</div>
                <div style={{fontSize:15,fontWeight:900,color:ROSA,marginTop:4}}>{listaCompleta.length} este mes</div>
                <div style={{fontSize:10,color:GRIS_TEXT,marginTop:2}}>Toca para detalle →</div>
              </button>
              <button onClick={()=>setResTab("recolecciones")}
                style={{background:BLANCO,border:"none",borderRadius:14,padding:"14px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)",cursor:"pointer",fontFamily:"inherit",textAlign:"left",borderLeft:`3px solid ${AZUL}`}}>
                <div style={{fontSize:11,color:GRIS_TEXT,fontWeight:800,textTransform:"uppercase",letterSpacing:0.4}}>Cobranza</div>
                <div style={{fontSize:15,fontWeight:900,color:AZUL,marginTop:4}}>{recoleccionesMes.length} recolecciones</div>
                <div style={{fontSize:10,color:GRIS_TEXT,marginTop:2}}>Toca para detalle →</div>
              </button>
            </div>
          </>
        )}

        {/* ═══════════════════════════════════════════════════ */}
        {/* TAB 2: GASTOS — todo lo de gastos en un solo lugar */}
        {/* ═══════════════════════════════════════════════════ */}
        {resTab==="gastos"&&(
          <>
            {/* Desglose por método de pago */}
            {tg>0&&(
              <>
                <ST>Por método de pago</ST>
                <div style={{background:BLANCO,borderRadius:14,padding:"14px",marginBottom:14,boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                  {Object.entries(porForma).sort((a,b)=>b[1]-a[1]).map(([forma,monto])=>{
                    const pct=tg?Math.round((monto/tg)*100):0;
                    const esEfectivo=forma==="Efectivo";
                    const color=esEfectivo?VERDE:AZUL;
                    const emoji="";
                    return(
                      <div key={forma} style={{marginBottom:10}}>
                        <div style={{display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:4}}>
                          <span style={{color:GRIS_DARK,fontWeight:700}}>{emoji} {forma}</span>
                          <span style={{color,fontWeight:800}}>{fmtMXN(monto)} <span style={{color:GRIS_TEXT,fontWeight:600,fontSize:11}}>({pct}%)</span></span>
                        </div>
                        <div style={{height:5,background:"#F3D9DF",borderRadius:3,overflow:"hidden"}}>
                          <div style={{height:"100%",width:`${pct}%`,background:color,borderRadius:3}}/>
                        </div>
                      </div>
                    );
                  })}
                  <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:GRIS_TEXT,marginTop:8,paddingTop:10,borderTop:"1px solid #F3D9DF"}}>
                    <span>Efectivo: <strong style={{color:VERDE}}>{fmtMXN(tgEfectivo)}</strong></span>
                    <span>Otros: <strong style={{color:AZUL}}>{fmtMXN(tgOtros)}</strong></span>
                  </div>
                </div>
              </>
            )}

            {/* Filtros */}
            <ST>Filtrar</ST>
            <div style={{position:"relative",marginBottom:10}}>
              <input value={resBuscar} onChange={e=>setResBuscar(e.target.value)}
                placeholder="Buscar proveedor o concepto..."
                style={{...S.input,paddingRight:resBuscar?40:14}}/>
              {resBuscar&&(
                <button onClick={()=>setResBuscar("")}
                  style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",fontSize:18,color:GRIS_MED,cursor:"pointer"}}>×</button>
              )}
            </div>

            {/* Filtro categoría */}
            <div style={{fontSize:11,color:GRIS_TEXT,fontWeight:800,marginBottom:6,textTransform:"uppercase",letterSpacing:0.4}}>Categoría</div>
            <div style={{...S.chipRow,marginBottom:12,overflowX:"auto",flexWrap:"nowrap",paddingBottom:4}}>
              <Chip active={resCat==="todos"} color={GRIS_MED} onClick={()=>setResCat("todos")}>Todas</Chip>
              {cats.filter(c=>catTot[c.id]).sort((a,b)=>(catTot[b.id]||0)-(catTot[a.id]||0)).map(c=>(
                <Chip key={c.id} active={resCat===c.id} color={c.color} onClick={()=>setResCat(resCat===c.id?"todos":c.id)}>
                  {c.emoji} {c.label} · {fmtMXN(catTot[c.id])}
                </Chip>
              ))}
            </div>

            {/* Filtro persona */}
            <div style={{fontSize:11,color:GRIS_TEXT,fontWeight:800,marginBottom:6,textTransform:"uppercase",letterSpacing:0.4}}>Persona</div>
            <div style={{...S.chipRow,marginBottom:12}}>
              <Chip active={filtroQ==="todos"} color={GRIS_MED} onClick={()=>setFiltroQ("todos")}>Todos</Chip>
              {Object.entries(quien).sort((a,b)=>b[1]-a[1]).map(([nombre,monto])=>(
                <Chip key={nombre} active={filtroQ===nombre} color={ROSA} onClick={()=>setFiltroQ(filtroQ===nombre?"todos":nombre)}>
                  {nombre} · {fmtMXN(monto)}
                </Chip>
              ))}
            </div>

            {/* Filtro fechas colapsable */}
            <button onClick={()=>setResFiltrosOpen(!resFiltrosOpen)}
              style={{width:"100%",marginBottom:resFiltrosOpen?0:14,background:GRIS_LIGHT,border:"none",borderRadius:resFiltrosOpen?"10px 10px 0 0":10,padding:"8px 14px",fontSize:11,fontWeight:800,color:GRIS_MED,cursor:"pointer",fontFamily:"inherit",textTransform:"uppercase",letterSpacing:0.4,textAlign:"left"}}>
              Rango de fechas {resFiltrosOpen?"▲":"▼"}
              {(resDesde||resHasta)&&<span style={{marginLeft:8,fontSize:10,color:ROSA}}>● activo</span>}
            </button>
            {resFiltrosOpen&&(
              <div style={{marginBottom:14,background:GRIS_LIGHT,borderRadius:"0 0 10px 10px",padding:"4px 14px 12px"}}>
                <div style={{display:"flex",gap:8,marginTop:8}}>
                  <div style={{flex:1}}>
                    <FL>Desde</FL>
                    <input type="date" value={resDesde} onChange={e=>setResDesde(e.target.value)} style={S.input}/>
                  </div>
                  <div style={{flex:1}}>
                    <FL>Hasta</FL>
                    <input type="date" value={resHasta} onChange={e=>setResHasta(e.target.value)} style={S.input}/>
                  </div>
                </div>
              </div>
            )}

            {/* Indicador filtros activos */}
            {(resCat!=="todos"||filtroQ!=="todos"||resBuscar||resDesde||resHasta)&&(
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",background:ROSA_BG,padding:"10px 14px",borderRadius:12,marginBottom:14,border:`1px solid ${ROSA}33`}}>
                <div style={{fontSize:12,color:ROSA,fontWeight:800}}>
                  {lista.length}/{gMes(mk).length} · <strong>{fmtMXN(tg)}</strong>
                </div>
                <button onClick={()=>{setResCat("todos");setFiltroQ("todos");setResBuscar("");setResDesde("");setResHasta("");}}
                  style={{background:"none",border:"none",color:ROSA,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                  ✕ Limpiar
                </button>
              </div>
            )}

            {/* Lista de gastos */}
            <ST>Gastos {lista.length>0?`(${lista.length})`:""}</ST>
            {lista.length===0?<Empty>Sin gastos con esos filtros</Empty>:lista.map(g=><GastoRow key={g.id} g={g} onDelete={deleteGasto} onEdit={startEdit} inusual={esInusual(g.cat,g.monto)} canEdit={usuarioActual==="Andres"||usuarioActual==="José Luis"||(usuarioActual!=="Apolo"&&g.quien===usuarioActual)} sucursalLabel={mkSucLabel(g.sucursal_id)} cats={cats}/>)}
          </>
        )}

        {/* ═══════════════════════════════════════════════════ */}
        {/* TAB 3: RECOLECCIONES — toda la cobranza */}
        {/* ═══════════════════════════════════════════════════ */}
        {resTab==="recolecciones"&&(
          <>
            {/* Resumen recolectado */}
            <div style={{background:BLANCO,borderRadius:14,padding:"14px",marginBottom:14,boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
              <div style={{display:"flex",justifyContent:"space-between",paddingBottom:10,marginBottom:10,borderBottom:"1px solid #F3D9DF"}}>
                <div>
                  <div style={{fontSize:11,color:GRIS_TEXT,fontWeight:700,marginBottom:2}}>EFECTIVO RECOLECTADO</div>
                  <div style={{fontSize:24,fontWeight:900,color:VERDE}}>{fmtMXN(totalRecolectadoMes)}</div>
                  <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>{recoleccionesMes.length} recolección{recoleccionesMes.length!==1?"es":""}</div>
                </div>
                {faltantesMes>0&&(
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:11,color:"#A6182E",fontWeight:700,marginBottom:2}}>FALTANTES</div>
                    <div style={{fontSize:18,fontWeight:900,color:"#A6182E"}}>{fmtMXN(faltantesMes)}</div>
                  </div>
                )}
              </div>
              {Object.entries(recoPorPersona).sort((a,b)=>b[1]-a[1]).map(([nombre,monto])=>{
                const pct=totalRecolectadoMes?Math.round((monto/totalRecolectadoMes)*100):0;
                return(
                  <div key={nombre} style={{marginBottom:8}}>
                    <div style={{display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:3}}>
                      <span style={{color:GRIS_DARK,fontWeight:700}}>{nombre==="Apolo"?"":""}{nombre}</span>
                      <span style={{color:VERDE,fontWeight:800}}>{fmtMXN(monto)} <span style={{color:GRIS_TEXT,fontWeight:600,fontSize:11}}>({pct}%)</span></span>
                    </div>
                    <div style={{height:5,background:"#F3D9DF",borderRadius:3,overflow:"hidden"}}>
                      <div style={{height:"100%",width:`${pct}%`,background:VERDE,borderRadius:3}}/>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pendiente de recolectar */}
            {diasMesPendientes.length>0&&(
              <div style={{background:VERDE_BG,border:`1px solid ${VERDE}`,borderRadius:12,padding:"12px 14px",marginBottom:14}}>
                <div style={{fontSize:11,color:VERDE,fontWeight:800,textTransform:"uppercase",letterSpacing:0.4}}>Pendiente de recolectar</div>
                <div style={{fontSize:20,fontWeight:900,color:VERDE,marginTop:4}}>{fmtMXN(pendienteMes)}</div>
                <div style={{fontSize:11,color:VERDE,marginTop:2}}>{diasMesPendientes.length} día{diasMesPendientes.length!==1?"s":""} sin recolectar</div>
              </div>
            )}

            {/* Notas de ventas */}
            {ventasMes.filter(v=>v.nota).length>0&&(
              <>
                <ST>Notas de ventas</ST>
                {ventasMes.filter(v=>v.nota).map(v=>(
                  <div key={v.id} style={{background:BLANCO,borderRadius:12,padding:"10px 14px",marginBottom:8,boxShadow:"0 2px 6px rgba(0,0,0,0.04)",borderLeft:`3px solid ${VERDE}`}}>
                    <div style={{fontSize:11,color:GRIS_TEXT,marginBottom:3}}>{v.fecha} · {v.quien||"—"} · {fmtMXN(v.efectivo)}</div>
                    <div style={{fontSize:13,color:GRIS_DARK,fontStyle:"italic"}}>{v.nota}</div>
                  </div>
                ))}
              </>
            )}

            {/* Lista de recolecciones del mes */}
            {recoleccionesMes.length>0&&(
              <>
                <ST>Recolecciones del mes</ST>
                {recoleccionesMes.sort((a,b)=>b.fecha_recoleccion.localeCompare(a.fecha_recoleccion)).map(r=>{
                  const sl=mkSucLabel(r.sucursal_id);
                  return(
                  <button key={r.id} onClick={()=>{setSelRec(r);setView("detalle-recoleccion");}}
                    style={{display:"block",width:"100%",textAlign:"left",background:BLANCO,borderRadius:12,padding:"12px 14px",marginBottom:8,boxShadow:"0 2px 6px rgba(0,0,0,0.04)",border:"none",cursor:"pointer",fontFamily:"inherit"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                      <div>
                        <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                          <div style={{fontSize:13,fontWeight:800,color:GRIS_DARK}}>{r.fecha_recoleccion} · {r.quien}</div>
                          {sl&&<span style={{fontSize:10,background:sl.bg,color:sl.color,borderRadius:6,padding:"1px 6px",fontWeight:700}}>{sl.emoji} {sl.nombre}</span>}
                        </div>
                        <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>{(r.fechas_cubiertas||[]).length} día{(r.fechas_cubiertas||[]).length!==1?"s":""} cubierto{(r.fechas_cubiertas||[]).length!==1?"s":""}</div>
                      </div>
                      <div style={{textAlign:"right"}}>
                        <div style={{fontSize:15,fontWeight:900,color:VERDE}}>{fmtMXN(r.monto_fisico??r.monto_total)}</div>
                        {num(r.faltante)>0&&<div style={{fontSize:11,color:"#A6182E",fontWeight:700}}>−{fmtMXN(r.faltante)}</div>}
                      </div>
                    </div>
                  </button>
                  );
                })}
              </>
            )}

            {recoleccionesMes.length===0&&<Empty>Sin recolecciones este mes</Empty>}
          </>
        )}
      </Screen>
    );
  }


  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: HISTORIAL
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="historial"){if(!PUEDE_VER_NUMEROS.includes(usuarioActual))return null; return(
    <Screen title="Historial" onBack={()=>setView("inicio")}
      action={<ExportBtn label="Todo" onClick={()=>exportExcel(gastos,ventas,recolecciones,null,sucursales,sucursalActiva,cats,mermas)}/>}>
      {months.length===0?<Empty>Sin registros</Empty>:months.map(mk=>(
        <button key={mk} onClick={()=>{setSelMonth(mk);setView("detalle");}} style={S.monthCard}>
          <div>
            <div style={{fontWeight:800,fontSize:16,color:GRIS_DARK}}>{monthLabel(mk)}</div>
            <div style={{fontSize:12,color:GRIS_TEXT,marginTop:3}}>{gMes(mk).length} gastos</div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{fontWeight:900,fontSize:20,color:ROSA}}>{fmtMXN(totG(mk))}</div>
            <div style={{fontSize:11,color:"#C58E99",marginTop:2}}>ver →</div>
          </div>
        </button>
      ))}
    </Screen>
  );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: DETALLE MES
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="detalle"&&selMonth){
    const mk=selMonth,tg=totG(mk),catTot=porCat(mk);
    const lista=gMes(mk).sort((a,b)=>b.fecha.localeCompare(a.fecha));
    return(
      <Screen title={monthLabel(mk)} onBack={()=>setView("historial")}
        action={<ExportBtn onClick={()=>exportExcel(gastos,ventas,recolecciones,mk,sucursales,sucursalActiva,cats,mermas)}/>}>
        <div style={S.heroCard}>
          <div style={{fontSize:12,color:"rgba(255,255,255,0.7)",marginBottom:4}}>Total del mes</div>
          <div style={{fontSize:40,fontWeight:900,letterSpacing:-1.5}}>{fmtMXN(tg)}</div>
          <div style={{fontSize:12,color:"rgba(255,255,255,0.65)",marginTop:4}}>{lista.length} registros</div>
        </div>
        <ST>Por categoría</ST>
        {cats.filter(c=>catTot[c.id]).sort((a,b)=>(catTot[b.id]||0)-(catTot[a.id]||0)).map(c=>{
          const pct=tg?Math.round((catTot[c.id]/tg)*100):0;
          return(
            <div key={c.id} style={S.catRow}>
              <div style={{...S.catEmoji,background:c.color+"22",color:c.color}}>{c.emoji}</div>
              <div style={{flex:1}}>
                <div style={{fontWeight:700,fontSize:13}}>{c.label}</div>
                <div style={{height:4,background:"#F3D9DF",borderRadius:2,marginTop:5,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${pct}%`,background:c.color,borderRadius:2}}/>
                </div>
                <div style={{fontSize:10,color:GRIS_TEXT,marginTop:2}}>{pct}%</div>
              </div>
              <div style={{fontWeight:800,color:c.color,fontSize:14,marginLeft:12}}>{fmtMXN(catTot[c.id])}</div>
            </div>
          );
        })}
        <ST>Todos los gastos</ST>
        {lista.map(g=><GastoRow key={g.id} g={g} onDelete={deleteGasto} onEdit={startEdit} inusual={esInusual(g.cat,g.monto)} canEdit={usuarioActual==="Andres"||usuarioActual==="José Luis"||(usuarioActual!=="Apolo"&&g.quien===usuarioActual)} sucursalLabel={mkSucLabel(g.sucursal_id)} cats={cats}/>)}
      </Screen>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: ANALÍTICA / TENDENCIAS
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="analitica"){if(!PUEDE_VER_NUMEROS.includes(usuarioActual))return null;
    // Últimos 6 meses
    const ultimos6=[];
    for(let i=5;i>=0;i--){const d=new Date();d.setMonth(d.getMonth()-i);ultimos6.push(monthKey(d.toISOString()));}
    const dataBarras=ultimos6.map(mk=>({
      mes:monthLabel(mk).slice(0,3),
      gastos:totG(mk),
      ventas:ventaMesDe(mk).total,
      recolectado:recolecciones.filter(r=>monthKey(r.fecha_recoleccion)===mk).reduce((s,r)=>s+num(r.monto_total),0),
    }));
    const maxVal=Math.max(...dataBarras.flatMap(d=>[d.gastos,d.ventas]),1);
    const mk=currentMK;
    const tvM=ventaMesDe(mk).total;
    const efectivoM=ventas.filter(v=>monthKey(v.fecha)===mk).reduce((s,v)=>s+num(v.efectivo),0);
    const tgM=totG(mk);
    const balance=tvM-tgM;
    // Desglose gastos del mes por método (efectivo vs otros)
    const tgEfectivoM=gMes(mk).filter(g=>g.forma==="Efectivo").reduce((s,g)=>s+num(g.monto),0);
    const tgOtrosM=tgM-tgEfectivoM;
    const balanceEfectivo=efectivoM-tgEfectivoM;
    // Dias de venta ultimos 30 dias
    // Venta por día (todas las tiendas del filtro): la completa si existe, si no el efectivo
    const porFecha={};
    const basePos=ventasPosE.filter(v=>sucursalActiva==null||v.sucursal_id===sucursalActiva);
    if(basePos.length>0)basePos.forEach(v=>{porFecha[v.fecha]=(porFecha[v.fecha]||0)+num(v.total);});
    else ventas.forEach(v=>{porFecha[v.fecha]=(porFecha[v.fecha]||0)+num(v.efectivo);});
    const fechasV=Object.keys(porFecha).sort();
    const ult30=fechasV.slice(-30);
    const promedioVenta=ult30.length?ult30.reduce((s,f)=>s+porFecha[f],0)/ult30.length:0;
    // Top 3 proveedores por gasto total
    const gastosPorConcepto={};
    gastos.forEach(g=>{if(!gastosPorConcepto[g.concepto])gastosPorConcepto[g.concepto]=0;gastosPorConcepto[g.concepto]+=g.monto;});
    const topProveedores=Object.entries(gastosPorConcepto).sort((a,b)=>b[1]-a[1]).slice(0,5);
    const totalGastosTodo=gastos.reduce((s,g)=>s+num(g.monto),0);
    // Días de semana con más ventas
    const ventasPorDia={};
    const diasNombres=["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"];
    fechasV.slice(-120).forEach(f=>{const d=new Date(f+"T12:00:00").getDay();if(!ventasPorDia[d])ventasPorDia[d]={total:0,count:0};ventasPorDia[d].total+=porFecha[f];ventasPorDia[d].count++;});
    const avgPorDia=diasNombres.map((_,i)=>ventasPorDia[i]?ventasPorDia[i].total/ventasPorDia[i].count:0);
    const maxAvgDia=Math.max(...avgPorDia,1);

    return(
      <Screen title="Resumen" onBack={()=>setView("inicio")} action={<ExportBtn onClick={()=>exportExcel(gastos,ventas,recolecciones,null,sucursales,sucursalActiva,cats,mermas)} label="Excel"/>}>
        <PestanasResumen activa="tend" setView={setView}/>

        {/* KPIs del mes */}
        <ST>Este mes — {monthLabel(mk)}</ST>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
          {[
            {label:"Venta del mes",val:tvM,color:VERDE},
            {label:"Venta promedio por día",val:Math.round(promedioVenta),color:AZUL},
            {label:"Gastos efectivo",val:tgEfectivoM,color:ROSA},
            {label:"Gastos otros",val:tgOtrosM,color:AZUL},
            {label:"Balance total",val:balance,color:balance>=0?VERDE:"#A6182E"},
            {label:"Balance efectivo",val:balanceEfectivo,color:balanceEfectivo>=0?VERDE:"#A6182E"},
          ].map(k=>(
            <div key={k.label} style={{background:BLANCO,borderRadius:14,padding:"14px 12px",boxShadow:"0 2px 10px rgba(0,0,0,0.06)",borderTop:`3px solid ${k.color}`}}>
              <div style={{fontSize:10,color:k.color,fontWeight:800,marginBottom:6}}>{k.label}</div>
              <div style={{fontSize:19,fontWeight:900,color:k.color}}>{fmtMXN(k.val)}</div>
            </div>
          ))}
        </div>

        {/* Gráfica de barras: Ventas vs Gastos últimos 6 meses */}
        <ST>Ventas vs Gastos — últimos 6 meses</ST>
        <div style={{background:BLANCO,borderRadius:16,padding:"16px 12px 12px",marginBottom:16,boxShadow:"0 2px 10px rgba(0,0,0,0.06)"}}>
          <div style={{display:"flex",gap:12,marginBottom:8}}>
            <div style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:VERDE,fontWeight:700}}><div style={{width:10,height:10,borderRadius:2,background:VERDE}}/> Ventas</div>
            <div style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:ROSA,fontWeight:700}}><div style={{width:10,height:10,borderRadius:2,background:ROSA}}/> Gastos</div>
          </div>
          <div style={{display:"flex",alignItems:"flex-end",gap:6,height:120}}>
            {dataBarras.map((d,i)=>(
              <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
                <div style={{width:"100%",display:"flex",gap:2,alignItems:"flex-end",height:100}}>
                  <div style={{flex:1,background:VERDE,borderRadius:"3px 3px 0 0",height:`${maxVal?Math.round((d.ventas/maxVal)*100):0}%`,minHeight:d.ventas>0?3:0,transition:"height 0.5s"}}/>
                  <div style={{flex:1,background:ROSA,borderRadius:"3px 3px 0 0",height:`${maxVal?Math.round((d.gastos/maxVal)*100):0}%`,minHeight:d.gastos>0?3:0,transition:"height 0.5s"}}/>
                </div>
                <div style={{fontSize:9,color:GRIS_TEXT,fontWeight:700,marginTop:2}}>{d.mes}</div>
              </div>
            ))}
          </div>
          <div style={{display:"flex",justifyContent:"space-between",marginTop:8,paddingTop:8,borderTop:"1px solid #FBF1F3"}}>
            {dataBarras.map((d,i)=>(
              <div key={i} style={{flex:1,textAlign:"center"}}>
                <div style={{fontSize:8,color:d.ventas>=d.gastos?VERDE:"#A6182E",fontWeight:800}}>
                  {d.ventas||d.gastos?`${d.ventas>=d.gastos?"+":"-"}${fmtMXN(Math.abs(d.ventas-d.gastos)).replace("$","").replace(",","k").slice(0,4)}`:"—"}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Promedio de venta por día de semana */}
        <ST>¿Qué días se vende más?</ST>
        <div style={{background:BLANCO,borderRadius:16,padding:"16px 12px 12px",marginBottom:16,boxShadow:"0 2px 10px rgba(0,0,0,0.06)"}}>
          <div style={{display:"flex",alignItems:"flex-end",gap:4,height:80}}>
            {diasNombres.map((dia,i)=>{
              const pct=maxAvgDia?Math.round((avgPorDia[i]/maxAvgDia)*100):0;
              const esMejor=avgPorDia[i]===Math.max(...avgPorDia);
              return(
                <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                  <div style={{width:"100%",background:esMejor?ROSA:"#FD9CB3",borderRadius:"4px 4px 0 0",height:Math.round(pct*0.6),minHeight:avgPorDia[i]>0?4:0}}/>
                  <div style={{fontSize:9,fontWeight:esMejor?900:600,color:esMejor?VERDE:GRIS_TEXT}}>{dia}</div>
                </div>
              );
            })}
          </div>
          <div style={{fontSize:11,color:GRIS_TEXT,marginTop:10,textAlign:"center"}}>
            Promedio de venta por día de la semana (últimos 4 meses)
          </div>
        </div>

        {/* Top proveedores */}
        <ST>Top proveedores / gastos acumulados</ST>
        <div style={{background:BLANCO,borderRadius:16,padding:"14px",marginBottom:16,boxShadow:"0 2px 10px rgba(0,0,0,0.06)"}}>
          {topProveedores.length===0?<Empty>Sin datos</Empty>:topProveedores.map(([nombre,monto],i)=>{
            const pct=totalGastosTodo?Math.round((monto/totalGastosTodo)*100):0;
            const colores=[ROSA,AMBAR,AZUL,VERDE,"#672626"];
            return(
              <div key={nombre} style={{marginBottom:12}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <div style={{fontSize:13,fontWeight:700,color:GRIS_DARK}}>{i+1}. {nombre}</div>
                  <div style={{fontSize:13,fontWeight:900,color:colores[i]}}>{fmtMXN(monto)}</div>
                </div>
                <div style={{height:6,background:"#F3D9DF",borderRadius:3,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${pct}%`,background:colores[i],borderRadius:3,transition:"width 0.5s"}}/>
                </div>
                <div style={{fontSize:10,color:GRIS_TEXT,marginTop:2}}>{pct}% del total</div>
              </div>
            );
          })}
        </div>

        {/* Gráfica de categorías acumuladas (todo el tiempo) */}
        <ST>Distribución de gastos por categoría</ST>
        <div style={{background:BLANCO,borderRadius:16,padding:"14px",marginBottom:16,boxShadow:"0 2px 10px rgba(0,0,0,0.06)"}}>
          {cats.filter(c=>{const tot=gastos.filter(g=>g.cat===c.id).reduce((s,g)=>s+num(g.monto),0);return tot>0;}).sort((a,b)=>{
            const ta=gastos.filter(g=>g.cat===a.id).reduce((s,g)=>s+num(g.monto),0);
            const tb=gastos.filter(g=>g.cat===b.id).reduce((s,g)=>s+num(g.monto),0);
            return tb-ta;
          }).map(c=>{
            const tot=gastos.filter(g=>g.cat===c.id).reduce((s,g)=>s+num(g.monto),0);
            const pct=totalGastosTodo?Math.round((tot/totalGastosTodo)*100):0;
            return(
              <div key={c.id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
                <div style={{width:32,height:32,borderRadius:8,background:c.color+"22",color:c.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>{c.emoji}</div>
                <div style={{flex:1}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                    <span style={{fontSize:12,fontWeight:700}}>{c.label}</span>
                    <span style={{fontSize:12,fontWeight:900,color:c.color}}>{fmtMXN(tot)}</span>
                  </div>
                  <div style={{height:5,background:"#F3D9DF",borderRadius:3,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${pct}%`,background:c.color,borderRadius:3}}/>
                  </div>
                </div>
                <div style={{fontSize:11,fontWeight:700,color:GRIS_TEXT,width:28,textAlign:"right"}}>{pct}%</div>
              </div>
            );
          })}
        </div>

        {/* Reporte para inversores */}
        <ST>Resumen ejecutivo (inversores)</ST>
        <div style={{background:BLANCO,borderRadius:16,padding:"18px",marginBottom:16,boxShadow:"0 2px 10px rgba(0,0,0,0.06)",border:`1.5px solid ${ROSA}22`}}>
          <div style={{fontSize:14,fontWeight:900,color:GRIS_DARK,marginBottom:12}}>Lady Fresa · {monthLabel(mk)}</div>
          {[
            {label:"Ventas efectivo",val:fmtMXN(tvM),color:VERDE},
            {label:"Gastos en efectivo",val:fmtMXN(tgEfectivoM),color:ROSA},
            {label:"Gastos con tarjeta / otros",val:fmtMXN(tgOtrosM),color:AZUL},
            {label:"Total gastos operativos",val:fmtMXN(tgM),color:ROSA},
            {label:"Balance neto (total)",val:fmtMXN(balance),color:balance>=0?VERDE:"#A6182E"},
            {label:"Balance efectivo (caja)",val:fmtMXN(balanceEfectivo),color:balanceEfectivo>=0?VERDE:"#A6182E"},
            {label:"Margen bruto",val:tvM>0?`${Math.round(((tvM-tgM)/tvM)*100)}%`:"—",color:balance>=0?VERDE:"#A6182E"},
            {label:"Efectivo pendiente recolección",val:fmtMXN(montoPendiente),color:AMBAR},
            {label:"Créditos por pagar",val:fmtMXN(creditosPendientes.reduce((s,g)=>s+num(g.monto),0)),color:creditosPendientes.length>0?AMBAR:VERDE},
            {label:"Días con venta registrada",val:`${ventas.filter(v=>monthKey(v.fecha)===mk).length} días`,color:AZUL},
            {label:"Ticket promedio diario",val:fmtMXN(promedioVenta),color:AZUL},
          ].map(r=>(
            <div key={r.label} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:"1px solid #FBF1F3"}}>
              <span style={{fontSize:12,color:GRIS_MED}}>{r.label}</span>
              <span style={{fontSize:13,fontWeight:900,color:r.color}}>{r.val}</span>
            </div>
          ))}
          <div style={{marginTop:12,padding:"10px 12px",background:ROSA_BG,borderRadius:10,fontSize:11,color:GRIS_MED,lineHeight:1.5}}>
            Exporta el Excel para el detalle completo de gastos, ventas y recolecciones con desglose por categoría.
          </div>
        </div>

      </Screen>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: ADMIN DE SUCURSALES (solo Andres / José Luis)
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="admin-sucursales"){
    if(!PUEDE_ADMIN_SUC.includes(usuarioActual))return null;
    return(
      <AdminSucursalesView
        sucursales={sucursales} setView={setView}
        sucursalActiva={sucursalActiva} setSucursalActiva={setSucursalActiva}
        onChange={fetchS} empresaActiva={empresaActiva}
        gastos={gastos} ventas={ventas} recolecciones={recolecciones}/>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: ADMIN DE CATEGORÍAS (solo Andres / José Luis)
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="admin-categorias"){
    if(!PUEDE_ADMIN_CAT.includes(usuarioActual))return null;
    return(
      <AdminCategoriasView
        cats={cats} sucursales={sucursales} setView={setView}
        onChange={fetchC} gastos={gastos}/>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: ADMIN DE TARJETAS (solo Andres / José Luis)
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="inversionistas"){
    if(!PUEDE_VER_NUMEROS.includes(usuarioActual))return null;
    return<InversionistasView sucursalesRaw={sucursalesRaw} ventasRaw={ventasRaw} usuarioActual={usuarioActual} setView={setView}/>;
  }
  if(view==="admin-tarjetas"){
    if(!PUEDE_VER_NUMEROS.includes(usuarioActual))return null;
    return<AdminTarjetasView tarjetas={tarjetas} semanal={semanal} onSave={saveTarjetas} setView={setView}/>;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: MÁS (solo dirección)
  // ══════════════════════════════════════════════════════════════════════════
  if(view==="mas"&&PUEDE_VER_NUMEROS.includes(usuarioActual)){
    const Op=({t,s,onClick,ultima})=>(
      <button onClick={onClick} style={{width:"100%",display:"flex",alignItems:"center",gap:12,background:BLANCO,border:"none",
        borderBottom:ultima?"none":`1px solid ${LINEA}`,padding:"11px 14px",minHeight:56,textAlign:"left",cursor:"pointer",fontFamily:"inherit"}}>
        <span style={{flex:1,minWidth:0}}>
          <span style={{display:"block",fontSize:14.5,fontWeight:700,color:GRIS_DARK}}>{t}</span>
          <span style={{display:"block",fontSize:12.5,color:GRIS_MED}}>{s}</span>
        </span>
        <span aria-hidden="true" style={{fontSize:20,color:"#C58E99"}}>›</span>
      </button>
    );
    const Grupo=({titulo,children})=>(
      <div style={{marginTop:18}}>
        <div style={{fontFamily:LILITA,fontSize:17,color:ROSA_DARK,marginBottom:8}}>{titulo}</div>
        <div style={{background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:16,overflow:"hidden"}}>{children}</div>
      </div>
    );
    return(
      <Screen title="Más" onBack={()=>setView("inicio")}>
        <Grupo titulo="Dinero">
          <Op t="Por pagar y tarjetas" s={`${creditosPendientes.length} crédito${creditosPendientes.length!==1?"s":""} pendiente${creditosPendientes.length!==1?"s":""}`} onClick={()=>setView("creditos")}/>
          <Op t="Resumen y tendencias" s="El mes, venta por tienda, días fuertes, proveedores" onClick={()=>setView("resumen")} ultima={!hayG2}/>
          {hayG2&&<Op t="Groventia Group" s="Inversión, abonos y presupuesto de apertura" onClick={()=>setView("inversionistas")} ultima/>}
        </Grupo>
        <Grupo titulo="Ajustes">
          {PUEDE_ADMIN_CAT.includes(usuarioActual)&&<Op t="Categorías" s={`${cats.filter(c=>c.activa!==false).length} activas`} onClick={()=>setView("admin-categorias")}/>}
          {PUEDE_ADMIN_SUC.includes(usuarioActual)&&<Op t="Tiendas" s={`${sucActivas.length} activas`} onClick={()=>setView("admin-sucursales")}/>}
          <Op t="Tarjetas y pago de fresa" s="Días de corte y día de pago semanal" onClick={()=>setView("admin-tarjetas")} ultima/>
        </Grupo>
        <Grupo titulo="Otros">
          <Op t="Papelera" s="Gastos borrados, se pueden recuperar" onClick={()=>setView("papelera")}/>
          <Op t="Cerrar sesión" s={`Entraste como ${usuarioActual==="Andres"?"Andrés":usuarioActual}`} onClick={salir} ultima/>
        </Grupo>
      </Screen>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA: INICIO
  // ══════════════════════════════════════════════════════════════════════════
  const esDir=PUEDE_VER_NUMEROS.includes(usuarioActual);
  const nombreUsr=usuarioActual==="Andres"?"Andrés":usuarioActual;
  const hoyLargo=new Date(todayISO()+"T12:00:00").toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"long"});
  const porPagar=creditosPendientes.reduce((s,g)=>s+num(g.monto),0);
  const porAprobar=recoleccionesPendientesAprobacion.reduce((s,r)=>s+num(r.monto_total),0);
  const tituloSec={fontFamily:LILITA,fontSize:17,color:ROSA_DARK,marginBottom:8};
  const tarjeta={background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:16,overflow:"hidden"};
  const btnLinea={background:BLANCO,color:ROSA,border:`1.5px solid ${ROSA}`,borderRadius:10,padding:"0 14px",minHeight:44,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit",flexShrink:0};
  const btnLleno={...btnLinea,background:ROSA,color:BLANCO};
  const Casilla=({ok})=>ok
    ?<svg role="img" aria-label="Hecho" width="26" height="26" viewBox="0 0 26 26" style={{flexShrink:0}}><rect x="1" y="1" width="24" height="24" rx="7" fill={ROSA}/><path d="M7 13.5l4 4 8-9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
    :<svg role="img" aria-label="Pendiente" width="26" height="26" viewBox="0 0 26 26" style={{flexShrink:0}}><rect x="1.5" y="1.5" width="23" height="23" rx="7" fill="#fff" stroke="#C58E99" strokeWidth="2"/></svg>;
  const Renglon=({t,s,accion,onClick,lleno,casilla,ultima})=>(
    <div style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",borderBottom:ultima?"none":`1px solid ${LINEA}`}}>
      {casilla!=null&&<Casilla ok={casilla}/>}
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:14.5,fontWeight:700,color:GRIS_DARK}}>{t}</div>
        <div style={{fontSize:12.5,color:GRIS_MED}}>{s}</div>
      </div>
      {accion&&<button onClick={onClick} style={lleno?btnLleno:btnLinea}>{accion}</button>}
    </div>
  );
  // Pendientes de dirección
  const pendDir=[];
  if(esDir){
    if(recoleccionesPendientesAprobacion.length>0)pendDir.push({t:`${recoleccionesPendientesAprobacion.length} recolecci${recoleccionesPendientesAprobacion.length!==1?"ones":"ón"} por aprobar`,s:`${fmtMXN(porAprobar)} · las registró Apolo`,accion:"Revisar",onClick:()=>setView("recoleccion"),lleno:true});
    if(vencidos.length>0)pendDir.push({t:`${vencidos.length} crédito${vencidos.length!==1?"s":""} vencido${vencidos.length!==1?"s":""}`,s:`${fmtMXN(vencidos.reduce((s,g)=>s+num(g.monto),0))} · ya pasó su fecha de pago`,accion:"Pagar",onClick:()=>setView("creditos")});
    else if(creditosPendientes.length>0){
      const prox=creditosPendientes.map(g=>g.fecha_vencimiento).filter(Boolean).sort()[0];
      pendDir.push({t:"Créditos por pagar",s:`${fmtMXN(porPagar)}${prox?` · el próximo vence el ${new Date(prox+"T12:00:00").toLocaleDateString("es-MX",{day:"numeric",month:"short"})}`:""}`,accion:"Ver",onClick:()=>setView("creditos")});
    }
    if(montoPendiente>0)pendDir.push({t:"Efectivo sin recolectar",s:`${fmtMXN(montoPendiente)} · ${diasPendientes.length} día${diasPendientes.length!==1?"s":""}`,accion:"Ver",onClick:()=>setView("recoleccion")});
  }
  // Lista del día de operación
  const hoyD=todayISO(),ayerD=yesterdayISO();
  const fresaHoy=gastosRaw.filter(g=>g.fecha===hoyD&&g.grupo&&String(g.grupo).startsWith("fresa"));
  const tiendasConVenta=[...new Set(ventasRaw.filter(v=>v.fecha>=addDays(hoyD,-14)).map(v=>v.sucursal_id))];
  const ventasAyer=[...new Set(ventasRaw.filter(v=>v.fecha===ayerD).map(v=>v.sucursal_id))];
  const ventaOk=tiendasConVenta.length>0&&tiendasConVenta.every(id=>ventasAyer.includes(id));
  const mermaHoy=mermasRaw.filter(m=>m.fecha===hoyD||m.fecha===ayerD);
  const sinTicket=gastosRaw.filter(g=>g.fecha===hoyD&&g.quien===usuarioActual&&!g.foto&&!g.grupo);
  const tareas=[fresaHoy.length>0,ventaOk,montoPendiente<=0];
  const listos=tareas.filter(Boolean).length;
  return(
    <div style={S.root}>
      <div style={{background:ROSA,padding:"12px 18px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <img src="/logo-blanco.png" alt="Lady Fresa" style={{height:36,width:"auto"}}/>
        <button onClick={()=>{if(esDir)setView("mas");else if(window.confirm("¿Cerrar sesión?"))salir();}}
          style={{background:"rgba(255,255,255,0.14)",color:BLANCO,border:"none",borderRadius:22,padding:"0 14px",minHeight:44,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
          {nombreUsr}
        </button>
      </div>

      {/* ── EMPRESA Y TIENDA ── */}
      <SucursalBar
        sucursales={sucursales} sucursalActiva={sucursalActiva}
        setSucursalActiva={setSucursalActiva}
        puedeAdmin={false} onAdmin={null} onAdminCat={null}
        hayG2={hayG2} empresaActiva={empresaActiva} setEmpresaActiva={setEmpresaActiva}/>

      {esDir?(
        <div style={{padding:"14px 18px 0",display:"flex",flexDirection:"column",gap:12}}>
          <div style={{...tarjeta,borderRadius:18,padding:"16px 18px",display:"flex",justifyContent:"space-between",alignItems:"flex-end"}}>
            <div>
              <div style={{fontSize:12,fontWeight:600,color:GRIS_MED}}>Hoy, {hoyLargo}{sucActivaObj?` · ${sucActivaObj.nombre}`:""}</div>
              <div style={{fontFamily:LILITA,fontSize:40,lineHeight:1.1,color:ROSA_DARK,marginTop:4}}>{fmtMXN(todayTG)}</div>
              <div style={{fontSize:13,color:GRIS_MED}}>{todayG.length===0?"Sin gastos registrados":`${todayG.length} gasto${todayG.length!==1?"s":""} registrado${todayG.length!==1?"s":""}`}</div>
            </div>
            <button onClick={()=>setView("historial")} style={{background:"none",border:"none",color:ROSA,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit",minHeight:44,padding:0}}>Ver todos</button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
            {[{l:"Gastos del mes",v:fmtMXN(totG(currentMK)),go:"resumen"},{l:"Por recolectar",v:fmtMXN(montoPendiente),go:"recoleccion"},{l:"Por pagar",v:fmtMXN(porPagar),go:"creditos"}].map(x=>(
              <button key={x.l} onClick={()=>setView(x.go)} style={{...tarjeta,borderRadius:14,padding:12,textAlign:"left",cursor:"pointer",fontFamily:"inherit"}}>
                <div style={{fontSize:11,fontWeight:600,color:GRIS_MED}}>{x.l}</div>
                <div style={{fontFamily:LILITA,fontSize:18,color:GRIS_DARK,marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{x.v}</div>
              </button>
            ))}
          </div>
          {empresaActiva==="G2"&&(
            <button onClick={()=>setView("inversionistas")} style={{...tarjeta,display:"flex",alignItems:"center",gap:12,padding:"12px 14px",textAlign:"left",cursor:"pointer",fontFamily:"inherit"}}>
              <span style={{flex:1,minWidth:0}}>
                <span style={{display:"block",fontSize:14.5,fontWeight:700,color:GRIS_DARK}}>Inversión de Groventia Group</span>
                <span style={{display:"block",fontSize:12.5,color:GRIS_MED}}>Lo invertido, abonos y presupuesto de apertura. Estas cifras no se mezclan con las otras tiendas.</span>
              </span>
              <span aria-hidden="true" style={{fontSize:20,color:"#C58E99"}}>›</span>
            </button>
          )}
          <div style={{marginTop:6}}>
            <div style={tituloSec}>Te toca a ti</div>
            <div style={tarjeta}>
              {pendDir.length===0
                ?<Renglon t="Todo al día" s="No hay nada esperando tu decisión" casilla={true} ultima/>
                :pendDir.map((x,i)=><Renglon key={x.t} {...x} ultima={i===pendDir.length-1}/>)}
            </div>
          </div>
        </div>
      ):(
        <div style={{padding:"16px 18px 0"}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <img src="/mascota-hola.png" alt="" style={{height:76,width:"auto"}}/>
            <div>
              <div style={{fontFamily:LILITA,fontSize:26,lineHeight:1.1,color:ROSA_DARK}}>Hola, {nombreUsr}</div>
              <div style={{fontSize:13.5,color:GRIS_MED,marginTop:3,textTransform:"capitalize"}}>{hoyLargo}</div>
              <div style={{fontSize:13.5,color:GRIS_MED}}>{listos===tareas.length?"Ya quedó lo de hoy":`Llevas ${listos} de ${tareas.length}`}</div>
            </div>
          </div>
          <div style={{marginTop:16}}>
            <div style={tituloSec}>Tu día</div>
            <div style={tarjeta}>
              <Renglon casilla={fresaHoy.length>0} t="Compra de fresa" s={fresaHoy.length>0?`${fresaHoy.reduce((s,g)=>s+num(g.cajas),0)} cajas registradas hoy`:"Todavía no se registra la de hoy"} accion={fresaHoy.length>0?"Otra":"Registrar"} onClick={()=>setView("fresa")}/>
              <Renglon casilla={ventaOk} t="Venta de ayer" s={ventaOk?"Ya está la de todas las tiendas":`Van ${ventasAyer.filter(id=>tiendasConVenta.includes(id)).length} de ${tiendasConVenta.length} tiendas`} accion={ventaOk?"Ver":"Capturar"} onClick={()=>setView("ventas")}/>
              <Renglon casilla={montoPendiente<=0} t="Recolectar efectivo" s={montoPendiente>0?`${diasPendientes.length} día${diasPendientes.length!==1?"s":""} sin recolectar`:"No hay efectivo pendiente"} accion="Recolectar" onClick={()=>setView("recoleccion")}/>
              <Renglon casilla={mermaHoy.length>0} t="Merma del día" s={mermaHoy.length>0?`${mermaHoy.length} registro${mermaHoy.length!==1?"s":""} entre ayer y hoy`:"Si se tiró algo, anótalo"} accion="Anotar" onClick={()=>setView("merma")} ultima={sinTicket.length===0}/>
              {sinTicket.length>0&&<Renglon casilla={false} t="Tickets sin foto" s={`${sinTicket.length} gasto${sinTicket.length!==1?"s":""} de hoy sin comprobante. Súbelo abajo, en cada gasto.`} ultima/>}
            </div>
          </div>
        </div>
      )}

      <div style={{padding:"16px 18px 0",display:"flex",flexDirection:"column",gap:8}}>
        <button onClick={()=>setView("nuevo")} style={{background:ROSA,color:BLANCO,border:"none",borderRadius:14,minHeight:56,fontSize:16,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Registrar gasto</button>
        {esDir&&(
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
            {[{t:"Compra de fresa",go:"fresa"},{t:"Merma del día",go:"merma"},{t:"Venta del día",go:"ventas"},{t:`Recolectar${montoPendiente>0?` (${diasPendientes.length})`:""}`,go:"recoleccion"}].map(x=>(
              <button key={x.go} onClick={()=>setView(x.go)} style={{background:BLANCO,color:GRIS_DARK,border:`1px solid ${LINEA2}`,borderRadius:12,minHeight:48,fontSize:13.5,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>{x.t}</button>
            ))}
          </div>
        )}
      </div>

      {todayG.length>0&&(
        <div style={{padding:"18px 18px 0"}}>
          <div style={tituloSec}>{esDir?"Lo de hoy":"Lo último que registraste"}</div>
          {todayG.slice(0,esDir?4:60).map(g=><GastoRow key={g.id} g={g} onDelete={deleteGasto} onEdit={startEdit} inusual={esInusual(g.cat,g.monto)} canEdit={usuarioActual==="Andres"||usuarioActual==="José Luis"||(usuarioActual!=="Apolo"&&g.quien===usuarioActual)} canSeeNumbers={PUEDE_VER_NUMEROS.includes(usuarioActual)} sucursalLabel={mkSucLabel(g.sucursal_id)} cats={cats} onTicket={g.quien===usuarioActual&&!g.foto&&!g.grupo?subirTicket:null}/>)}
        </div>
      )}
      <div style={{height:24}}/>

      <nav style={{...S.bottomNav,borderTop:`1px solid ${LINEA}`,boxShadow:"none",padding:"6px 8px 10px",boxSizing:"border-box"}}>
        {(esDir
          ?[{t:"Inicio",on:true},{t:"Movimientos",go:"historial"},{t:"Resumen",go:"resumen"},{t:"Más",go:"mas"}]
          :[{t:"Inicio",on:true},{t:"Recolectar",go:"recoleccion"},{t:"Venta del día",go:"ventas"}]
        ).map(x=>(
          <button key={x.t} onClick={()=>x.go&&setView(x.go)}
            style={{flex:1,background:"none",border:"none",minHeight:48,fontSize:12,fontWeight:x.on?700:600,color:x.on?ROSA:GRIS_MED,cursor:"pointer",fontFamily:"inherit"}}>{x.t}</button>
        ))}
      </nav>
    </div>
  );
}

// ── COMPONENTES MULTI-SUCURSAL ────────────────────────────────────────────────

// Selector horizontal de sucursales para usar en formularios
function SucursalChips({sucursales,value,onChange}){
  if(!sucursales||sucursales.length===0){
    return(
      <div style={{background:"#FDEEF1",borderRadius:12,padding:"10px 14px",fontSize:12,color:"#A6182E",fontWeight:600,marginBottom:4}}>
        No hay sucursales configuradas. Pídele a un admin que cree alguna desde el botón "Sucursales" de la pantalla de inicio.
      </div>
    );
  }
  return(
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8,marginBottom:4}}>
      {sucursales.map(s=>{
        const sel=value===s.id;
        return(
          <button key={s.id} onClick={()=>onChange(s.id)}
            style={{minHeight:46,padding:"0 12px",borderRadius:12,cursor:"pointer",fontFamily:"inherit",
              border:`1.5px solid ${sel?ROSA:LINEA2}`,background:sel?ROSA:BLANCO,color:sel?BLANCO:GRIS_DARK,fontSize:13.5,fontWeight:700}}>
            {s.nombre}{empresaDe(s)==="G2"?" · Group":""}
          </button>
        );
      })}
    </div>
  );
}

// Barra horizontal de sucursales en el inicio (incluye "Todas" + botón admin)
const EMPRESAS={G1:"Groventia",G2:"Groventia Group"};
function empresaDe(s){return s?.empresa||"G1";}
function SucursalBar({sucursales,sucursalActiva,setSucursalActiva,puedeAdmin,onAdmin,onAdminCat,hayG2,empresaActiva,setEmpresaActiva}){
  const activas=sucursales.filter(s=>s.activa!==false);
  if(activas.length===0&&!puedeAdmin)return null;
  const chip=(sel)=>({padding:"0 14px",minHeight:44,borderRadius:22,border:`1.5px solid ${sel?ROSA:LINEA2}`,background:sel?ROSA:BLANCO,
    color:sel?BLANCO:GRIS_DARK,fontSize:13,fontWeight:sel?700:600,cursor:"pointer",fontFamily:"inherit",flexShrink:0,whiteSpace:"nowrap"});
  return(
    <div style={{background:BLANCO,borderBottom:`1px solid ${LINEA}`}}>
    {hayG2&&(
      <div style={{padding:"10px 18px 0"}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",background:LINEA,borderRadius:12,padding:3}}>
          {Object.entries(EMPRESAS).map(([k,label])=>{
            const sel=empresaActiva===k;
            return(
              <button key={k} onClick={()=>setEmpresaActiva(k)}
                style={{minHeight:40,borderRadius:10,border:"none",background:sel?BLANCO:"transparent",color:sel?ROSA_DARK:GRIS_MED,
                  fontSize:13,fontWeight:sel?700:600,cursor:"pointer",fontFamily:"inherit"}}>
                {label}
              </button>
            );
          })}
        </div>
      </div>
    )}
    <div style={{padding:"10px 18px",display:"flex",gap:8,overflowX:"auto",alignItems:"center"}}>
      <button onClick={()=>setSucursalActiva(null)} style={chip(sucursalActiva==null)}>Todas</button>
      {activas.map(s=>(
        <button key={s.id} onClick={()=>setSucursalActiva(s.id)} style={chip(sucursalActiva===s.id)}>{s.nombre}</button>
      ))}
      {puedeAdmin&&onAdmin&&<button onClick={onAdmin} style={chip(false)}>Tiendas</button>}
      {puedeAdmin&&onAdminCat&&<button onClick={onAdminCat} style={chip(false)}>Categorías</button>}
    </div>
    </div>
  );
}

// Pantalla completa de Recolección con manejo de sucursal
// Panel admin de sucursales (crear/editar/desactivar/eliminar)
function AdminSucursalesView({sucursales,setView,sucursalActiva,setSucursalActiva,onChange,gastos,ventas,recolecciones,empresaActiva="G1"}){
  const[modo,setModo]=useState(null); // null | "nueva" | objeto sucursal en edición
  const[form,setForm]=useState({nombre:"",emoji:"🍓",color:SUC_COLORS[0],orden:0,activa:true});
  const[saving,setSaving]=useState(false);
  const[err,setErr]=useState(null);
  const[confirmDel,setConfirmDel]=useState(null);

  const empezarNueva=()=>{
    const usadosColor=new Set(sucursales.map(s=>s.color));
    const usadosEmoji=new Set(sucursales.map(s=>s.emoji));
    const colorLibre=SUC_COLORS.find(c=>!usadosColor.has(c))||SUC_COLORS[0];
    const emojiLibre=SUC_EMOJIS.find(e=>!usadosEmoji.has(e))||SUC_EMOJIS[0];
    setForm({nombre:"",emoji:emojiLibre,color:colorLibre,orden:(sucursales.length+1),activa:true});
    setModo("nueva");setErr(null);
  };
  const empezarEdit=(s)=>{
    setForm({nombre:s.nombre,emoji:s.emoji||"🍓",color:s.color||SUC_COLORS[0],orden:s.orden||0,activa:s.activa!==false});
    setModo(s);setErr(null);
  };
  const cancelar=()=>{setModo(null);setErr(null);};
  const guardar=async()=>{
    const nombre=(form.nombre||"").trim();
    if(!nombre){setErr("El nombre no puede estar vacío");return;}
    setSaving(true);
    let e;
    if(modo==="nueva"){
      ({error:e}=await sb.from("sucursales").insert([{nombre,emoji:form.emoji,color:form.color,orden:form.orden,activa:form.activa,empresa:empresaActiva}]));
    } else {
      ({error:e}=await sb.from("sucursales").update({nombre,emoji:form.emoji,color:form.color,orden:form.orden,activa:form.activa}).eq("id",modo.id));
    }
    setSaving(false);
    if(e){setErr(e.message);return;}
    await onChange();
    setModo(null);
  };
  const toggleActiva=async(s)=>{
    await sb.from("sucursales").update({activa:!(s.activa!==false)}).eq("id",s.id);
    await onChange();
  };
  const eliminar=async(s)=>{
    // Comprobar si tiene movimientos
    const gN=gastos.filter(g=>g.sucursal_id===s.id).length;
    const vN=ventas.filter(v=>v.sucursal_id===s.id).length;
    const rN=recolecciones.filter(r=>r.sucursal_id===s.id).length;
    if(gN+vN+rN>0){
      setErr(`No se puede eliminar: tiene ${gN} gastos, ${vN} ventas y ${rN} recolecciones. Desactívala en su lugar.`);
      setConfirmDel(null);
      return;
    }
    const{error:e}=await sb.from("sucursales").delete().eq("id",s.id);
    if(e){setErr(e.message);return;}
    if(sucursalActiva===s.id)setSucursalActiva(null);
    setConfirmDel(null);
    await onChange();
  };

  return(
    <Screen title="Sucursales" onBack={()=>setView("inicio")}>
      <div style={{...S.infoBox,marginBottom:14}}>
        Aquí gestionas las sucursales del negocio. Los movimientos (gastos / ventas / recolecciones) están ligados a una sucursal: si desactivas una, sigue apareciendo en reportes pero no en formularios nuevos.
      </div>

      {!modo&&(
        <>
          <button onClick={empezarNueva}
            style={{...S.btnPri,marginTop:0,marginBottom:18,background:`linear-gradient(135deg,${ROSA},${ROSA_DARK})`}}>
            + Nueva sucursal
          </button>

          {sucursales.length===0?<Empty>No hay sucursales</Empty>:sucursales.map(s=>{
            const gN=gastos.filter(g=>g.sucursal_id===s.id).length;
            const vN=ventas.filter(v=>v.sucursal_id===s.id).length;
            const rN=recolecciones.filter(r=>r.sucursal_id===s.id).length;
            const totalMov=gN+vN+rN;
            const activa=s.activa!==false;
            return(
              <div key={s.id} style={{...S.card,marginBottom:10,opacity:activa?1:0.55,border:`1.5px solid ${(s.color||GRIS_LIGHT)}33`}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{width:42,height:42,borderRadius:12,background:(s.color||GRIS_LIGHT)+"22",color:s.color||GRIS_MED,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>
                    {s.emoji||""}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:15,fontWeight:900,color:s.color||GRIS_DARK,display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                      {s.nombre}
                      {!activa&&<span style={{fontSize:9,background:GRIS_LIGHT,color:GRIS_TEXT,borderRadius:6,padding:"1px 6px",fontWeight:700}}>INACTIVA</span>}
                    </div>
                    <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>
                      {gN} gastos · {vN} ventas · {rN} recolecciones
                    </div>
                  </div>
                </div>
                <div style={{display:"flex",gap:6,marginTop:10,flexWrap:"wrap"}}>
                  <button onClick={()=>empezarEdit(s)}
                    style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:"1.5px solid #EAC6CE",background:BLANCO,color:GRIS_MED,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                    ✏️ Editar
                  </button>
                  <button onClick={()=>toggleActiva(s)}
                    style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:`1.5px solid ${activa?AMBAR:VERDE}`,background:activa?AMBAR_BG:VERDE_BG,color:activa?AMBAR:VERDE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                    {activa?"⏸ Desactivar":"▶ Activar"}
                  </button>
                  {totalMov===0&&(
                    confirmDel===s.id
                      ?<button onClick={()=>eliminar(s)}
                          style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:"none",background:"#A6182E",color:BLANCO,fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>
                          ¿Borrar?
                        </button>
                      :<button onClick={()=>setConfirmDel(s.id)}
                          style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:"1.5px solid #EAC6CE",background:"#FDEEF1",color:"#A6182E",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                          Eliminar
                        </button>
                  )}
                </div>
              </div>
            );
          })}
          {err&&<div style={S.errorBanner}>{err}</div>}
        </>
      )}

      {/* Form de creación / edición */}
      {modo&&(
        <div style={{background:BLANCO,borderRadius:16,padding:"16px",boxShadow:"0 2px 12px rgba(0,0,0,0.06)"}}>
          <div style={{fontSize:14,fontWeight:900,color:GRIS_DARK,marginBottom:12}}>
            {modo==="nueva"?"➕ Nueva sucursal":`✏️ Editar ${modo.nombre}`}
          </div>

          <FL>Nombre *</FL>
          <input style={S.input} placeholder="Ej: Coyoacán, Polanco…"
            value={form.nombre} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))}/>

          <FL>Emoji</FL>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:4}}>
            {SUC_EMOJIS.map(em=>(
              <button key={em} onClick={()=>setForm(f=>({...f,emoji:em}))}
                style={{width:42,height:42,borderRadius:10,fontSize:22,cursor:"pointer",fontFamily:"inherit",
                  border:`2px solid ${form.emoji===em?form.color:"#EAC6CE"}`,
                  background:form.emoji===em?form.color+"18":"#FBF1F3"}}>
                {em}
              </button>
            ))}
          </div>

          <FL>Color</FL>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:4}}>
            {SUC_COLORS.map(c=>(
              <button key={c} onClick={()=>setForm(f=>({...f,color:c}))}
                style={{width:42,height:42,borderRadius:"50%",cursor:"pointer",border:form.color===c?"3px solid #000":"3px solid transparent",
                  background:c,padding:0,fontFamily:"inherit"}}/>
            ))}
          </div>

          <FL>Orden de aparición</FL>
          <input type="number" inputMode="numeric" style={S.input}
            placeholder="0" value={form.orden}
            onChange={e=>setForm(f=>({...f,orden:parseInt(e.target.value)||0}))}/>

          <FL>Estado</FL>
          <div style={{display:"flex",gap:8,marginBottom:4}}>
            <button onClick={()=>setForm(f=>({...f,activa:true}))}
              style={{flex:1,padding:"10px 0",borderRadius:12,cursor:"pointer",fontFamily:"inherit",fontWeight:800,fontSize:13,
                border:`2px solid ${form.activa?VERDE:"#EAC6CE"}`,
                background:form.activa?VERDE_BG:GRIS_LIGHT,
                color:form.activa?VERDE:GRIS_TEXT}}>
              Activa
            </button>
            <button onClick={()=>setForm(f=>({...f,activa:false}))}
              style={{flex:1,padding:"10px 0",borderRadius:12,cursor:"pointer",fontFamily:"inherit",fontWeight:800,fontSize:13,
                border:`2px solid ${!form.activa?AMBAR:"#EAC6CE"}`,
                background:!form.activa?AMBAR_BG:GRIS_LIGHT,
                color:!form.activa?AMBAR:GRIS_TEXT}}>
              ⏸ Inactiva
            </button>
          </div>

          {/* Vista previa */}
          <div style={{background:GRIS_LIGHT,borderRadius:12,padding:"14px",marginTop:14,marginBottom:8,textAlign:"center"}}>
            <div style={{fontSize:10,fontWeight:800,color:GRIS_TEXT,letterSpacing:0.6,marginBottom:8}}>VISTA PREVIA</div>
            <div style={{display:"inline-flex",alignItems:"center",gap:6,background:form.color+"18",color:form.color,padding:"8px 14px",borderRadius:14,fontWeight:800,fontSize:14,border:`2px solid ${form.color}`}}>
              <span style={{fontSize:18}}>{form.emoji}</span>
              <span>{form.nombre||"(sin nombre)"}</span>
            </div>
          </div>

          {err&&<div style={S.errorBanner}>{err}</div>}

          <div style={{display:"flex",gap:8,marginTop:16}}>
            <button onClick={cancelar} disabled={saving}
              style={{flex:1,padding:"14px 0",borderRadius:13,border:"1.5px solid #EAC6CE",background:GRIS_LIGHT,color:GRIS_MED,fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>
              Cancelar
            </button>
            <button onClick={guardar} disabled={saving||!form.nombre.trim()}
              style={{flex:1,padding:"14px 0",borderRadius:13,border:"none",background:saving?GRIS_MED:form.color,color:BLANCO,fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit",opacity:!form.nombre.trim()?0.4:1}}>
              {saving?"Guardando…":"Guardar"}
            </button>
          </div>
        </div>
      )}
    </Screen>
  );
}

// Panel admin de categorías (crear/editar/desactivar/eliminar)
// Funciona igual que el de sucursales pero con extras:
// - cada categoría puede ser global (sucursal_id=null) o específica de una sucursal
// - cat_key es el identificador que va en gastos.cat (NO se puede cambiar después de crear)
function AdminCategoriasView({cats,sucursales,setView,onChange,gastos}){
  const sucActivas=sucursales.filter(s=>s.activa!==false);
  // Estado para crear/editar
  const[modo,setModo]=useState(null); // null | "nueva" | {_dbId, ...} en edición
  const[form,setForm]=useState({cat_key:"",nombre:"",emoji:"📦",color:"#6E4A51",orden:0,activa:true,sucursal_id:null});
  const[saving,setSaving]=useState(false);
  const[err,setErr]=useState(null);
  const[confirmDel,setConfirmDel]=useState(null);
  // Filtro de visualización: ver todas / sólo globales / por sucursal específica
  const[verSuc,setVerSuc]=useState("todas"); // "todas" | "globales" | id de sucursal

  // Catálogo extendido de emojis y colores para categorías
  const EMOJIS_CAT=["🍓","🥛","🍫","🍯","🧃","🍬","☕","🥤","📢","🧹","📦","🍦","🍌","🍇","🍒","🍑","🥥","🥭","🌽","🥖","🥯","🥞","🧀","🍳","🥩","🍗","🐟","🦐","🥗","🌶️","🧂","🥄","🍴","🍽️","🪣","🧴","🧻","💡","🔌","💧","🚿","💧","💵","💳","📱","📞","🚗","⛽","🔧","🛠️","📋","💼","🧾","💰","📊","🎁","🎉","🎊","✨"];
  const COLORS_CAT=["#E8175D","#1565C0","#4E342E","#E65100","#00796B","#F57F17","#5D4037","#6A1B9A","#C62828","#2E7D32","#546E7A","#AD1457","#0277BD","#558B2F","#EF6C00","#00838F","#6D4C41","#8E24AA","#D32F2F","#388E3C","#455A64","#FF7043","#26A69A","#7E57C2"];

  // Recuento de uso por categoría (cuántos gastos están en cada cat_key)
  const usoPorCat={};
  gastos.forEach(g=>{usoPorCat[g.cat]=(usoPorCat[g.cat]||0)+1;});

  const empezarNueva=()=>{
    setForm({cat_key:"",nombre:"",emoji:"📦",color:COLORS_CAT[Math.floor(Math.random()*COLORS_CAT.length)],orden:(cats.length+1)*10,activa:true,sucursal_id:null});
    setModo("nueva");setErr(null);
  };
  const empezarEdit=(c)=>{
    setForm({cat_key:c.id,nombre:c.label,emoji:c.emoji,color:c.color,orden:c.orden||0,activa:c.activa!==false,sucursal_id:c.sucursal_id});
    setModo(c);setErr(null);
  };
  const cancelar=()=>{setModo(null);setErr(null);};

  // Normalizar cat_key: minúsculas, sin acentos, sin espacios
  const normCatKey=(s)=>(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9_]/g,"_").replace(/_+/g,"_").replace(/^_|_$/g,"");

  const guardar=async()=>{
    const nombre=(form.nombre||"").trim();
    let cat_key=(form.cat_key||"").trim();
    if(!cat_key)cat_key=normCatKey(nombre);
    if(!nombre){setErr("El nombre no puede estar vacío");return;}
    if(!cat_key){setErr("La clave técnica no puede estar vacía");return;}
    if(!/^[a-z0-9_]+$/.test(cat_key)){setErr("La clave sólo puede tener letras minúsculas, números y _");return;}
    setSaving(true);
    const payload={cat_key,nombre,emoji:form.emoji,color:form.color,orden:form.orden,activa:form.activa,sucursal_id:form.sucursal_id};
    let e;
    if(modo==="nueva"){
      ({error:e}=await sb.from("categorias").insert([payload]));
    } else {
      // Al editar NO permitimos cambiar cat_key (rompería los gastos vinculados)
      const{cat_key:_omit,...sinKey}=payload;
      ({error:e}=await sb.from("categorias").update(sinKey).eq("id",modo._dbId));
    }
    setSaving(false);
    if(e){setErr(e.message);return;}
    await onChange();
    setModo(null);
  };
  const toggleActiva=async(c)=>{
    await sb.from("categorias").update({activa:!(c.activa!==false)}).eq("id",c._dbId);
    await onChange();
  };
  const eliminar=async(c)=>{
    const n=usoPorCat[c.id]||0;
    if(n>0){
      setErr(`No se puede eliminar "${c.label}": hay ${n} gasto${n!==1?"s":""} en esta categoría. Desactívala en su lugar.`);
      setConfirmDel(null);
      return;
    }
    const{error:e}=await sb.from("categorias").delete().eq("id",c._dbId);
    if(e){setErr(e.message);return;}
    setConfirmDel(null);
    await onChange();
  };

  // Filtrado de la lista a mostrar
  const catsVisibles=cats.filter(c=>{
    if(verSuc==="todas")return true;
    if(verSuc==="globales")return c.sucursal_id==null;
    return c.sucursal_id===verSuc;
  });

  return(
    <Screen title="Categorías" onBack={()=>setView("inicio")}>
      <div style={{...S.infoBox,marginBottom:14}}>
        Las categorías <strong>globales</strong> aparecen en todas las sucursales. Una categoría <strong>específica</strong> sólo se ve en la sucursal asignada. Útil si Narvarte vende algo que Balbuena no.
      </div>

      {!modo&&(
        <>
          <button onClick={empezarNueva}
            style={{...S.btnPri,marginTop:0,marginBottom:14,background:`linear-gradient(135deg,${ROSA},${ROSA_DARK})`}}>
            + Nueva categoría
          </button>

          {/* Filtro */}
          <div style={{display:"flex",gap:6,marginBottom:14,overflowX:"auto",paddingBottom:4}}>
            <button onClick={()=>setVerSuc("todas")}
              style={{padding:"6px 12px",borderRadius:14,border:verSuc==="todas"?"2px solid #A6182E":"1.5px solid #EAC6CE",
                background:verSuc==="todas"?"#FDF6F7":"#FBF1F3",color:verSuc==="todas"?"#A6182E":"#6E4A51",
                fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",flexShrink:0,whiteSpace:"nowrap"}}>
              Todas ({cats.length})
            </button>
            <button onClick={()=>setVerSuc("globales")}
              style={{padding:"6px 12px",borderRadius:14,border:verSuc==="globales"?"2px solid #A6182E":"1.5px solid #EAC6CE",
                background:verSuc==="globales"?"#FDF6F7":"#FBF1F3",color:verSuc==="globales"?"#A6182E":"#6E4A51",
                fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",flexShrink:0,whiteSpace:"nowrap"}}>
              Globales ({cats.filter(c=>c.sucursal_id==null).length})
            </button>
            {sucActivas.map(s=>{
              const n=cats.filter(c=>c.sucursal_id===s.id).length;
              return(
                <button key={s.id} onClick={()=>setVerSuc(s.id)}
                  style={{padding:"6px 12px",borderRadius:14,border:verSuc===s.id?`2px solid ${s.color}`:"1.5px solid #EAC6CE",
                    background:verSuc===s.id?s.color+"18":"#FBF1F3",color:verSuc===s.id?s.color:"#6E4A51",
                    fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",flexShrink:0,whiteSpace:"nowrap",
                    display:"flex",alignItems:"center",gap:4}}>
                  <span>{s.emoji||""}</span><span>{s.nombre} ({n})</span>
                </button>
              );
            })}
          </div>

          {catsVisibles.length===0?<Empty>No hay categorías que mostrar</Empty>:catsVisibles.sort((a,b)=>(a.orden||0)-(b.orden||0)).map(c=>{
            const usos=usoPorCat[c.id]||0;
            const activa=c.activa!==false;
            const sucObj=c.sucursal_id?sucursales.find(s=>s.id===c.sucursal_id):null;
            return(
              <div key={c._dbId} style={{...S.card,marginBottom:10,opacity:activa?1:0.55,border:`1.5px solid ${c.color}33`}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{width:42,height:42,borderRadius:12,background:c.color+"22",color:c.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>
                    {c.emoji}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:15,fontWeight:900,color:c.color,display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                      {c.label}
                      {!activa&&<span style={{fontSize:9,background:GRIS_LIGHT,color:GRIS_TEXT,borderRadius:6,padding:"1px 6px",fontWeight:700}}>INACTIVA</span>}
                      {sucObj
                        ?<span style={{fontSize:9,background:sucObj.color+"22",color:sucObj.color,borderRadius:6,padding:"1px 6px",fontWeight:700}}>{sucObj.emoji} {sucObj.nombre}</span>
                        :<span style={{fontSize:9,background:"#FDEEF1",color:AZUL,borderRadius:6,padding:"1px 6px",fontWeight:700}}>Global</span>}
                    </div>
                    <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>
                      Clave: <code style={{background:GRIS_LIGHT,padding:"1px 5px",borderRadius:4,fontSize:10}}>{c.id}</code> · {usos} gasto{usos!==1?"s":""}
                    </div>
                  </div>
                </div>
                <div style={{display:"flex",gap:6,marginTop:10,flexWrap:"wrap"}}>
                  <button onClick={()=>empezarEdit(c)}
                    style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:"1.5px solid #EAC6CE",background:BLANCO,color:GRIS_MED,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                    ✏️ Editar
                  </button>
                  <button onClick={()=>toggleActiva(c)}
                    style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:`1.5px solid ${activa?AMBAR:VERDE}`,background:activa?AMBAR_BG:VERDE_BG,color:activa?AMBAR:VERDE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                    {activa?"⏸ Desactivar":"▶ Activar"}
                  </button>
                  {usos===0&&(
                    confirmDel===c._dbId
                      ?<button onClick={()=>eliminar(c)}
                          style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:"none",background:"#A6182E",color:BLANCO,fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>
                          ¿Borrar?
                        </button>
                      :<button onClick={()=>setConfirmDel(c._dbId)}
                          style={{flex:1,minWidth:90,padding:"8px 0",borderRadius:10,border:"1.5px solid #EAC6CE",background:"#FDEEF1",color:"#A6182E",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                          Eliminar
                        </button>
                  )}
                </div>
              </div>
            );
          })}
          {err&&<div style={S.errorBanner}>{err}</div>}
        </>
      )}

      {/* Form crear/editar */}
      {modo&&(
        <div style={{background:BLANCO,borderRadius:16,padding:"16px",boxShadow:"0 2px 12px rgba(0,0,0,0.06)"}}>
          <div style={{fontSize:14,fontWeight:900,color:GRIS_DARK,marginBottom:12}}>
            {modo==="nueva"?"➕ Nueva categoría":`✏️ Editar ${modo.label}`}
          </div>

          <FL>Nombre *</FL>
          <input style={S.input} placeholder="Ej: Renta, Sueldos, Servicios…"
            value={form.nombre}
            onChange={e=>{
              const nombre=e.target.value;
              setForm(f=>({...f,nombre,cat_key:modo==="nueva"&&!f.cat_key.trim()?normCatKey(nombre):f.cat_key}));
            }}/>

          <FL>Clave técnica {modo==="nueva"?<span style={{color:GRIS_TEXT,fontWeight:400}}> (autogenerada — puedes editarla)</span>:<span style={{color:GRIS_TEXT,fontWeight:400}}> (no editable después de crear)</span>}</FL>
          <input style={{...S.input,opacity:modo==="nueva"?1:0.5,fontFamily:"monospace"}}
            disabled={modo!=="nueva"}
            placeholder="ej: renta"
            value={form.cat_key}
            onChange={e=>setForm(f=>({...f,cat_key:e.target.value}))}/>

          <FL>¿En qué sucursales?</FL>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:4}}>
            <button onClick={()=>setForm(f=>({...f,sucursal_id:null}))}
              style={{padding:"8px 14px",borderRadius:14,cursor:"pointer",fontFamily:"inherit",fontSize:13,fontWeight:800,
                border:form.sucursal_id==null?"2px solid #A6182E":"1.5px solid #EAC6CE",
                background:form.sucursal_id==null?"#FDF6F7":"#FBF1F3",
                color:form.sucursal_id==null?"#A6182E":"#6E4A51"}}>
              Todas (global)
            </button>
            {sucActivas.map(s=>(
              <button key={s.id} onClick={()=>setForm(f=>({...f,sucursal_id:s.id}))}
                style={{padding:"8px 14px",borderRadius:14,cursor:"pointer",fontFamily:"inherit",fontSize:13,fontWeight:800,
                  border:form.sucursal_id===s.id?`2px solid ${s.color}`:"1.5px solid #EAC6CE",
                  background:form.sucursal_id===s.id?s.color+"18":"#FBF1F3",
                  color:form.sucursal_id===s.id?s.color:"#6E4A51",
                  display:"flex",alignItems:"center",gap:4}}>
                <span>{s.emoji}</span><span>Solo {s.nombre}</span>
              </button>
            ))}
          </div>

          <FL>Emoji</FL>
          <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:4,maxHeight:140,overflowY:"auto",padding:6,background:GRIS_LIGHT,borderRadius:10}}>
            {EMOJIS_CAT.map((em,i)=>(
              <button key={i} onClick={()=>setForm(f=>({...f,emoji:em}))}
                style={{width:36,height:36,borderRadius:8,fontSize:18,cursor:"pointer",fontFamily:"inherit",
                  border:`2px solid ${form.emoji===em?form.color:"transparent"}`,
                  background:form.emoji===em?form.color+"18":"#FFF"}}>
                {em}
              </button>
            ))}
          </div>

          <FL>Color</FL>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:4}}>
            {COLORS_CAT.map(c=>(
              <button key={c} onClick={()=>setForm(f=>({...f,color:c}))}
                style={{width:36,height:36,borderRadius:"50%",cursor:"pointer",border:form.color===c?"3px solid #000":"3px solid transparent",
                  background:c,padding:0,fontFamily:"inherit"}}/>
            ))}
          </div>

          <FL>Orden</FL>
          <input type="number" inputMode="numeric" style={S.input}
            placeholder="0" value={form.orden}
            onChange={e=>setForm(f=>({...f,orden:parseInt(e.target.value)||0}))}/>

          <FL>Estado</FL>
          <div style={{display:"flex",gap:8,marginBottom:4}}>
            <button onClick={()=>setForm(f=>({...f,activa:true}))}
              style={{flex:1,padding:"10px 0",borderRadius:12,cursor:"pointer",fontFamily:"inherit",fontWeight:800,fontSize:13,
                border:`2px solid ${form.activa?VERDE:"#EAC6CE"}`,
                background:form.activa?VERDE_BG:GRIS_LIGHT,
                color:form.activa?VERDE:GRIS_TEXT}}>
              Activa
            </button>
            <button onClick={()=>setForm(f=>({...f,activa:false}))}
              style={{flex:1,padding:"10px 0",borderRadius:12,cursor:"pointer",fontFamily:"inherit",fontWeight:800,fontSize:13,
                border:`2px solid ${!form.activa?AMBAR:"#EAC6CE"}`,
                background:!form.activa?AMBAR_BG:GRIS_LIGHT,
                color:!form.activa?AMBAR:GRIS_TEXT}}>
              ⏸ Inactiva
            </button>
          </div>

          {/* Vista previa */}
          <div style={{background:GRIS_LIGHT,borderRadius:12,padding:"14px",marginTop:14,marginBottom:8,textAlign:"center"}}>
            <div style={{fontSize:10,fontWeight:800,color:GRIS_TEXT,letterSpacing:0.6,marginBottom:8}}>VISTA PREVIA</div>
            <div style={{display:"inline-flex",flexDirection:"column",alignItems:"center",padding:"10px 14px",borderRadius:13,background:form.color,color:BLANCO,minWidth:72}}>
              <span style={{fontSize:24}}>{form.emoji}</span>
              <span style={{fontSize:9,marginTop:3,textAlign:"center",lineHeight:1.2,fontWeight:600}}>{form.nombre||"(sin nombre)"}</span>
            </div>
          </div>

          {err&&<div style={S.errorBanner}>{err}</div>}

          <div style={{display:"flex",gap:8,marginTop:16}}>
            <button onClick={cancelar} disabled={saving}
              style={{flex:1,padding:"14px 0",borderRadius:13,border:"1.5px solid #EAC6CE",background:GRIS_LIGHT,color:GRIS_MED,fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>
              Cancelar
            </button>
            <button onClick={guardar} disabled={saving||!form.nombre.trim()}
              style={{flex:1,padding:"14px 0",borderRadius:13,border:"none",background:saving?GRIS_MED:form.color,color:BLANCO,fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit",opacity:!form.nombre.trim()?0.4:1}}>
              {saving?"Guardando…":"Guardar"}
            </button>
          </div>
        </div>
      )}
    </Screen>
  );
}

function RecoleccionView({rForm,setRForm,ventas,recolecciones,recoleccionesF,sucursales,sucActivas,sucursalActiva,setView,setSelRec,setSelVentaDia,fetchV,usuarioActual,saveRecoleccion,rSaved,error,sucName,sucEmoji,sucColor,onAprobadas}){
  const[verAnteriores,setVerAnteriores]=useState(false);
  const[aprobando,setAprobando]=useState(false);
  // Sucursal del formulario manda. Si no hay, requerimos al usuario que elija.
  const sucForm=rForm.sucursal_id;
  // Ventas y recolecciones de la sucursal del form:
  const ventasSuc=sucForm?ventas.filter(v=>v.sucursal_id===sucForm):[];
  const recosSuc=sucForm?recolecciones.filter(r=>r.sucursal_id===sucForm):[];
  const diasCubiertos=recosSuc.flatMap(r=>r.fechas_cubiertas||[]);
  const diasPendientesSuc=ventasSuc.filter(v=>!diasCubiertos.includes(v.fecha)).map(v=>v.fecha).sort();
  const montoPendienteSuc=ventasSuc.filter(v=>!diasCubiertos.includes(v.fecha)).reduce((s,v)=>s+efectivoEsperado(v),0);

  return(
    <Screen title="Recolección de Efectivo" onBack={()=>setView("inicio")}>
      <FL>Sucursal a recolectar *</FL>
      <SucursalChips sucursales={sucActivas} value={rForm.sucursal_id}
        onChange={(id)=>setRForm(f=>({...f,sucursal_id:id,selDias:[]}))}/>

      {!sucForm?(
        <div style={{...S.infoBox,marginTop:14}}>Elige la sucursal cuyo efectivo vas a recolectar. Cada sucursal lleva su efectivo por separado.</div>
      ):(
        <>
          <div style={{background:`linear-gradient(135deg,${VERDE},#672626)`,borderRadius:18,padding:"20px",color:BLANCO,marginTop:16,marginBottom:20,boxShadow:"0 6px 20px rgba(46,125,50,0.25)"}}>
            <div style={{fontSize:12,color:"rgba(255,255,255,0.7)"}}>Efectivo pendiente en {sucEmoji(sucForm)} {sucName(sucForm)}</div>
            <div style={{fontSize:38,fontWeight:900,letterSpacing:-1.5}}>{fmtMXN(montoPendienteSuc)}</div>
            <div style={{fontSize:12,color:"rgba(255,255,255,0.65)",marginTop:4}}>{diasPendientesSuc.length} días sin recolectar</div>
          </div>

          {diasPendientesSuc.length===0?<Empty>Todo recolectado en {sucName(sucForm)}</Empty>:(
            <>
              <ST>Selecciona días a recolectar</ST>
              <EditableVentasDias diasPendientes={diasPendientesSuc} ventas={ventasSuc} rForm={rForm} setRForm={setRForm} setSelVentaDia={setSelVentaDia} setView={setView} onVentaUpdated={fetchV} sucursalId={sucForm}/>

              {rForm.selDias.length>0&&(
                <div style={{background:VERDE_BG,borderRadius:12,padding:"14px 16px",marginTop:4,border:"1px solid #EAC6CE",marginBottom:4}}>
                  <div style={{fontSize:12,color:VERDE,fontWeight:700}}>Total a recolectar</div>
                  <div style={{fontSize:28,fontWeight:900,color:VERDE}}>{fmtMXN(rForm.selDias.reduce((s,d)=>{const v=ventasSuc.find(v=>v.fecha===d);return s+efectivoEsperado(v);},0))}</div>
                </div>
              )}

              <FL>Fecha de recolección</FL>
              <input type="date" style={S.input} value={rForm.fecha_recoleccion} onChange={e=>setRForm(f=>({...f,fecha_recoleccion:e.target.value}))}/>
              <FL>¿Quién recolecta? *</FL>
              {usuarioActual==="Apolo"
                ?<div style={{background:"#FDEEF1",borderRadius:12,padding:"12px 14px",border:"2px solid #EAC6CE",marginBottom:4}}>
                   <div style={{fontSize:13,fontWeight:800,color:"#A6182E"}}>Apolo</div>
                   <div style={{fontSize:11,color:"#6E4A51",marginTop:2}}>Recolección pendiente de aprobación por José Luis</div>
                 </div>
                :<div style={S.chipRow}>{["José Luis","Jefeson","Apolo"].map(o=><Chip key={o} active={rForm.quien===o} color={VERDE} onClick={()=>setRForm(f=>({...f,quien:o}))}>{o}</Chip>)}</div>
              }

              {/* ── MONTO FÍSICO ── */}
              {(()=>{
                const montoDeclarado=rForm.selDias.reduce((s,d)=>{const v=ventasSuc.find(v=>v.fecha===d);return s+efectivoEsperado(v);},0);
                const montoFisico=rForm.monto_fisico?parseFloat(rForm.monto_fisico):null;
                const faltante=montoFisico!=null?Math.max(0,montoDeclarado-montoFisico):0;
                const sobra=montoFisico!=null?Math.max(0,montoFisico-montoDeclarado):0;
                return(
                  <div style={{background:BLANCO,borderRadius:14,padding:"14px",marginTop:12,border:"1.5px solid #EAC6CE"}}>
                    <div style={{fontSize:12,fontWeight:800,color:GRIS_MED,marginBottom:10,textTransform:"uppercase",letterSpacing:0.6}}>
                      Cuadre de efectivo
                    </div>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}>
                      <div style={{textAlign:"center",flex:1}}>
                        <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:700,marginBottom:3}}>DECLARADO</div>
                        <div style={{fontSize:20,fontWeight:900,color:VERDE}}>{fmtMXN(montoDeclarado)}</div>
                      </div>
                      <div style={{display:"flex",alignItems:"center",fontSize:18,color:"#C58E99"}}>≠</div>
                      <div style={{textAlign:"center",flex:1}}>
                        <div style={{fontSize:10,color:GRIS_TEXT,fontWeight:700,marginBottom:3}}>FÍSICO</div>
                        <div style={{fontSize:20,fontWeight:900,color:montoFisico!=null?(faltante>0?"#A6182E":sobra>0?AMBAR:VERDE):GRIS_TEXT}}>
                          {montoFisico!=null?fmtMXN(montoFisico):"—"}
                        </div>
                      </div>
                    </div>
                    <div style={{position:"relative",marginBottom:8}}>
                      <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",fontSize:16,fontWeight:900,color:VERDE}}>$</span>
                      <input type="number" inputMode="decimal"
                        style={{...S.input,paddingLeft:28,fontSize:20,fontWeight:900,color:VERDE}}
                        placeholder="Monto físico entregado (opcional)"
                        value={rForm.monto_fisico}
                        onChange={e=>setRForm(f=>({...f,monto_fisico:e.target.value}))}/>
                    </div>
                    {faltante>0&&(
                      <div style={{background:"#FDEEF1",borderRadius:10,padding:"12px 14px",border:"1.5px solid #EAC6CE"}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                          <span style={{fontSize:13,fontWeight:800,color:"#A6182E"}}>Faltante</span>
                          <span style={{fontSize:20,fontWeight:900,color:"#A6182E"}}>{fmtMXN(faltante)}</span>
                        </div>
                        <div style={{fontSize:11,color:"#A6182E",marginBottom:8}}>¿Quién tiene el faltante?</div>
                        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                          {EQUIPO.map(p=>(
                            <button key={p} onClick={()=>setRForm(f=>({...f,quien_faltante:p}))}
                              style={{padding:"6px 12px",borderRadius:16,border:"none",
                                background:rForm.quien_faltante===p?"#A6182E":"#EAC6CE",
                                color:rForm.quien_faltante===p?BLANCO:"#A6182E",
                                fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                              {p}
                            </button>
                          ))}
                        </div>
                        {rForm.quien_faltante&&(
                          <div style={{marginTop:8,fontSize:12,color:"#A6182E",fontWeight:600}}>
                            Se registrará deuda de {fmtMXN(faltante)} a cargo de {rForm.quien_faltante}
                          </div>
                        )}
                      </div>
                    )}
                    {sobra>0&&(
                      <div style={{background:AMBAR_BG,borderRadius:10,padding:"10px 14px",border:`1.5px solid ${AMBAR}`}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                          <span style={{fontSize:13,fontWeight:800,color:AMBAR}}>Sobrante</span>
                          <span style={{fontSize:18,fontWeight:900,color:AMBAR}}>{fmtMXN(sobra)}</span>
                        </div>
                        <div style={{fontSize:11,color:AMBAR,marginTop:4}}>Hay más efectivo del declarado — anota en la nota.</div>
                      </div>
                    )}
                    {montoFisico!=null&&faltante===0&&sobra===0&&(
                      <div style={{background:VERDE_BG,borderRadius:10,padding:"10px 14px",border:"1.5px solid #EAC6CE",textAlign:"center"}}>
                        <span style={{fontSize:13,fontWeight:800,color:VERDE}}>Cuadre perfecto</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              <FL>Nota</FL>
              <textarea style={{...S.input,height:56,resize:"none"}} value={rForm.nota} onChange={e=>setRForm(f=>({...f,nota:e.target.value}))}/>
              {error&&<div style={S.errorBanner}>{error}</div>}
              {(()=>{
                const noDias=!rForm.selDias.length;
                const noQuien=!rForm.quien&&usuarioActual!=="Apolo";
                const blocked=noDias||noQuien;
                return(
                  <button onClick={saveRecoleccion} disabled={blocked}
                    style={{...S.btnPri,opacity:blocked?0.5:1,background:rSaved?VERDE:ROSA,cursor:blocked?"not-allowed":"pointer"}}>
                    {rSaved?"¡Recolectado!":noDias?"Selecciona al menos un día":noQuien?"Selecciona quién recolecta":"Confirmar Recolección"}
                  </button>
                );
              })()}
            </>
          )}
        </>
      )}

      {/* Historial respeta filtro de sucursal activa */}
      {recoleccionesF.length>0&&(
        <>
          <ST>Historial de recolecciones{sucursalActiva!=null?` · ${sucName(sucursalActiva)}`:""}</ST>
          {(()=>{
            const totalFaltantes=recoleccionesF.reduce((s,r)=>s+num(r.faltante),0);
            return(
              <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
                <div style={{flex:1,minWidth:120,background:VERDE_BG,borderRadius:14,padding:"12px",border:"1.5px solid #EAC6CE",textAlign:"center"}}>
                  <div style={{fontSize:10,color:VERDE,fontWeight:700}}>Total recolectado</div>
                  <div style={{fontSize:18,fontWeight:900,color:VERDE}}>{fmtMXN(recoleccionesF.reduce((s,r)=>s+num(r.monto_fisico??r.monto_total),0))}</div>
                </div>
                <div style={{flex:1,minWidth:120,background:AZUL_BG,borderRadius:14,padding:"12px",border:"1.5px solid #EAC6CE",textAlign:"center"}}>
                  <div style={{fontSize:10,color:AZUL,fontWeight:700}}>Recolecciones</div>
                  <div style={{fontSize:18,fontWeight:900,color:AZUL}}>{recoleccionesF.length}</div>
                </div>
                {totalFaltantes>0&&(
                  <div style={{flex:1,minWidth:120,background:"#FDEEF1",borderRadius:14,padding:"12px",border:"1.5px solid #EAC6CE",textAlign:"center"}}>
                    <div style={{fontSize:10,color:"#A6182E",fontWeight:700}}>Faltantes</div>
                    <div style={{fontSize:18,fontWeight:900,color:"#A6182E"}}>{fmtMXN(totalFaltantes)}</div>
                  </div>
                )}
              </div>
            );
          })()}
          {(()=>{
            if(!PUEDE_VER_NUMEROS.includes(usuarioActual))return null;
            const pend=recoleccionesF.filter(r=>r.quien==="Apolo"&&!r.aprobada);
            if(pend.length===0)return null;
            const cuadran=pend.filter(r=>!(num(r.faltante)>0));
            const conFalt=pend.length-cuadran.length;
            return(
              <div style={{background:BLANCO,border:`1px solid ${LINEA}`,borderRadius:18,padding:"16px 18px",marginBottom:12,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
                <div>
                  <div style={{fontSize:12.5,fontWeight:600,color:GRIS_MED}}>Entregado por Apolo, por aprobar</div>
                  <div style={{fontFamily:LILITA,fontSize:30,lineHeight:1.15,color:ROSA_DARK}}>{fmtMXN(pend.reduce((s,r)=>s+num(r.monto_fisico??r.monto_total),0))}</div>
                  <div style={{fontSize:12.5,color:GRIS_MED}}>{cuadran.length} cuadra{cuadran.length!==1?"n":""}{conFalt>0?` · ${conFalt} con faltante`:""}</div>
                </div>
                {cuadran.length>0&&(
                  <button disabled={aprobando} onClick={async()=>{
                    if(!window.confirm(`¿Aprobar ${cuadran.length} recolecci${cuadran.length!==1?"ones":"ón"} que cuadra${cuadran.length!==1?"n":""}? Las que traen faltante se quedan para revisarlas una por una.`))return;
                    setAprobando(true);
                    for(const r of cuadran){
                      await sb.from("recolecciones").update({aprobada:true,aprobada_por:usuarioActual,nota:(r.nota||"")+(r.nota?"\n":"")+"Aprobada por "+usuarioActual+" el "+todayISO()}).eq("id",r.id);
                    }
                    if(onAprobadas)await onAprobadas();
                    setAprobando(false);
                  }}
                    style={{background:ROSA,color:BLANCO,border:"none",borderRadius:12,padding:"0 16px",minHeight:50,fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit",opacity:aprobando?0.6:1,flexShrink:0}}>
                    {aprobando?"Aprobando…":`Aprobar ${cuadran.length===pend.length?"todas":"las "+cuadran.length}`}
                  </button>
                )}
              </div>
            );
          })()}
          {(()=>{
            const mesAct=monthKey(todayISO());
            const viejas=recoleccionesF.filter(r=>monthKey(r.fecha_recoleccion)!==mesAct&&!(r.quien==="Apolo"&&!r.aprobada)).length;
            return viejas>0?(
              <button onClick={()=>setVerAnteriores(v=>!v)}
                style={{width:"100%",minHeight:44,marginBottom:10,background:BLANCO,border:`1px solid ${LINEA2}`,borderRadius:12,fontSize:13,fontWeight:700,color:ROSA,cursor:"pointer",fontFamily:"inherit"}}>
                {verAnteriores?"Ver solo este mes":`Ver meses anteriores (${viejas})`}
              </button>
            ):null;
          })()}
          {recoleccionesF.filter(r=>verAnteriores||monthKey(r.fecha_recoleccion)===monthKey(todayISO())||(r.quien==="Apolo"&&!r.aprobada)).map(r=>{
            const pendAprobacion=r.quien==="Apolo"&&!r.aprobada;
            const mostrarSuc=sucursalActiva==null;
            return(
            <button key={r.id} onClick={()=>{setSelRec(r);setView("detalle-recoleccion");}}
              style={{...S.card,display:"flex",alignItems:"center",gap:12,width:"100%",
                border:pendAprobacion?"2px solid #EAC6CE":r.faltante>0?"1.5px solid #EAC6CE":"1.5px solid transparent",
                background:pendAprobacion?"#FDEEF1":BLANCO,
                cursor:"pointer",fontFamily:"inherit",textAlign:"left",marginBottom:8}}>
              <div style={{...S.catEmoji,background:pendAprobacion?"#FDEEF1":r.faltante>0?"#FDEEF1":VERDE_BG,color:pendAprobacion?"#A6182E":r.faltante>0?"#A6182E":VERDE}}>
                {pendAprobacion?"…":r.faltante>0?"!":"✓"}
              </div>
              <div style={{flex:1}}>
                <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                  <div style={{fontWeight:700,fontSize:14}}>{fmtDia(r.fecha_recoleccion)}</div>
                  {mostrarSuc&&r.sucursal_id&&<span style={{fontSize:10,background:sucColor(r.sucursal_id)+"18",color:sucColor(r.sucursal_id),borderRadius:6,padding:"1px 6px",fontWeight:700}}>{sucEmoji(r.sucursal_id)} {sucName(r.sucursal_id)}</span>}
                </div>
                <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>{r.quien||"—"} · {(r.fechas_cubiertas||[]).length} días</div>
                {pendAprobacion&&<div style={{fontSize:11,color:"#A6182E",fontWeight:700,marginTop:2}}>Pendiente aprobación de José Luis</div>}
                {r.faltante>0&&<div style={{fontSize:11,color:"#A6182E",fontWeight:700,marginTop:2}}>Faltante: {fmtMXN(r.faltante)}{r.quien_faltante?` · ${r.quien_faltante}`:""}</div>}
                {r.nota&&<div style={{fontSize:11,color:"#8F6A71",fontStyle:"italic",marginTop:2}}>{r.nota}</div>}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <div style={{fontWeight:900,color:pendAprobacion?"#A6182E":r.faltante>0?"#A6182E":VERDE,fontSize:15}}>{fmtMXN(num(r.monto_fisico??r.monto_total))}</div>
                <span style={{color:"#C58E99",fontSize:18}}>›</span>
              </div>
            </button>
          );})}
        </>
      )}
    </Screen>
  );
}

// ── SUBCOMPONENTES ────────────────────────────────────────────────────────────
// ── TARJETAS ─────────────────────────────────────────────────────────────────
// Cajita que explica el crédito real de la compra según la fecha de corte
function TarjetaCreditoBox({t,fecha,onConfig}){
  const corte=proximoCorte(fecha,t.dia_corte);
  const vence=vencimientoTarjeta(fecha,t);
  const dias=creditoRealDias(fecha,t);
  return(
    <div style={{background:AZUL_BG,border:`1.5px solid ${AZUL}55`,borderRadius:14,padding:"12px 14px",marginTop:14}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
        <div style={{fontSize:13,fontWeight:900,color:AZUL}}>{t.label} — crédito automático</div>
        {onConfig&&<button onClick={onConfig} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,fontWeight:800,color:AZUL,fontFamily:"inherit"}}>Ajustar</button>}
      </div>
      <div style={{display:"flex",gap:8}}>
        {[
          {l:"Corte",v:fmtFechaCorta(corte)},
          {l:"Pagar antes del",v:fmtFechaCorta(vence)},
          {l:"Días de crédito",v:`${dias}`},
        ].map(x=>(
          <div key={x.l} style={{flex:1,background:BLANCO,borderRadius:10,padding:"8px 6px",textAlign:"center"}}>
            <div style={{fontSize:9,color:GRIS_TEXT,fontWeight:700,textTransform:"uppercase"}}>{x.l}</div>
            <div style={{fontSize:14,fontWeight:900,color:AZUL,marginTop:2}}>{x.v}</div>
          </div>
        ))}
      </div>
      <div style={{fontSize:11,color:GRIS_MED,marginTop:8,lineHeight:1.45}}>
        Se cuenta desde el corte (día {t.dia_corte}) + {t.dias_pago} días naturales. Si compras justo después del corte ganas casi el ciclo completo; justo antes, solo {t.dias_pago} días.
      </div>
    </div>
  );
}

function AdminTarjetasView({tarjetas,semanal,onSave,setView}){
  const[items,setItems]=useState(tarjetas);
  const[sem,setSem]=useState(semanal||SEMANAL_DEFAULT);
  const[ok,setOk]=useState(false);
  const set=(i,patch)=>setItems(a=>a.map((t,ix)=>ix===i?{...t,...patch}:t));
  const guardar=async()=>{
    await onSave(items.map(t=>({...t,dia_corte:Math.min(31,Math.max(1,parseInt(t.dia_corte)||1)),dias_pago:Math.max(0,parseInt(t.dias_pago)||0)})),sem);
    setOk(true);setTimeout(()=>setOk(false),1500);
  };
  const hoy=todayISO();
  return(
    <Screen title="Pagos y tarjetas" onBack={()=>setView("inicio")}>
      {/* ── Pago semanal al proveedor de fresa ── */}
      <div style={{background:BLANCO,borderRadius:16,padding:14,marginBottom:18,
        boxShadow:"0 2px 10px rgba(0,0,0,0.06)",borderLeft:`5px solid ${ROSA}`}}>
        <div style={{fontSize:14,fontWeight:900,color:GRIS_DARK}}>Pago semanal al proveedor</div>
        <div style={{fontSize:11,color:GRIS_TEXT,marginTop:4,lineHeight:1.45}}>
          Día en que le pagas la fresa cada semana. Las compras se marcan solas para el siguiente.
        </div>
        <div style={{...S.chipRow,marginTop:12}}>
          {DIAS_SEMANA.map((d,i)=>(
            <Chip key={i} active={sem.dia===i} color={ROSA} onClick={()=>setSem({...sem,dia:i})}>{d.slice(0,3)}</Chip>
          ))}
        </div>
        <div style={{...S.infoBox,marginTop:12}}>
          Una compra de hoy se pagaría el <strong>{fmtFechaCorta(proximoDiaSemana(hoy,sem.dia))}</strong> · {diasEntre(hoy,proximoDiaSemana(hoy,sem.dia))} días
        </div>
      </div>

      <div style={{...S.infoBox,marginBottom:6,lineHeight:1.5}}>
        En México el crédito de una tarjeta se cuenta desde la <strong>fecha de corte</strong>, no desde la compra.
        Pon el día de corte y cuántos días naturales te dan para pagar; la app calcula sola el vencimiento de cada gasto.
      </div>
      {items.map((t,i)=>{
        const vence=vencimientoTarjeta(hoy,t);
        return(
          <div key={t.key} style={{background:BLANCO,borderRadius:16,padding:14,marginTop:14,
            boxShadow:"0 2px 10px rgba(0,0,0,0.06)",borderLeft:`5px solid ${ROSA_DARK}`}}>
            <input style={{...S.input,fontWeight:800}} value={t.label} onChange={e=>set(i,{label:e.target.value})}/>

            <FL>Perfil de la tarjeta</FL>
            <div style={S.chipRow}>
              {PERFILES_TARJETA.map(p=>(
                <Chip key={p.id} active={t.perfil===p.id} color={AZUL}
                  onClick={()=>set(i,{perfil:p.id,dias_pago:p.dias})}>{p.label}</Chip>
              ))}
            </div>
            <div style={{fontSize:11,color:GRIS_TEXT,marginTop:6,lineHeight:1.4}}>
              {PERFILES_TARJETA.find(p=>p.id===t.perfil)?.desc||"Configura los días manualmente abajo."}
            </div>

            <div style={{display:"flex",gap:10}}>
              <div style={{flex:1}}>
                <FL>Día de corte</FL>
                <input type="number" inputMode="numeric" min="1" max="31" style={S.input}
                  value={t.dia_corte} onChange={e=>set(i,{dia_corte:e.target.value})}/>
              </div>
              <div style={{flex:1}}>
                <FL>Días para pagar</FL>
                <input type="number" inputMode="numeric" min="0" max="31" style={S.input}
                  value={t.dias_pago} onChange={e=>set(i,{dias_pago:e.target.value,perfil:"custom"})}/>
              </div>
            </div>
            <div style={{...S.infoBox,marginTop:10}}>
              Una compra de hoy se paga a más tardar el <strong>{fmtFechaCorta(vence)}</strong> · {creditoRealDias(hoy,t)} días de crédito
            </div>
          </div>
        );
      })}
      <button onClick={guardar} style={{...S.btnPri,background:ok?VERDE:ROSA}}>
        {ok?"Guardado":"Guardar configuración"}
      </button>
      <div style={{fontSize:11,color:GRIS_TEXT,marginTop:14,lineHeight:1.6}}>
        <strong>Referencia Amex México:</strong><br/>
        • Tarjetas de Negocios (Business, Business Gold, Business Platinum): corte + 20 días naturales, hasta 50 días de financiamiento.<br/>
        • Tarjetas Corporativas (Corporate, Gold, Platinum Corporate): corte + 9 días naturales, hasta 39 días de financiamiento.<br/>
        Confirma tu día de corte en el estado de cuenta o en la app de Amex — es el dato que hace exacto el cálculo.
      </div>
    </Screen>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// INVERSIONISTAS (Groventia Group): lo invertido, lo abonado y la venta
// mensual de Parrot por tienda. Alimenta el tablero del inversionista.
// Tablas: inversiones · abonos_inversionistas · ventas_mensuales
// ══════════════════════════════════════════════════════════════════════════
const CONCEPTOS_INV=[
  {id:"capex",label:"Obra / equipo"},
  {id:"guante",label:"Guante"},
  {id:"capital_trabajo",label:"Capital de trabajo"},
  {id:"otro",label:"Otro"},
];
const mesActual=()=>todayISO().slice(0,7);
const mesAnterior=()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.toISOString().slice(0,7);};
// Lee la hoja "Resumen" del Reporte de ventas de Parrot (Concepto | Monto)
const leerResumenParrot=(wb)=>{
  const hoja=wb.Sheets["Resumen"]||wb.Sheets[wb.SheetNames.find(n=>norm(n)==="resumen")]||wb.Sheets[wb.SheetNames[0]];
  const filas=XLSX.utils.sheet_to_json(hoja,{header:1,raw:true});
  const buscar=(etiqueta)=>{
    const f=filas.find(r=>norm(r?.[0])===norm(etiqueta));
    if(!f)return null;
    const v=f.slice(1).find(c=>c!==null&&c!==""&&!isNaN(parseFloat(String(c).replace(/[$,]/g,""))));
    return v==null?null:parseFloat(String(v).replace(/[$,]/g,""));
  };
  return{
    venta_bruta:buscar("Venta bruta"),
    descuentos:buscar("Descuentos totales")??0,
    venta_total:buscar("Venta total"),
    venta_neta:buscar("Venta neta"),
  };
};

function InversionistasView({sucursalesRaw,ventasRaw,usuarioActual,setView}){
  const sucG2=sucursalesRaw.filter(s=>empresaDe(s)==="G2");
  const sucName=(id)=>sucursalesRaw.find(s=>s.id===id)?.nombre||"—";
  const[tab,setTab]=useState("resumen");
  const[inv,setInv]=useState([]);
  const[abo,setAbo]=useState([]);
  const[vm,setVm]=useState([]);
  const[err,setErr]=useState(null);
  const[ok,setOk]=useState(null);
  const sucDefault=sucG2.length===1?sucG2[0].id:null;
  const INV0={fecha:todayISO(),sucursal_id:sucDefault,inversionista:"",concepto:"capex",monto:"",recuperable:true,nota:""};
  const ABO0={fecha:todayISO(),mes:mesAnterior(),sucursal_id:sucDefault,inversionista:"",tipo:"recuperacion",monto:"",forma:"Transferencia",referencia:"",nota:""};
  const[fi,setFi]=useState(INV0);
  const[fa,setFa]=useState(ABO0);
  const[pMes,setPMes]=useState(mesAnterior());
  const[pSuc,setPSuc]=useState(sucDefault);
  const[pDatos,setPDatos]=useState(null);
  const[pArchivo,setPArchivo]=useState("");
  const pRef=useRef();

  const cargar=async()=>{
    const[a,b,c]=await Promise.all([
      sb.from("inversiones").select("*").order("fecha",{ascending:false}),
      sb.from("abonos_inversionistas").select("*").order("fecha",{ascending:false}),
      sb.from("ventas_mensuales").select("*").order("mes",{ascending:false}),
    ]);
    if(a.error||b.error||c.error){setErr("No se pudo cargar la información. Revisa tu conexión.");return;}
    setInv(a.data||[]);setAbo(b.data||[]);setVm(c.data||[]);
  };
  useEffect(()=>{cargar();},[]);
  const aviso=(t)=>{setOk(t);setTimeout(()=>setOk(null),1600);};
  const inversionistas=[...new Set([...inv,...abo].map(x=>x.inversionista).filter(Boolean))];

  // ── Guardar ──
  const guardarInv=async()=>{
    setErr(null);
    if(!fi.sucursal_id)return setErr("Elige la tienda.");
    if(!(num(fi.monto)>0))return setErr("Pon el monto invertido.");
    const{error}=await sb.from("inversiones").insert({...fi,monto:num(fi.monto),inversionista:fi.inversionista.trim()||null,nota:fi.nota.trim()||null,quien:usuarioActual});
    if(error)return setErr("No se guardó: "+error.message);
    setFi({...INV0,sucursal_id:fi.sucursal_id,inversionista:fi.inversionista});aviso("Inversión guardada");cargar();
  };
  const guardarAbo=async()=>{
    setErr(null);
    if(!fa.sucursal_id)return setErr("Elige la tienda.");
    if(!(num(fa.monto)>0))return setErr("Pon el monto abonado.");
    const{error}=await sb.from("abonos_inversionistas").insert({...fa,monto:num(fa.monto),inversionista:fa.inversionista.trim()||null,referencia:fa.referencia.trim()||null,nota:fa.nota.trim()||null,quien:usuarioActual});
    if(error)return setErr("No se guardó: "+error.message);
    setFa({...ABO0,sucursal_id:fa.sucursal_id,inversionista:fa.inversionista});aviso("Abono guardado");cargar();
  };
  const borrar=async(tabla,id)=>{
    if(!window.confirm("¿Seguro que quieres eliminar este registro?"))return;
    const{error}=await sb.from(tabla).delete().eq("id",id);
    if(error)return setErr("No se pudo eliminar: "+error.message);
    cargar();
  };

  // ── Parrot ──
  const leerArchivo=async(file)=>{
    setErr(null);setPDatos(null);
    if(!file)return;
    try{
      const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
      const d=leerResumenParrot(wb);
      if(d.venta_bruta==null||d.venta_total==null){setErr("No encontré la hoja Resumen con Venta bruta y Venta total. ¿Es el Reporte de ventas de Parrot?");return;}
      setPDatos(d);setPArchivo(file.name);
    }catch(e){setErr("No se pudo leer el archivo: "+e.message);}
  };
  const yaExiste=vm.find(v=>v.mes===pMes&&v.sucursal_id===pSuc);
  const efectivoMes=ventasRaw.filter(v=>v.sucursal_id===pSuc&&monthKey(v.fecha)===pMes).reduce((s,v)=>s+num(v.efectivo),0);
  const guardarParrot=async()=>{
    setErr(null);
    if(!pSuc)return setErr("Elige la tienda.");
    if(!pDatos)return setErr("Sube el archivo de Parrot.");
    if(yaExiste&&!window.confirm(`Ya hay venta de ${sucName(pSuc)} para ${monthLabel(pMes)}. ¿La reemplazo con este archivo?`))return;
    const{error}=await sb.from("ventas_mensuales").upsert({mes:pMes,sucursal_id:pSuc,...pDatos,archivo:pArchivo,quien:usuarioActual},{onConflict:"mes,sucursal_id"});
    if(error)return setErr("No se guardó: "+error.message);
    setPDatos(null);setPArchivo("");if(pRef.current)pRef.current.value="";
    aviso("Venta del mes guardada");cargar();
  };

  // ── Resumen por tienda ──
  const filas=sucG2.map(s=>{
    const invertido=inv.filter(i=>i.sucursal_id===s.id&&i.recuperable).reduce((t,i)=>t+num(i.monto),0);
    const recuperado=abo.filter(a=>a.sucursal_id===s.id&&a.tipo==="recuperacion").reduce((t,a)=>t+num(a.monto),0);
    const dividendos=abo.filter(a=>a.sucursal_id===s.id&&a.tipo==="dividendo").reduce((t,a)=>t+num(a.monto),0);
    const meta=invertido*0.5;
    return{s,invertido,meta,recuperado,dividendos,pct:meta>0?Math.min(100,recuperado/meta*100):0};
  });
  const T=filas.reduce((t,f)=>({invertido:t.invertido+f.invertido,meta:t.meta+f.meta,recuperado:t.recuperado+f.recuperado,dividendos:t.dividendos+f.dividendos}),{invertido:0,meta:0,recuperado:0,dividendos:0});
  const pctT=T.meta>0?Math.min(100,T.recuperado/T.meta*100):0;

  const Barra=({pct})=>(
    <div style={{height:10,borderRadius:99,background:"#F6DDE5",overflow:"hidden",marginTop:8}}>
      <div style={{width:`${pct}%`,height:"100%",background:ROSA,borderRadius:99}}/>
    </div>
  );
  const SucPicker=({value,onChange})=>(
    sucG2.length===0
      ?<div style={S.infoBox}>Todavía no hay tiendas de Groventia Group. Créalas en Sucursales con empresa G2.</div>
      :<div style={S.chipRow}>{sucG2.map(s=><Chip key={s.id} active={value===s.id} color={ROSA} onClick={()=>onChange(s.id)}>{s.emoji} {s.nombre}{s.activa?"":" (por abrir)"}</Chip>)}</div>
  );
  const Fila=({titulo,sub,monto,onDelete})=>(
    <div style={{...S.card,display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontWeight:800,fontSize:14,color:GRIS_DARK}}>{titulo}</div>
        <div style={{fontSize:12,color:GRIS_TEXT,marginTop:2}}>{sub}</div>
      </div>
      <div style={{fontWeight:900,fontSize:15,color:GRIS_DARK}}>{fmtMXN(monto)}</div>
      <button onClick={onDelete} aria-label="Eliminar" style={{background:"none",border:"none",color:"#C58E99",fontSize:18,cursor:"pointer",padding:6}}>✕</button>
    </div>
  );

  return(
    <Screen title="Inversionistas" onBack={()=>setView("inicio")}>
      <div style={{...S.chipRow,marginBottom:6}}>
        {[["resumen","Resumen"],["inversiones","Invertido"],["abonos","Abonos"],["parrot","Venta Parrot"]].map(([k,l])=>
          <Chip key={k} active={tab===k} color={GRIS_DARK} onClick={()=>{setTab(k);setErr(null);}}>{l}</Chip>)}
      </div>
      {err&&<div style={S.errorBanner}>{err}</div>}
      {ok&&<div style={{...S.infoBox,marginTop:8}}>✓ {ok}</div>}

      {tab==="resumen"&&<>
        <div style={{...S.heroCard,marginTop:14}}>
          <div style={{fontSize:12,opacity:0.8,fontWeight:700,textTransform:"uppercase",letterSpacing:0.6}}>Recuperación preferente · 50%</div>
          <div style={{fontSize:32,fontWeight:900,marginTop:6}}>{fmtMXN(T.recuperado)}</div>
          <div style={{fontSize:13,opacity:0.85}}>de {fmtMXN(T.meta)} · {pctT.toFixed(1)}%</div>
          <div style={{height:10,borderRadius:99,background:"rgba(255,255,255,0.25)",overflow:"hidden",marginTop:12}}>
            <div style={{width:`${pctT}%`,height:"100%",background:BLANCO}}/>
          </div>
          <div style={{display:"flex",gap:18,marginTop:14,fontSize:12}}>
            <div><div style={{opacity:0.7}}>Invertido</div><div style={{fontWeight:800,fontSize:14}}>{fmtMXN(T.invertido)}</div></div>
            <div><div style={{opacity:0.7}}>Dividendos pagados</div><div style={{fontWeight:800,fontSize:14}}>{fmtMXN(T.dividendos)}</div></div>
          </div>
        </div>
        <ST>Por tienda</ST>
        {filas.length===0&&<Empty>Sin tiendas de Groventia Group</Empty>}
        {filas.map(f=>(
          <div key={f.s.id} style={{...S.card,marginBottom:10}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
              <div style={{fontWeight:900,fontSize:15}}>{f.s.emoji} {f.s.nombre}</div>
              <div style={{fontWeight:900,color:ROSA}}>{f.pct.toFixed(0)}%</div>
            </div>
            <Barra pct={f.pct}/>
            <div style={{fontSize:12,color:GRIS_MED,marginTop:8,lineHeight:1.6}}>
              Invertido {fmtMXN(f.invertido)} · Recuperado {fmtMXN(f.recuperado)} de {fmtMXN(f.meta)}
              {f.dividendos>0&&<> · Dividendos {fmtMXN(f.dividendos)}</>}
            </div>
          </div>
        ))}
        <ST>Venta mensual (Parrot)</ST>
        {vm.filter(v=>sucG2.some(s=>s.id===v.sucursal_id)).length===0&&<Empty>Aún no se ha subido ningún mes</Empty>}
        {vm.filter(v=>sucG2.some(s=>s.id===v.sucursal_id)).map(v=>(
          <div key={v.id} style={{...S.card,display:"flex",justifyContent:"space-between",marginBottom:8}}>
            <div><div style={{fontWeight:800,fontSize:14}}>{monthLabel(v.mes)}</div><div style={{fontSize:12,color:GRIS_TEXT}}>{sucName(v.sucursal_id)}</div></div>
            <div style={{textAlign:"right"}}><div style={{fontWeight:900}}>{fmtMXN(num(v.venta_total))}</div><div style={{fontSize:11,color:GRIS_TEXT}}>bruta {fmtMXN(num(v.venta_bruta))}</div></div>
          </div>
        ))}
      </>}

      {tab==="inversiones"&&<>
        <FL>Tienda</FL><SucPicker value={fi.sucursal_id} onChange={id=>setFi({...fi,sucursal_id:id})}/>
        <FL>Concepto</FL>
        <div style={S.chipRow}>{CONCEPTOS_INV.map(c=><Chip key={c.id} active={fi.concepto===c.id} color={ROSA} onClick={()=>setFi({...fi,concepto:c.id})}>{c.label}</Chip>)}</div>
        <FL>Monto</FL><input type="number" inputMode="decimal" style={S.input} value={fi.monto} onChange={e=>setFi({...fi,monto:e.target.value})} placeholder="$0"/>
        <FL>Fecha</FL><input type="date" style={S.input} value={fi.fecha} onChange={e=>setFi({...fi,fecha:e.target.value})}/>
        <FL>Inversionista</FL><input list="lf-inversionistas" style={S.input} value={fi.inversionista} onChange={e=>setFi({...fi,inversionista:e.target.value})} placeholder="Nombre o sociedad"/>
        <label style={{display:"flex",alignItems:"center",gap:10,marginTop:16,fontSize:14,color:GRIS_MED}}>
          <input type="checkbox" checked={fi.recuperable} onChange={e=>setFi({...fi,recuperable:e.target.checked})} style={{width:20,height:20}}/>
          Cuenta para la recuperación del 50%
        </label>
        <FL>Nota</FL><input style={S.input} value={fi.nota} onChange={e=>setFi({...fi,nota:e.target.value})} placeholder="Opcional"/>
        <button onClick={guardarInv} style={{...S.btnPri,background:ROSA}}>Guardar inversión</button>
        <ST>Registrado</ST>
        {inv.length===0&&<Empty>Sin inversiones registradas</Empty>}
        {inv.map(i=><Fila key={i.id} titulo={`${sucName(i.sucursal_id)} · ${CONCEPTOS_INV.find(c=>c.id===i.concepto)?.label||i.concepto}`}
          sub={`${fmtFechaCorta(i.fecha)} ${i.fecha.slice(0,4)}${i.inversionista?` · ${i.inversionista}`:""}${i.recuperable?"":" · no recuperable"}`}
          monto={num(i.monto)} onDelete={()=>borrar("inversiones",i.id)}/>)}
      </>}

      {tab==="abonos"&&<>
        <FL>Tienda</FL><SucPicker value={fa.sucursal_id} onChange={id=>setFa({...fa,sucursal_id:id})}/>
        <FL>Tipo</FL>
        <div style={S.chipRow}>
          <Chip active={fa.tipo==="recuperacion"} color={ROSA} onClick={()=>setFa({...fa,tipo:"recuperacion"})}>Recuperación del 50%</Chip>
          <Chip active={fa.tipo==="dividendo"} color={ROSA} onClick={()=>setFa({...fa,tipo:"dividendo"})}>Dividendo</Chip>
        </div>
        <FL>Monto</FL><input type="number" inputMode="decimal" style={S.input} value={fa.monto} onChange={e=>setFa({...fa,monto:e.target.value})} placeholder="$0"/>
        <div style={{display:"flex",gap:10}}>
          <div style={{flex:1}}><FL>Fecha de pago</FL><input type="date" style={S.input} value={fa.fecha} onChange={e=>setFa({...fa,fecha:e.target.value})}/></div>
          <div style={{flex:1}}><FL>Mes que paga</FL><input type="month" style={S.input} value={fa.mes} onChange={e=>setFa({...fa,mes:e.target.value})}/></div>
        </div>
        <FL>Inversionista</FL><input list="lf-inversionistas" style={S.input} value={fa.inversionista} onChange={e=>setFa({...fa,inversionista:e.target.value})} placeholder="Nombre o sociedad"/>
        <FL>Referencia / rastreo SPEI</FL><input style={S.input} value={fa.referencia} onChange={e=>setFa({...fa,referencia:e.target.value})} placeholder="Opcional"/>
        <FL>Nota</FL><input style={S.input} value={fa.nota} onChange={e=>setFa({...fa,nota:e.target.value})} placeholder="Opcional"/>
        <button onClick={guardarAbo} style={{...S.btnPri,background:ROSA}}>Guardar abono</button>
        <ST>Registrado</ST>
        {abo.length===0&&<Empty>Sin abonos registrados</Empty>}
        {abo.map(a=><Fila key={a.id} titulo={`${sucName(a.sucursal_id)} · ${a.tipo==="dividendo"?"Dividendo":"Recuperación"}`}
          sub={`Pagado ${fmtFechaCorta(a.fecha)}${a.mes?` · mes ${monthLabel(a.mes)}`:""}${a.inversionista?` · ${a.inversionista}`:""}`}
          monto={num(a.monto)} onDelete={()=>borrar("abonos_inversionistas",a.id)}/>)}
      </>}

      {tab==="parrot"&&<>
        <div style={{...S.infoBox,marginTop:14,lineHeight:1.5}}>
          Sube el <strong>Reporte de ventas</strong> de Parrot del mes completo (del 1 al último día), uno por tienda. Elige primero la tienda, porque el archivo no lo dice.
        </div>
        <FL>Mes</FL><input type="month" style={S.input} value={pMes} onChange={e=>setPMes(e.target.value)}/>
        <FL>Tienda</FL><SucPicker value={pSuc} onChange={setPSuc}/>
        <FL>Archivo de Parrot (.xlsx)</FL>
        <input ref={pRef} type="file" accept=".xlsx,.xls" onChange={e=>leerArchivo(e.target.files?.[0])} style={{...S.input,padding:10}}/>
        {pDatos&&(
          <div style={{...S.card,marginTop:14,lineHeight:1.8,fontSize:14}}>
            <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:GRIS_TEXT}}>Venta bruta</span><strong>{fmtMXN(pDatos.venta_bruta)}</strong></div>
            <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:GRIS_TEXT}}>Descuentos</span><strong>{fmtMXN(pDatos.descuentos)}</strong></div>
            <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:GRIS_TEXT}}>Venta total</span><strong>{fmtMXN(pDatos.venta_total)}</strong></div>
            <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:GRIS_TEXT}}>Venta neta sin IVA</span><strong>{fmtMXN(pDatos.venta_neta)}</strong></div>
            <div style={{borderTop:"1px solid #F3D9DF",marginTop:8,paddingTop:8,fontSize:12,color:GRIS_MED}}>
              Efectivo capturado en el app este mes: <strong>{fmtMXN(efectivoMes)}</strong>
              {pDatos.venta_total>0&&<> ({(efectivoMes/pDatos.venta_total*100).toFixed(0)}% de la venta total)</>}
            </div>
          </div>
        )}
        {yaExiste&&<div style={{...S.alertaBanner,marginTop:10}}>Ya hay venta guardada de este mes y tienda ({fmtMXN(num(yaExiste.venta_total))}). Si guardas, se reemplaza.</div>}
        <button onClick={guardarParrot} disabled={!pDatos} style={{...S.btnPri,background:pDatos?ROSA:"#EAC6CE",cursor:pDatos?"pointer":"default"}}>Guardar venta del mes</button>
        <ST>Meses guardados</ST>
        {vm.length===0&&<Empty>Aún no se ha subido ningún mes</Empty>}
        {vm.map(v=><Fila key={v.id} titulo={`${monthLabel(v.mes)} · ${sucName(v.sucursal_id)}`}
          sub={`Bruta ${fmtMXN(num(v.venta_bruta))} · desc. ${fmtMXN(num(v.descuentos))}${v.archivo?` · ${v.archivo}`:""}`}
          monto={num(v.venta_total)} onDelete={()=>borrar("ventas_mensuales",v.id)}/>)}
      </>}

      <datalist id="lf-inversionistas">{inversionistas.map(n=><option key={n} value={n}/>)}</datalist>
    </Screen>
  );
}

function PestanasResumen({activa,setView}){
  const b=(sel)=>({minHeight:42,borderRadius:10,border:"none",background:sel?BLANCO:"transparent",color:sel?ROSA_DARK:GRIS_MED,fontSize:13.5,fontWeight:sel?700:600,cursor:"pointer",fontFamily:"inherit"});
  return(
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",background:LINEA,borderRadius:12,padding:3,marginBottom:14}}>
      <button style={b(activa==="mes")} onClick={()=>setView("resumen")}>El mes</button>
      <button style={b(activa==="tend")} onClick={()=>setView("analitica")}>Tendencias</button>
    </div>
  );
}
function Screen({title,onBack,action,children}){
  return(
    <div style={{...S.root,paddingBottom:40}}>
      <div style={S.screenHeader}>
        <button onClick={onBack} style={S.backBtn}>‹</button>
        <div style={S.screenTitle}>{title}</div>
        <div>{action||<div style={{width:36}}/>}</div>
      </div>
      <div style={{padding:"12px 16px 40px"}}>{children}</div>
    </div>
  );
}

function GastoRow({g,onDelete,onEdit,inusual,canEdit,canSeeNumbers=true,sucursalLabel=null,cats=CATS_DEFAULT,onTicket=null}){
  const ticketRef=useRef(null);
  const[subiendo,setSubiendo]=useState(false);
  const cat=cats.find(c=>c.id===g.cat)||cats.find(c=>c.id==="otros")||CATS_DEFAULT[10];
  const[confirm,setConfirm]=useState(false);
  const[showFoto,setShowFoto]=useState(false);
  const isPendiente=g.tipo_pago==="credito"&&!g.pagado;
  const isVencido=isPendiente&&g.fecha_vencimiento&&g.fecha_vencimiento<todayISO();
  const etiqueta=(txt,fuerte)=><span style={{fontSize:11,background:fuerte?ROSA:"#FDEEF1",color:fuerte?BLANCO:ROSA_DARK,borderRadius:6,padding:"2px 7px",fontWeight:700}}>{txt}</span>;
  const lnk={fontSize:12.5,fontWeight:700,color:ROSA,background:"none",border:"none",cursor:"pointer",padding:"6px 0",fontFamily:"inherit"};
  return(
    <div style={{background:BLANCO,borderRadius:14,padding:"12px 14px",border:`1px solid ${isVencido?ROSA:LINEA}`,marginBottom:8}}>
      <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
            <span style={{fontWeight:700,fontSize:14.5,color:GRIS_DARK}}>{g.concepto}</span>
            {sucursalLabel&&etiqueta(sucursalLabel.nombre)}
            {inusual&&etiqueta("monto alto")}
            {isPendiente&&etiqueta(isVencido?"vencido":"a crédito",isVencido)}
            {g.pagado&&g.tipo_pago==="credito"&&etiqueta("pagado")}
          </div>
          <div style={{fontSize:12.5,color:GRIS_MED,marginTop:3}}>{fmtDia(g.fecha)} · {cat.label} · {g.forma}{g.quien?` · ${g.quien==="Andres"?"Andrés":g.quien}`:""}</div>
          {g.fecha_vencimiento&&isPendiente&&<div style={{fontSize:12.5,color:ROSA,fontWeight:700,marginTop:2}}>Vence el {fmtDia(g.fecha_vencimiento)}</div>}
          {g.nota&&<div style={{fontSize:12.5,color:GRIS_DARK,marginTop:3,whiteSpace:"pre-line"}}>{g.nota}</div>}
          <div style={{display:"flex",gap:14,flexWrap:"wrap",marginTop:2}}>
            {g.foto?<button onClick={()=>setShowFoto(!showFoto)} style={lnk}>{showFoto?"Ocultar ticket":"Ver ticket"}</button>
              :onTicket
                ?<><input ref={ticketRef} type="file" accept="image/*,application/pdf" style={{display:"none"}}
                     onChange={async e=>{const f=e.target.files[0];if(!f)return;setSubiendo(true);await onTicket(g,f);setSubiendo(false);}}/>
                   <button disabled={subiendo} onClick={()=>ticketRef.current&&ticketRef.current.click()} style={lnk}>{subiendo?"Subiendo…":"Subir ticket"}</button></>
                :<span style={{fontSize:12.5,color:GRIS_TEXT,padding:"6px 0"}}>Sin ticket</span>}
            {canEdit&&<button onClick={()=>onEdit&&onEdit(g)} style={lnk}>Editar</button>}
            {canEdit&&(confirm
              ?<button onClick={()=>{onDelete(g.id);setConfirm(false);}} style={{...lnk,background:ROSA,color:BLANCO,borderRadius:8,padding:"6px 10px"}}>Sí, borrar</button>
              :<button onClick={()=>setConfirm(true)} style={{...lnk,color:GRIS_MED}}>Borrar</button>)}
          </div>
          {g.foto&&showFoto&&(
            g.foto.match(/\.pdf(\?|$)/i)
              ?<a href={g.foto} target="_blank" rel="noreferrer"
                  style={{display:"block",marginTop:6,padding:"10px 12px",background:"#FDEEF1",borderRadius:8,border:`1px solid ${LINEA2}`,fontSize:13,fontWeight:700,color:ROSA,textDecoration:"none"}}>
                  Abrir PDF del ticket
                </a>
              :<img src={g.foto} alt="Ticket" style={{width:"100%",borderRadius:8,marginTop:6,objectFit:"cover",maxHeight:160}}/>
          )}
        </div>
        {canSeeNumbers&&<div style={{fontFamily:LILITA,color:ROSA_DARK,fontSize:17,flexShrink:0}}>{fmtMXN(g.monto)}</div>}
      </div>
    </div>
  );
}

// Aviso flotante con botón opcional (p. ej. "Deshacer"). Funciona en cualquier pantalla.
function avisoFlotante(texto,accion,fn){
  const viejo=document.getElementById("lf-aviso");if(viejo)viejo.remove();
  const d=document.createElement("div");d.id="lf-aviso";
  d.style.cssText="position:fixed;left:16px;right:16px;bottom:90px;max-width:480px;margin:0 auto;background:#1A1A1A;color:#fff;border-radius:14px;padding:13px 16px;font:600 14px system-ui,sans-serif;display:flex;align-items:center;gap:12px;z-index:9999;box-shadow:0 10px 30px rgba(0,0,0,.35)";
  const t=document.createElement("span");t.textContent=texto;t.style.flex="1";d.appendChild(t);
  if(accion&&fn){const b=document.createElement("button");b.textContent=accion;b.style.cssText="background:#A6182E;color:#fff;border:none;border-radius:10px;padding:8px 14px;font-weight:800;font-size:13px;cursor:pointer";
    b.onclick=()=>{d.remove();fn();};d.appendChild(b);}
  document.body.appendChild(d);setTimeout(()=>{if(d.parentNode)d.remove();},accion?7000:3000);
}

function BorrarEnEditar({onBorrar}){
  const[seguro,setSeguro]=useState(false);
  return seguro
    ?<div style={{display:"flex",gap:10,marginTop:12}}>
        <button onClick={()=>setSeguro(false)} style={{...S.btnSec,flex:1,marginTop:0}}>Cancelar</button>
        <button onClick={onBorrar} style={{...S.btnPri,flex:1,marginTop:0,background:"#A6182E"}}>Sí, borrar</button>
      </div>
    :<button onClick={()=>setSeguro(true)} style={{width:"100%",marginTop:12,padding:"14px 0",borderRadius:14,border:"1.5px solid #EAC6CE",background:"#fff",color:"#A6182E",fontWeight:800,fontSize:15,cursor:"pointer",fontFamily:"inherit"}}>Borrar este gasto</button>;
}

// Papelera: gastos borrados de los últimos 60 días, con quién lo borró, y botón para recuperarlos
function Papelera({sb,onBack,onRecuperar,mkSucLabel,cats}){
  const[lista,setLista]=useState(null);
  const cargar=async()=>{
    const desde=new Date(Date.now()-60*864e5).toISOString();
    const{data}=await sb.from("gastos").select("*").not("borrado_at","is",null).gte("borrado_at",desde).order("borrado_at",{ascending:false});
    setLista(data||[]);
  };
  useEffect(()=>{cargar();},[]);
  return(
    <Screen title="Papelera" onBack={onBack}>
      <div style={{fontSize:13,color:GRIS_TEXT,margin:"4px 0 14px",lineHeight:1.5}}>Lo que se borra queda aquí 60 días. No cuenta en totales ni en pagos. Si se borró por error, dale <b>Recuperar</b>.</div>
      {lista===null&&<Empty>Cargando…</Empty>}
      {lista&&lista.length===0&&<Empty>No hay nada borrado</Empty>}
      {(lista||[]).map(g=>{const cat=cats.find(c=>c.id===g.cat)||CATS_DEFAULT[10];const su=mkSucLabel?mkSucLabel(g.sucursal_id):null;
        return<div key={g.id} style={{...S.card,marginBottom:8,display:"flex",gap:10,alignItems:"center",opacity:.92}}>
          <div style={{fontSize:22}}>{cat.emoji}</div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontWeight:700,fontSize:14}}>{g.concepto} <span style={{fontWeight:900,color:cat.color}}>{fmtMXN(g.monto)}</span></div>
            <div style={{fontSize:11,color:GRIS_TEXT}}>{g.fecha}{su?" · "+su.nombre:""}{g.quien?" · "+g.quien:""}</div>
            <div style={{fontSize:11,color:"#A6182E"}}>Borrado por {g.borrado_por||"—"} · {String(g.borrado_at).slice(0,16).replace("T"," ")}</div>
          </div>
          <button onClick={async()=>{await onRecuperar(g.id);cargar();}} style={{background:VERDE_BG,color:VERDE,border:"1.5px solid #EAC6CE",borderRadius:10,padding:"8px 12px",fontWeight:800,fontSize:12,cursor:"pointer"}}>↩︎ Recuperar</button>
        </div>;})}
    </Screen>
  );
}

function ExportBtn({onClick,label="Excel"}){
  return<button onClick={onClick} style={{display:"flex",alignItems:"center",gap:4,background:VERDE_BG,color:VERDE,border:"1.5px solid #EAC6CE",borderRadius:10,padding:"6px 12px",fontSize:12,fontWeight:700,cursor:"pointer"}}>{label}</button>;
}
function Chip({children,active,color,onClick}){
  return<button onClick={onClick} style={{padding:"0 14px",minHeight:44,borderRadius:22,border:`1.5px solid ${active?ROSA:LINEA2}`,background:active?ROSA:BLANCO,color:active?BLANCO:GRIS_DARK,fontSize:13.5,fontWeight:active?700:600,cursor:"pointer",fontFamily:"inherit"}}>{children}</button>;
}
function FL({children}){return<div style={{fontSize:12.5,fontWeight:600,color:GRIS_MED,marginTop:16,marginBottom:6}}>{children}</div>;}
function ST({children}){return<div style={{fontFamily:LILITA,fontSize:17,color:ROSA_DARK,margin:"20px 0 8px"}}>{children}</div>;}
function Empty({children}){return<div style={{textAlign:"center",color:"#C58E99",fontSize:15,padding:"40px 0"}}>{children}</div>;}
function NavBtn({icon,label,onClick}){
  return<button onClick={onClick} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",padding:"10px 0 16px",background:"none",border:"none",cursor:"pointer",color:GRIS_MED}}>
    <span style={{fontSize:24}}>{icon}</span><span style={{fontSize:10,marginTop:2,fontWeight:600}}>{label}</span>
  </button>;
}

const S={
  root:{maxWidth:430,margin:"0 auto",minHeight:"100vh",background:ROSA_BG,fontFamily:"'DM Sans',system-ui,-apple-system,sans-serif",color:GRIS_DARK,paddingBottom:90},
  header:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"18px 18px 10px",background:BLANCO},
  headerTitle:{fontSize:20,fontWeight:900,color:GRIS_DARK,letterSpacing:-0.5},
  headerSub:{fontSize:11,color:GRIS_TEXT},
  hero:{margin:"0 0 16px",background:`linear-gradient(140deg,${ROSA} 0%,${ROSA_DARK} 100%)`,padding:"24px 20px 20px",color:BLANCO},
  heroDate:{fontSize:13,color:"rgba(255,255,255,0.7)",marginBottom:8,textTransform:"capitalize"},
  heroAmount:{fontSize:44,fontWeight:900,letterSpacing:-2,lineHeight:1},
  heroStats:{display:"flex",alignItems:"center",marginTop:20,background:"rgba(0,0,0,0.12)",borderRadius:14,padding:"12px 16px",gap:8},
  heroStat:{flex:1,textAlign:"center"},
  heroStatNum:{fontSize:15,fontWeight:900},
  heroStatLabel:{fontSize:9,color:"rgba(255,255,255,0.6)",marginTop:2},
  heroCard:{background:`linear-gradient(135deg,${ROSA},${ROSA_DARK})`,borderRadius:18,padding:"22px 20px",color:BLANCO,marginBottom:20,boxShadow:"0 8px 28px rgba(166,24,46,0.22)"},
  fabBig:{display:"flex",alignItems:"center",justifyContent:"center",gap:10,width:"100%",padding:"18px 0",color:BLANCO,border:"none",borderRadius:18,cursor:"pointer",background:`linear-gradient(135deg,${ROSA},${ROSA_DARK})`,boxShadow:"0 8px 24px rgba(166,24,46,0.35)",fontSize:16,fontWeight:700,fontFamily:"inherit"},
  fabMini:{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"14px 0",color:BLANCO,border:"none",borderRadius:16,cursor:"pointer",fontSize:13,fontWeight:700,fontFamily:"inherit"},
  bottomNav:{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:430,background:BLANCO,borderTop:"1px solid #F3D9DF",display:"flex",boxShadow:"0 -4px 20px rgba(0,0,0,0.07)",zIndex:100},
  screenHeader:{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 16px",background:BLANCO,borderBottom:`1px solid ${LINEA}`,position:"sticky",top:0,zIndex:10},
  screenTitle:{fontFamily:LILITA,fontWeight:400,fontSize:19,color:ROSA_DARK},
  backBtn:{width:44,height:44,borderRadius:12,background:GRIS_LIGHT,border:"none",cursor:"pointer",fontSize:26,color:ROSA_DARK,display:"flex",alignItems:"center",justifyContent:"center"},
  catGrid:{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:4},
  catBtn:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"10px 4px",borderRadius:13,cursor:"pointer",minHeight:72,transition:"all 0.15s ease",fontFamily:"inherit"},
  chipRow:{display:"flex",flexWrap:"wrap",gap:8},
  input:{width:"100%",padding:"13px 14px",border:`1.5px solid ${LINEA2}`,borderRadius:13,fontSize:15,color:GRIS_DARK,background:BLANCO,outline:"none",boxSizing:"border-box",fontFamily:"inherit"},
  btnPri:{width:"100%",padding:"17px 0",color:BLANCO,border:"none",borderRadius:14,cursor:"pointer",fontSize:16,fontWeight:800,marginTop:24,fontFamily:"inherit",boxShadow:"0 6px 20px rgba(166,24,46,0.28)",transition:"background 0.3s"},
  btnSec:{width:"100%",padding:"13px 0",color:GRIS_MED,border:"1.5px solid #EAC6CE",borderRadius:13,cursor:"pointer",fontSize:14,fontWeight:700,background:GRIS_LIGHT,fontFamily:"inherit"},
  card:{background:BLANCO,borderRadius:14,padding:"12px 14px",border:`1px solid ${LINEA}`},
  catRow:{display:"flex",alignItems:"center",gap:12,background:BLANCO,borderRadius:14,padding:"12px 14px",marginBottom:8,boxShadow:"0 2px 8px rgba(0,0,0,0.04)"},
  catEmoji:{width:42,height:42,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20},
  personaRow:{display:"flex",alignItems:"center",gap:12,background:BLANCO,borderRadius:14,padding:"12px 14px",marginBottom:8,boxShadow:"0 2px 8px rgba(0,0,0,0.04)"},
  personaAvatar:{width:38,height:38,borderRadius:"50%",background:`${ROSA}22`,color:ROSA,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:16,flexShrink:0},
  monthCard:{display:"flex",justifyContent:"space-between",alignItems:"center",width:"100%",background:BLANCO,border:"none",borderRadius:16,padding:"18px 18px",marginBottom:10,cursor:"pointer",boxShadow:"0 2px 10px rgba(0,0,0,0.06)",textAlign:"left",fontFamily:"inherit"},
  dashCard:{background:BLANCO,borderRadius:14,padding:"14px 12px",border:`1px solid ${LINEA}`},
  actionBtn:{padding:"11px 0",borderRadius:12,border:"1.5px solid",cursor:"pointer",fontSize:13,fontWeight:700,fontFamily:"inherit",textAlign:"center"},
  alertaBanner:{background:AMBAR_BG,color:AMBAR,borderRadius:10,padding:"10px 14px",fontSize:13,fontWeight:700,border:`1px solid ${AMBAR}`},
  errorBanner:{background:"#FDEEF1",color:"#A6182E",borderRadius:10,padding:"10px 14px",fontSize:13,fontWeight:700,marginTop:8,border:"1px solid #EAC6CE"},
  infoBox:{background:AZUL_BG,color:AZUL,borderRadius:10,padding:"10px 14px",fontSize:13,fontWeight:600},
};

// ── EDITABLE VENTAS EN CUADRE ─────────────────────────────────────────────────
function EditableVentasDias({diasPendientes,ventas,rForm,setRForm,setSelVentaDia,setView,onVentaUpdated,sucursalId=null}){
  const[editando,setEditando]=useState(null); // fecha
  const[nuevoMonto,setNuevoMonto]=useState("");
  const[nuevoQuien,setNuevoQuien]=useState("");
  const[saving,setSaving]=useState(false);
  const[savedFecha,setSavedFecha]=useState(null);

  const guardarEdicion=async(fecha)=>{
    if(!nuevoMonto)return;
    setSaving(true);
    // Buscar venta existente para esta fecha+sucursal
    let q=sb.from("ventas").select("id").eq("fecha",fecha);
    if(sucursalId)q=q.eq("sucursal_id",sucursalId);
    const{data:existing}=await q.limit(1);
    if(existing&&existing.length>0){
      await sb.from("ventas").update({efectivo:parseFloat(nuevoMonto),quien:nuevoQuien||undefined}).eq("id",existing[0].id);
    } else {
      const payload={fecha,efectivo:parseFloat(nuevoMonto),quien:nuevoQuien};
      if(sucursalId)payload.sucursal_id=sucursalId;
      await sb.from("ventas").insert([payload]);
    }
    await onVentaUpdated();
    setSaving(false);
    setSavedFecha(fecha);
    setEditando(null);
    setNuevoMonto("");
    setNuevoQuien("");
    setTimeout(()=>setSavedFecha(null),2000);
  };

  return(
    <>
      {diasPendientes.map(fecha=>{
        const v=ventas.find(v=>v.fecha===fecha);
        const sel=rForm.selDias.includes(fecha);
        const isEditing=editando===fecha;
        const wasSaved=savedFecha===fecha;
        return(
          <div key={fecha} style={{borderRadius:14,border:`2px solid ${wasSaved?"#EAC6CE":isEditing?AZUL:sel?VERDE:"#EAC6CE"}`,
            background:wasSaved?VERDE_BG:isEditing?AZUL_BG:sel?VERDE_BG:BLANCO,
            padding:"12px 14px",marginBottom:8,transition:"all 0.2s"}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <button onClick={()=>!isEditing&&setRForm(f=>({...f,selDias:sel?f.selDias.filter(d=>d!==fecha):[...f.selDias,fecha]}))}
                style={{flex:1,background:"none",border:"none",cursor:"pointer",textAlign:"left",fontFamily:"inherit",padding:0}}>
                <div style={{fontWeight:700,fontSize:14,color:wasSaved?VERDE:isEditing?AZUL:sel?VERDE:GRIS_DARK}}>
                  {wasSaved?"":""}{fecha}
                </div>
                <div style={{fontSize:11,color:GRIS_TEXT,marginTop:2}}>
                  {v?`Registró: ${v.quien||"—"} · `:"Sin registro · "}
                  <strong style={{color:v?VERDE:"#A6182E"}}>{v?fmtMXN(efectivoEsperado(v)):"$0"}</strong>
                  {num(v?.salidas)>0&&<span style={{color:"#A6182E"}}> (−{fmtMXN(num(v.salidas))} de salidas)</span>}
                </div>
              </button>
              <button onClick={()=>{
                if(isEditing){setEditando(null);setNuevoMonto("");setNuevoQuien("");}
                else{setEditando(fecha);setNuevoMonto(v?.efectivo?String(v.efectivo):"");setNuevoQuien(v?.quien||"");}
              }} style={{background:isEditing?"#FDEEF1":GRIS_LIGHT,border:"none",borderRadius:8,
                padding:"6px 10px",cursor:"pointer",fontSize:12,
                color:isEditing?"#A6182E":AZUL,fontWeight:700}}>
                {isEditing?"✕ Cancelar":"✏️ Editar"}
              </button>
            </div>

            {isEditing&&(
              <div style={{marginTop:12,paddingTop:12,borderTop:"1px solid #EAC6CE"}}>
                <div style={{fontSize:10,fontWeight:800,color:AZUL,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>
                  Corregir monto del {fecha}
                </div>
                <div style={{position:"relative",marginBottom:8}}>
                  <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",fontSize:18,fontWeight:900,color:VERDE}}>$</span>
                  <input type="number" inputMode="decimal" autoFocus
                    style={{width:"100%",paddingLeft:28,padding:"11px 14px 11px 28px",border:`2px solid ${AZUL}`,
                      borderRadius:10,fontSize:22,fontWeight:900,color:VERDE,background:BLANCO,
                      outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}
                    placeholder="0" value={nuevoMonto}
                    onChange={e=>setNuevoMonto(e.target.value)}/>
                </div>
                <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:10}}>
                  {EQUIPO.map(p=>(
                    <button key={p} onClick={()=>setNuevoQuien(p)}
                      style={{padding:"6px 12px",borderRadius:16,border:"none",
                        background:nuevoQuien===p?AZUL:"#F3D9DF",
                        color:nuevoQuien===p?BLANCO:"#6E4A51",
                        fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
                      {p}
                    </button>
                  ))}
                </div>
                <button onClick={()=>guardarEdicion(fecha)} disabled={saving||!nuevoMonto}
                  style={{width:"100%",padding:"12px 0",color:BLANCO,border:"none",borderRadius:12,
                    cursor:"pointer",fontSize:14,fontWeight:800,fontFamily:"inherit",
                    background:saving?GRIS_MED:AZUL,opacity:!nuevoMonto?0.4:1}}>
                  {saving?"Guardando…":"Guardar corrección"}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

