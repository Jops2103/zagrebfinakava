// Internal Pages-to-Edge calls only. No form fields or visitor identifiers.
Deno.serve(async request => {
  const key = Deno.env.get('ZFK_INTERNAL_API_KEY');
  if (request.method !== 'POST' || !key || request.headers.get('x-zfk-internal-key') !== key)
    return new Response(null, {status:403});
  const data = await request.json().catch(() => null);
  if (!['new','existing'].includes(data?.kind) || !['started','completed'].includes(data?.stage))
    return new Response(null, {status:400});
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!service) return new Response(null, {status:503});
  const response = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/zfk_count_form', {
    method:'POST',
    headers:{apikey:service, Authorization:'Bearer ' + service,'Content-Type':'application/json'},
    body:JSON.stringify({p_kind:data.kind,p_stage:data.stage})
  });
  await response.body?.cancel();
  return new Response(null, {status:response.ok ? 204 : 502});
});
