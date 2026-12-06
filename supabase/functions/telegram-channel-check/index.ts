import { protect } from "../_shared/guard.ts";
import { requireUser } from "../_shared/auth.ts";
import { corsHeaders } from "../_shared/cors.ts";
const json = (body:unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async req => {
  if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
  if(req.method!=="POST") return json({ok:false,joined:false,error:"method_not_allowed"},405);
  const guard=await protect(req,"telegram-channel-check",{max:20,windowSeconds:60});
  if(!guard.ok) return json({ok:false,joined:false,error:guard.error},guard.status);
  try {
    const auth=await requireUser(req);
    if(!auth.ok) return json({ok:false,joined:false,error:"unauthenticated"},401);
    const body = await req.json().catch(() => null);
    const scope = typeof body?.scope === "string" ? body.scope : "default";
    // Older clients use this response to tell whether any channel memberships are required.
    return json({ ok: true, joined: true, required: false, scope, channels: [], missingChannels: [] });
  } catch {return json({ok:false,joined:false,error:"verification_unavailable"},503);}
});
