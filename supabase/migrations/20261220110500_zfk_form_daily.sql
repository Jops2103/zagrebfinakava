create table public.zfk_form_daily (
  day date not null,
  kind text not null check (kind in ('new','existing')),
  started bigint not null default 0,
  completed bigint not null default 0,
  primary key (day,kind)
);
alter table public.zfk_form_daily enable row level security;
revoke all on public.zfk_form_daily from public, anon, authenticated;
grant select,insert,update on public.zfk_form_daily to service_role;
create function public.zfk_count_form(p_kind text,p_stage text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.zfk_form_daily as d(day,kind,started,completed)
  select (now() at time zone 'Europe/Zagreb')::date,p_kind,
    (p_stage='started')::int,(p_stage='completed')::int
  where p_stage in ('started','completed')
  on conflict(day,kind) do update set
    started=d.started+excluded.started,completed=d.completed+excluded.completed;
$$;
revoke all on function public.zfk_count_form(text,text) from public,anon,authenticated;
grant execute on function public.zfk_count_form(text,text) to service_role;
