export async function onRequestPost({request, env}) {
  const reply = (body, status = 200) => Response.json(body, {status, headers: {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  const host = new URL(request.url).hostname;
  if (host !== 'turnstile-preview-v2.zagrebfinakava.pages.dev') return reply({success:false},403);
  if (!env.TURNSTILE_SECRET_KEY) return reply({success:false,message:'Missing preview secret'},503);
  try {
    const {token} = await request.json();
    if (typeof token !== 'string' || !token || token.length > 2048) return reply({success:false},400);
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token})
    });
    const result = await response.json();
    if (!response.ok || result.success !== true || result.hostname !== host) return reply({success:false},403);
    return reply({success:true,test_mode:true});
  } catch { return reply({success:false},502); }
}
