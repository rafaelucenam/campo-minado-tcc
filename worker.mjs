import { centralApi } from './central-api.mjs';
import { VERSION } from './study.mjs';

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname==='/api/health') {
      try {
        await env.DB.prepare('SELECT 1 AS ready').first();
        return Response.json({version:VERSION,central:true,configurations:['C01','C02','C03','C04']},{headers:{'Cache-Control':'no-store'}});
      } catch {return Response.json({error:'Base indisponível'},{status:503});}
    }
    if(url.pathname.startsWith('/api/')) {
      // Na hospedagem, a conta do responsável deve ser configurada antes de qualquer consulta dev.
      if(!env.ADMIN_EMAIL)return Response.json({error:'Configuração administrativa pendente.'},{status:503});
      return centralApi(request,env);
    }
    if(url.pathname==='/favicon.ico')return new Response(null,{status:204});
    const asset=__ASSETS__[url.pathname];
    if(!asset||!['GET','HEAD'].includes(request.method))return new Response('Não encontrado',{status:404});
    const body=asset.binary?Uint8Array.from(atob(asset.body),character=>character.charCodeAt(0)):asset.body;
    return new Response(request.method==='HEAD'?null:body,{headers:{
      'Content-Type':asset.type+(asset.binary?'':'; charset=utf-8'),'Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin',
    }});
  },
};
