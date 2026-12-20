export async function countForm(env, kind, stage) {
  if (!env.ZFK_INTERNAL_API_KEY) return;
  try {
    const response = await fetch('https://wbupmpqymavxjxatwzsh.supabase.co/functions/v1/zfk-form-count', {
      method:'POST', headers:{'Content-Type':'application/json','x-zfk-internal-key':env.ZFK_INTERNAL_API_KEY},
      body:JSON.stringify({kind,stage}), signal:AbortSignal.timeout(4500)
    });
    if (!response.ok) console.warn('Form counter unavailable',response.status);
  } catch { console.warn('Form counter unavailable'); }
}
