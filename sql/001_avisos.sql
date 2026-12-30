-- Tudo em esquema fechado; o site só alcança as três funções públicas abaixo.
create schema if not exists tem_dose;
revoke all on schema tem_dose from public;
create table tem_dose.avisos (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique check (length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  p256dh text not null check (length(p256dh) <= 110),
  auth text not null check (length(auth) <= 40),
  dias smallint[] not null check (dias <@ array[0,1,2,3,4,5,6]::smallint[] and cardinality(dias) between 1 and 7),
  horas smallint[] not null check (horas <@ array[7,8,9,10,11,12,13,14,15,16,17,18]::smallint[] and cardinality(horas) between 1 and 12),
  lat numeric(5,2) not null, lon numeric(5,2) not null,
  sempre boolean not null default false,
  ultima text,
  criado timestamptz not null default now()
);
alter table tem_dose.avisos enable row level security;
create table tem_dose.config (id boolean primary key default true check (id), segredo text not null, site text);
alter table tem_dose.config enable row level security;
insert into tem_dose.config(segredo) values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

create function public.td_salvar(p_endpoint text, p_p256dh text, p_auth text, p_dias smallint[], p_horas smallint[], p_lat numeric, p_lon numeric, p_sempre boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if (select count(*) from tem_dose.avisos) >= 1000 and not exists (select 1 from tem_dose.avisos where endpoint = p_endpoint) then
    raise exception 'limite de avisos atingido';
  end if;
  insert into tem_dose.avisos as t (endpoint, p256dh, auth, dias, horas, lat, lon, sempre)
  values (p_endpoint, p_p256dh, p_auth, p_dias, p_horas, p_lat, p_lon, p_sempre)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, dias = excluded.dias, horas = excluded.horas,
    lat = excluded.lat, lon = excluded.lon, sempre = excluded.sempre
  returning t.id into v;
  return v;
end $$;

create function public.td_apagar(p_id uuid) returns void language sql security definer set search_path = '' as
$$ delete from tem_dose.avisos where id = p_id $$;

-- Entrega quem pediu este dia e hora (São Paulo) e marca, para não repetir.
create function public.td_pegar(p_segredo text)
returns table (id uuid, endpoint text, p256dh text, auth text, lat float8, lon float8, sempre boolean)
language plpgsql security definer set search_path = '' as $$
declare agora timestamp := now() at time zone 'America/Sao_Paulo'; vez text := to_char(agora, 'YYYY-MM-DD HH24');
begin
  if not exists (select 1 from tem_dose.config c where c.segredo = p_segredo) then
    raise exception 'recusado' using errcode = '42501';
  end if;
  return query update tem_dose.avisos a set ultima = vez
    where extract(dow from agora)::smallint = any(a.dias) and extract(hour from agora)::smallint = any(a.horas) and a.ultima is distinct from vez
    returning a.id, a.endpoint, a.p256dh, a.auth, a.lat::float8, a.lon::float8, a.sempre;
end $$;
revoke all on function public.td_salvar, public.td_apagar, public.td_pegar from public;
grant execute on function public.td_salvar, public.td_apagar, public.td_pegar to anon;
