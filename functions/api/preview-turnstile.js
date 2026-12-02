export async function onRequestPost({request, env}) {
  const reply = (body, status = 200) => Response.json(body, {status, headers: {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  const host = new URL(request.url).hostname;
  if (host !== 'turnstile-preview-v2.zagrebfinakava.pages.dev') return reply({success:false},403);
  if (!env.TURNSTILE_SECRET_KEY || !env.RESEND_API_KEY) return reply({success:false,message:'Missing preview secret'},503);
  try {
    if (request.headers.get('Origin') !== 'https://' + host) return reply({success:false},403);
    const raw = await request.text();
    if (raw.length > 24000) return reply({success:false},413);
    const {token, kind, fields} = JSON.parse(raw);
    if (!['new','existing'].includes(kind) || !fields || typeof fields !== 'object' || Array.isArray(fields)) return reply({success:false},400);
    const allowed = ['Ime i prezime / naziv firme','Ime i prezime / ime firme','email','Broj telefona','Namjena ponude','Vrsta upita','Odabrani aparat','Odabrane kapsule','Dodatne kapsule','Odabrane dodatne kapsule','Ukupna količina kapsula','Poruka','Postojeći aparat','Željeni novi aparat','Nova mjesečna količina ili samo promjena vrste kapsula','Izbor kapsula','Broj postojeće narudžbe'];
    const clean = {};
    for (const key of allowed) {
      if (typeof fields[key] === 'string') clean[key] = fields[key].trim().slice(0,4000);
    }
    const name = clean[kind === 'new' ? 'Ime i prezime / ime firme' : 'Ime i prezime / naziv firme'];
    const missing = [];
    if (!name) missing.push('ime / naziv firme');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email || '')) missing.push('ispravna e-mail adresa');
    const required = kind === 'new' ? ['Broj telefona','Vrsta upita','Namjena ponude'] : ['Postojeći aparat','Željeni novi aparat','Nova mjesečna količina ili samo promjena vrste kapsula','Izbor kapsula'];
    for (const key of required) if (!clean[key]) missing.push(key);
    if (missing.length) return reply({success:false,message:'Nedostaju obavezni podaci: ' + missing.join(', ') + '.'},400);
    if (typeof token !== 'string' || !token || token.length > 2048) return reply({success:false},400);
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token})
    });
    const result = await response.json();
    if (!response.ok || result.success !== true || result.hostname !== host) return reply({success:false},403);
    const mail = await fetch('https://api.resend.com/emails', {
      method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer ' + env.RESEND_API_KEY},
      body:JSON.stringify({
        from:'Zagreb Fina Kava <upiti@send.zagrebfinakava.com>',
        to:['zagrebfinakava@proton.me'],
        reply_to:clean.email,
        subject:'TEST ZFK — ' + (kind === 'existing' ? 'Postojeći korisnik' : 'Novi upit') + ' — ' + new Date().toISOString(),
        text:Object.entries(clean).map(([key,value]) => key + ': ' + value).join('\n\n')
      })
    });
    const sent = await mail.json();
    if (!mail.ok || typeof sent.id !== 'string' || !sent.id) {
      return reply({success:false,message:'Resend HTTP ' + mail.status + ': slanje nije potvrđeno.'},502);
    }
    return reply({success:true,test_mode:true,email_sent:true});
  } catch { return reply({success:false},502); }
}
