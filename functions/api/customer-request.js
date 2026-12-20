import { countForm } from '../_lib/count.js';
export async function onRequestPost({request, env, waitUntil}) {
  const reply = (body, status = 200) => Response.json(body, {status, headers: {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  const host = new URL(request.url).hostname;
  if (host !== 'zagrebfinakava.com') { console.warn('ZFK HOST_MISMATCH'); return reply({success:false},403); }
  if (!env.TURNSTILE_SECRET_KEY || !env.RESEND_API_KEY) return reply({success:false,message:'Service unavailable'},503);
  let stage = 'REQUEST';
  try {
    if (request.headers.get('Origin') !== 'https://' + host) { console.warn('ZFK ORIGIN_MISMATCH'); return reply({success:false},403); }
    const raw = await request.text();
    if (raw.length > 24000) return reply({success:false},413);
    const {token, kind, fields, submission_id} = JSON.parse(raw);
    if (typeof submission_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(submission_id)) return reply({success:false,message:'Invalid submission ID'},400);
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
    stage = 'TURNSTILE';
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token})
    });
    const result = await response.json();
    if (!response.ok || result.success !== true) { console.warn('ZFK TURNSTILE_FAILED', response.status, JSON.stringify((Array.isArray(result['error-codes']) ? result['error-codes'] : []).filter(v => typeof v === 'string' && /^[a-z-]{1,60}$/.test(v)))); return reply({success:false},403); }
    if (result.hostname !== host) { console.warn('ZFK TURNSTILE_HOSTNAME_MISMATCH'); return reply({success:false},403); }
    console.info('ZFK TURNSTILE_SUCCESS');
    stage = 'VALIDATION';
    const existing = kind === 'existing';
    const topic = clean['Vrsta upita'] || '';
    const appliance = topic === 'Želim aparat uz mjesečnu kupnju kapsula';
    const capsuleOrder = topic === 'Želim naručiti kapsule';
    const general = topic === 'Imam pitanje o ponudi';
    const current = clean['Postojeći aparat'];
    const desired = clean['Željeni novi aparat'];
    const machine = existing ? (desired === 'same' ? current : desired) :
      appliance ? clean['Odabrani aparat'] : capsuleOrder ? 'Narudžba kapsula' : 'Opći upit';
    const quantityText = clean['Nova mjesečna količina ili samo promjena vrste kapsula'];
    const parseCapsules = value => (value || '').split(',').map(v => v.trim())
      .filter(v => v && !/^Nijedna/i.test(v))
      .map(v => { const m = v.match(/^(.*?)\s×\s(\d+)$/); return {name:m ? m[1] : v, boxes:m ? Number(m[2]) : 1}; });
    const selections = existing ? parseCapsules(clean['Izbor kapsula']) :
      general ? [] : [...parseCapsules(clean['Odabrane kapsule']), ...parseCapsules(clean['Odabrane dodatne kapsule'])];
    const boxes = selections.reduce((sum,v) => sum + v.boxes,0);
    const quantity = existing ? (quantityText === 'same' ? null : Number(quantityText)) : general ? 0 : boxes * 100;
    const varieties = new Set([
      'Lavazza Blue Milano Espresso 100 kom',
      'Lavazza Blue Napoli Espresso 100 kom',
      'Lavazza Blue Roma Espresso 100 kom',
      'Lavazza Blue Venezia Espresso 100 kom',
      'Lavazza Blue Venezia Lungo 100 kom',
      'Lavazza Blue Espresso Decaffeinato kapsule (bez kofeina) 100% Arabica 100 kom'
    ]);
    const minimums = {'Lavazza LB 1300C Soul':200,'Lavazza LB 2600 Magystra':400};
    const validQty = (min) => Number.isInteger(quantity) && quantity >= min && quantity <= 2000 && quantity % 100 === 0;
    if ((!existing && !appliance && !capsuleOrder && !general) ||
        ((existing || appliance) && !Object.hasOwn(minimums,machine)) ||
        (existing && !Object.hasOwn(minimums,current)) ||
        (!general && (!selections.length || boxes > 20 || selections.some(v => !v.name || v.name.length > 100 || !Number.isInteger(v.boxes) || v.boxes < 1))) ||
        (appliance && !validQty(minimums[machine])) ||
        (capsuleOrder && (!validQty(200) || clean['Odabrani aparat'] || clean['Odabrane dodatne kapsule'] || selections.some(v => !varieties.has(v.name)))) ||
        (existing && quantity !== null && (!validQty(minimums[machine]) || boxes * 100 !== quantity)) ||
        (existing && quantity === null && desired !== 'same') ||
        (!existing && !general && Number((clean['Ukupna količina kapsula'] || '').match(/^\d+/)?.[0]) !== boxes)) {
      return reply({success:false,message:'Provjerite aparat, odabir i količinu kapsula.'},400);
    }
    if (capsuleOrder) clean['Vrsta upita'] = 'Želim samo kapsule (jednokratno, bez mjesečne obveze)';
    const dbPayload = {submission_id, request_type:kind, request_topic:topic, name, email:clean.email, machine, quantity,
      capsule_selection:[...new Set(selections.map(v=>v.name))],
      note:'' + Object.entries(clean).map(([k,v])=>k+': '+v).join('\n').slice(0,4900)};
    stage = 'RESEND';
    console.info('ZFK RESEND_REQUEST_STARTED');
    const mail = await fetch('https://api.resend.com/emails', {
      method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer ' + env.RESEND_API_KEY,'Idempotency-Key':'zfk-production/' + submission_id},
      body:JSON.stringify({
        from:'Zagreb Fina Kava <upiti@send.zagrebfinakava.com>',
        to:['zagrebfinakava@proton.me'],
        reply_to:clean.email,
        subject:'ZFK — ' + (kind === 'existing' ? 'Postojeći korisnik' : 'Novi upit') + ' — ' + submission_id,
        text:Object.entries(clean).map(([key,value]) => key + ': ' + value).join('\n\n')
      })
    });
    console.info('ZFK RESEND_RESPONSE', mail.status, (mail.headers.get('content-type') || '').includes('json') ? 'json' : 'non-json');
    const sent = await mail.json().catch(() => null);
    if (!mail.ok || typeof sent?.id !== 'string' || !sent.id) {
      return reply({success:false,message:'Resend HTTP ' + mail.status + ': slanje nije potvrđeno.'},502);
    }
    console.info('ZFK RESEND_SUCCESS');
    let databaseSaved = false;
    let duplicate = false;
    try {
      if (!env.ZFK_INTERNAL_API_KEY) throw new Error('Missing internal key');
      const db = await fetch('https://wbupmpqymavxjxatwzsh.supabase.co/functions/v1/zfk-customer-requests-v2', {
        method:'POST', headers:{'Content-Type':'application/json','x-zfk-internal-key':env.ZFK_INTERNAL_API_KEY},
        body:JSON.stringify(dbPayload), signal:AbortSignal.timeout(8000)
      });
      console.info('ZFK DATABASE_RESPONSE', db.status);
      const result = await db.json();
      databaseSaved = db.ok && result.success === true && !!result.request_id;
      duplicate = databaseSaved && result.duplicate === true;
      if (!databaseSaved) console.warn('Database not confirmed',db.status);
    } catch { console.warn('Database unavailable'); }
    if (!duplicate && waitUntil) waitUntil(countForm(env,kind,"completed"));
    return reply({success:true,email_sent:true,database_saved:databaseSaved,duplicate,submission_id});
  } catch { console.warn('ZFK INTERNAL_ERROR', stage); return reply({success:false,message:'Slanje upita nije potvrđeno. Pokušajte ponovno.'},502); }
}
