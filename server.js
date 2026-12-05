/* Dead by Night Project - servidor da loja. Requer Node 18+. Rodar: node server.js
   Variáveis de ambiente:
     PORT        porta (padrão 3000)
     DB_FILE     arquivo do banco (padrão db.json). Em hospedagem, use um disco persistente.
     BASE_URL    endereço público do site, ex.: https://minhaloja.com  (usado no webhook do Pix)
     MP_TOKEN    Access Token do Mercado Pago (gera o Pix de verdade). Sem ele, o Pix fica desativado.
     DEV=1       modo teste: aprova pagamentos sem cobrar (NUNCA use em produção) */
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const makeCore=require("./core.js");
const PORT=process.env.PORT||3000,DBF=process.env.DB_FILE||path.join(__dirname,"db.json");
const MP=process.env.MP_TOKEN,BASE=(process.env.BASE_URL||"").replace(/\/$/,""),DEV=process.env.DEV==="1";
const cat=JSON.parse(fs.readFileSync(path.join(__dirname,"catalog.json"),"utf8"));
let db={users:{},tokens:{},orders:{},codes:{}};
try{db=JSON.parse(fs.readFileSync(DBF,"utf8"))}catch(e){}
let tm;const save=()=>{clearTimeout(tm);tm=setTimeout(()=>{fs.writeFile(DBF+".tmp",JSON.stringify(db),e=>{if(!e)fs.rename(DBF+".tmp",DBF,()=>{})})},300)};
const hash=p=>{const s=crypto.randomBytes(16);return s.toString("hex")+":"+crypto.scryptSync(p,s,32).toString("hex")};
const verify=(p,h)=>{try{const[s,k]=h.split(":");return crypto.timingSafeEqual(crypto.scryptSync(p,Buffer.from(s,"hex"),32),Buffer.from(k,"hex"))}catch(e){return false}};

async function pay(o,u,it){
  if(!MP){if(DEV)return{dev:true,code:"PIX-DE-TESTE-"+o.id};throw new Error("Pagamento por Pix ainda não configurado.")}
  const r=await fetch("https://api.mercadopago.com/v1/payments",{method:"POST",
    headers:{Authorization:"Bearer "+MP,"Content-Type":"application/json","X-Idempotency-Key":o.id},
    body:JSON.stringify({transaction_amount:o.rest/100,description:it.name,payment_method_id:"pix",external_reference:o.id,
      notification_url:BASE?BASE+"/api/webhook":undefined,payer:{email:u.email}})});
  const j=await r.json(),t=j.point_of_interaction&&j.point_of_interaction.transaction_data;
  if(!t)throw new Error("Não foi possível gerar o Pix agora.");
  return{code:t.qr_code,qr:t.qr_code_base64};
}
const core=makeCore({db,catalog:cat.items,missions:cat.missions,now:Date.now,save,hash,verify,pay,dev:DEV,needEmail:!!MP,
  rand:n=>crypto.randomBytes(n)});

const send=(r,s,j)=>{r.writeHead(s,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});r.end(JSON.stringify(j))};
const body=async q=>{let b="";for await(const c of q){b+=c;if(b.length>2e4)throw new Error("big")}return b};
const hits={};setInterval(()=>{for(const k in hits)delete hits[k]},6e4);

http.createServer(async(q,r)=>{
  try{
    const u=new URL(q.url,"http://x");
    if(u.pathname==="/api/webhook"){ // Mercado Pago avisa; confirmamos o pagamento direto na API deles (nunca confie no corpo)
      const raw=await body(q);
      try{
        const id=((JSON.parse(raw||"{}").data)||{}).id||u.searchParams.get("data.id")||u.searchParams.get("id");
        if(id&&MP){
          const p=await(await fetch("https://api.mercadopago.com/v1/payments/"+id,{headers:{Authorization:"Bearer "+MP}})).json();
          const o=db.orders[p.external_reference];
          if(p.status==="approved"&&o&&Math.round(p.transaction_amount*100)===o.rest)core.confirm(o.id);
        }
      }catch(e){}
      return r.writeHead(200).end("ok");
    }
    if(u.pathname.startsWith("/api/")){
      const ip=q.headers["x-forwarded-for"]||q.socket.remoteAddress;
      if(/login|register/.test(u.pathname)&&(hits[ip]=(hits[ip]||0)+1)>20)return send(r,429,{error:"Muitas tentativas. Aguarde um minuto."});
      let b={};try{const raw=await body(q);b=raw?JSON.parse(raw):{}}catch(e){return send(r,400,{error:"Pedido inválido."})}
      const t=(q.headers.authorization||"").replace("Bearer ","");
      const res=await core.route(q.method,u.pathname,b,t);
      return send(r,res.s,res.j);
    }
    fs.readFile(path.join(__dirname,"index.html"),(e,d)=>e?r.writeHead(404).end("index.html não encontrado"):r.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(d));
  }catch(e){try{send(r,500,{error:"Erro interno."})}catch(x){}}
}).listen(PORT,()=>console.log("Loja rodando na porta "+PORT+(DEV?" (MODO TESTE)":"")));
