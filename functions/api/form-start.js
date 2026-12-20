import { countForm } from '../_lib/count.js';
export function onRequestPost({request,env,waitUntil}) {
  const url = new URL(request.url);
  const kind = url.searchParams.get('kind');
  if (url.origin !== 'https://zagrebfinakava.com' || request.headers.get('Origin') !== url.origin ||
      !['new','existing'].includes(kind)) return new Response(null,{status:403});
  waitUntil(countForm(env,kind,'started'));
  return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
}
