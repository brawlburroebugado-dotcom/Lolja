function makeCore(env){
  const db=env.db,CAT=env.catalog,MIS=env.missions,AL="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const ok=j=>({s:200,j}),er=(s,m)=>({s,j:{error:m}});
  const rs=n=>Array.from(env.rand(n),c=>AL[c%32]).join("");
  const code=()=>{let c;do{const r=rs(12);c="DBN-"+r.slice(0,4)+"-"+r.slice(4,8)+"-"+r.slice(8)}while(db.codes[c]);return c};
  const pub=u=>({name:u.name,email:u.email,credit:u.credit,wallet:u.wallet,stats:u.stats,claimed:u.claimed,seen:u.seen,packages:u.packages.slice().reverse()});
  const expire=u=>{for(const o of Object.values(db.orders))if(o.user===u.k&&o.status==="pending"&&env.now()-o.at>18e5){o.status="expired";u.credit+=o.credit}};
  const finish=o=>{const u=db.users[o.user],it=CAT.find(x=>x.id===o.item);o.status="paid";
    const p={id:o.id,code:code(),item:it.id,name:it.name,art:it.art,gives:it.gives,at:env.now(),state:"new"};
    db.codes[p.code]=u.k;u.packages.push(p);return p};
  async function route(m,p,b,t){
    b=b||{};
    try{
      if(p==="/api/register"||p==="/api/login"){
        const n=String(b.user||"").trim(),k=n.toLowerCase(),pw=String(b.pass||"");
        if(p==="/api/register"){
          if(!/^\w{3,16}$/.test(n)||/^(__proto__|constructor|prototype)$/i.test(n))return er(400,"Usuário: 3 a 16 letras, números ou _.");
          if(pw.length<6)return er(400,"A senha precisa ter 6 ou mais caracteres.");
          if(db.users[k])return er(409,"Esse usuário já existe.");
          db.users[k]={k,name:n,pass:await env.hash(pw),email:"",credit:0,wallet:{aurix:0,shards:0,blood:0,level:1,prestige:0,chars:[]},stats:{matches:0,escapes:0,bp:0,last:0},claimed:{},packages:[],seen:0};
        }
        const x=db.users[k];
        if(!x||!(await env.verify(pw,x.pass)))return er(401,"Usuário ou senha incorretos.");
        const tk=rs(32);db.tokens[tk]=k;env.save();return ok({token:tk,me:pub(x)});
      }
      const u=db.users[db.tokens[t]];
      if(!u)return er(401,"Entre na sua conta.");
      if(p==="/api/me"){expire(u);env.save();return ok(pub(u))}
      if(p==="/api/order"){
        const it=CAT.find(x=>x.id===b.id);if(!it)return er(404,"Item não encontrado.");
        if(/^\S+@\S+\.\S+$/.test(b.email||""))u.email=b.email;
        const cr=b.useCredit?Math.min(u.credit,it.price):0,rest=it.price-cr;
        if(rest&&env.needEmail&&!u.email)return er(400,"Informe seu e-mail para gerar o Pix.");
        const o={id:rs(8),user:u.k,item:it.id,credit:cr,rest,status:"pending",at:env.now()};
        u.credit-=cr;db.orders[o.id]=o;
        if(!rest){const pk=finish(o);env.save();return ok({status:"paid",package:pk,me:pub(u)})}
        let pix;try{pix=await env.pay(o,u,it)}catch(e){u.credit+=cr;o.status="failed";env.save();return er(502,String(e.message||e))}
        env.save();return ok({status:"pending",order:o.id,rest,pix,me:pub(u)});
      }
      if(p==="/api/order/check"||p==="/api/dev/confirm"){
        const o=db.orders[b.id];if(!o||o.user!==u.k)return er(404,"Pedido não encontrado.");
        if(p==="/api/dev/confirm"){if(!env.dev)return er(404,"Não encontrado.");if(o.status==="pending")finish(o);env.save()}
        return ok({status:o.status,package:u.packages.find(x=>x.id===o.id),me:pub(u)});
      }
      if(p==="/api/game/sync"){
        const n=(v,mx)=>Math.max(0,Math.min(mx,Math.floor(+v||0)));
        Object.assign(u.wallet,{aurix:n(b.aurix,1e12),shards:n(b.shards,1e12),blood:n(b.blood,1e12),level:n(b.level,999),prestige:n(b.prestige,100),chars:(Array.isArray(b.chars)?b.chars:[]).slice(0,60).map(String)});
        u.seen=env.now();env.save();return ok({ok:true});
      }
      if(p==="/api/game/match"){
        const s=u.stats,t0=env.now();
        if(t0-s.last<(env.gap??40000))return ok({counted:false});
        s.last=t0;s.matches++;if(b.win)s.escapes++;s.bp+=Math.max(0,Math.min(5000,Math.floor(+b.bp||0)));
        env.save();return ok({counted:true,stats:s});
      }
      if(p==="/api/game/redeem"){
        const c=String(b.code||"").toUpperCase().replace(/\s/g,""),pk=db.codes[c]===u.k&&u.packages.find(x=>x.code===c);
        if(!pk)return er(404,"Código inválido ou de outra conta.");
        const again=pk.state==="redeemed";
        if(again&&env.now()-pk.rat>6e5)return er(409,"Este código já foi resgatado.");
        if(!again){pk.state="redeemed";pk.rat=env.now();env.save()}
        return ok({name:pk.name,art:pk.art,gives:pk.gives,again});
      }
      if(p==="/api/missions/claim"){
        const mi=MIS.find(x=>x.id===b.id);if(!mi)return er(404,"Missão não encontrada.");
        if(u.claimed[mi.id])return er(409,"Missão já resgatada.");
        if(!mi.need.every(([k,n])=>(u.stats[k]||0)>=n))return er(400,"Missão ainda não concluída.");
        u.claimed[mi.id]=env.now();u.credit+=mi.reward;env.save();return ok({me:pub(u),reward:mi.reward});
      }
      return er(404,"Não encontrado.");
    }catch(e){return er(500,"Erro interno.")}
  }
  const confirm=id=>{const o=db.orders[id];if(o&&o.status==="pending"){const pk=finish(o);env.save();return pk}};
  return{route,confirm};
}
if(typeof module!=="undefined")module.exports=makeCore;
