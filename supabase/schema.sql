-- DivideAí — banco de dados no Supabase
-- Cole este arquivo inteiro no SQL Editor do seu projeto Supabase e clique em "Run".
-- Pode rodar de novo sem problemas (é idempotente).
--
-- Segurança: as tabelas ficam fechadas (RLS ligado, sem políticas). O app só acessa
-- os dados por estas funções, e todas exigem o código do evento. Quem tem o código
-- (ou o link) participa do evento — igual a um grupo com link de convite.

create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 80),
  emoji text not null default '🎉',
  currency text not null default 'BRL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  pix text,
  pix_type text,
  color text,
  emoji text,
  created_at timestamptz not null default now()
);
create index if not exists participants_event_idx on public.participants(event_id);

create table if not exists public.expenses (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  amount bigint not null check (amount > 0),
  paid_by uuid not null references public.participants(id),
  category text not null default 'other',
  spent_at timestamptz not null default now(),
  split_mode text not null default 'equal' check (split_mode in ('equal', 'weights', 'amounts')),
  shares jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists expenses_event_idx on public.expenses(event_id);

create table if not exists public.payments (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  from_id uuid not null references public.participants(id),
  to_id uuid not null references public.participants(id),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index if not exists payments_event_idx on public.payments(event_id);

alter table public.events enable row level security;
alter table public.participants enable row level security;
alter table public.expenses enable row level security;
alter table public.payments enable row level security;
revoke all on public.events, public.participants, public.expenses, public.payments from anon, authenticated;

-- ---------- helpers ----------

create or replace function public._event_id(p_code text)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from events where code = upper(trim(p_code));
  if v_id is null then
    raise exception 'event_not_found';
  end if;
  return v_id;
end $$;

create or replace function public._touch(p_event uuid)
returns void language sql security definer set search_path = public as $$
  update events set updated_at = now() where id = p_event;
$$;

create or replace function public._check_participant(p_event uuid, p_id uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from participants where id = p_id and event_id = p_event) then
    raise exception 'participant_not_in_event';
  end if;
end $$;

-- ---------- API ----------

create or replace function public.create_event(p_name text, p_emoji text, p_currency text, p_participants jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_id uuid;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
  p jsonb;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from events where code = v_code);
  end loop;

  insert into events (code, name, emoji, currency)
  values (v_code, trim(p_name), coalesce(nullif(p_emoji, ''), '🎉'), coalesce(p_currency, 'BRL'))
  returning id into v_id;

  for p in select * from jsonb_array_elements(coalesce(p_participants, '[]'::jsonb)) loop
    insert into participants (id, event_id, name, pix, pix_type, color, emoji)
    values ((p->>'id')::uuid, v_id, trim(p->>'name'), nullif(p->>'pix', ''), nullif(p->>'pixType', ''), p->>'color', p->>'emoji');
  end loop;

  return v_code;
end $$;

create or replace function public.get_event(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', e.id,
    'code', e.code,
    'name', e.name,
    'emoji', e.emoji,
    'currency', e.currency,
    'createdAt', e.created_at,
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'pix', p.pix, 'pixType', p.pix_type, 'color', p.color, 'emoji', p.emoji
      ) order by p.created_at, p.name)
      from participants p where p.event_id = e.id), '[]'::jsonb),
    'expenses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id, 'description', x.description, 'amount', x.amount, 'paidBy', x.paid_by,
        'category', x.category, 'date', x.spent_at, 'splitMode', x.split_mode, 'shares', x.shares,
        'createdAt', x.created_at
      ) order by x.spent_at desc, x.created_at desc)
      from expenses x where x.event_id = e.id), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', y.id, 'from', y.from_id, 'to', y.to_id, 'amount', y.amount, 'createdAt', y.created_at
      ) order by y.created_at)
      from payments y where y.event_id = e.id), '[]'::jsonb)
  )
  from events e
  where e.code = upper(trim(p_code));
$$;

create or replace function public.update_event(p_code text, p_name text, p_emoji text)
returns void language plpgsql security definer set search_path = public as $$
declare v_event uuid := _event_id(p_code);
begin
  update events set name = trim(p_name), emoji = coalesce(nullif(p_emoji, ''), emoji), updated_at = now()
  where id = v_event;
end $$;

create or replace function public.upsert_participant(p_code text, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_event uuid := _event_id(p_code);
begin
  if exists (select 1 from participants where id = (p->>'id')::uuid and event_id <> v_event) then
    raise exception 'participant_not_in_event';
  end if;
  insert into participants (id, event_id, name, pix, pix_type, color, emoji)
  values ((p->>'id')::uuid, v_event, trim(p->>'name'), nullif(p->>'pix', ''), nullif(p->>'pixType', ''), p->>'color', p->>'emoji')
  on conflict (id) do update set
    name = excluded.name, pix = excluded.pix, pix_type = excluded.pix_type,
    color = excluded.color, emoji = excluded.emoji;
  perform _touch(v_event);
end $$;

create or replace function public.delete_participant(p_code text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_event uuid := _event_id(p_code);
begin
  if exists (select 1 from expenses where event_id = v_event and (paid_by = p_id or shares @> jsonb_build_array(jsonb_build_object('participantId', p_id::text))))
     or exists (select 1 from payments where event_id = v_event and (from_id = p_id or to_id = p_id)) then
    raise exception 'participant_in_use';
  end if;
  delete from participants where id = p_id and event_id = v_event;
  perform _touch(v_event);
end $$;

create or replace function public.upsert_expense(p_code text, e jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_event uuid := _event_id(p_code);
  s jsonb;
begin
  if exists (select 1 from expenses where id = (e->>'id')::uuid and event_id <> v_event) then
    raise exception 'expense_not_in_event';
  end if;
  perform _check_participant(v_event, (e->>'paidBy')::uuid);
  for s in select * from jsonb_array_elements(coalesce(e->'shares', '[]'::jsonb)) loop
    perform _check_participant(v_event, (s->>'participantId')::uuid);
  end loop;

  insert into expenses (id, event_id, description, amount, paid_by, category, spent_at, split_mode, shares)
  values (
    (e->>'id')::uuid, v_event, trim(e->>'description'), (e->>'amount')::bigint, (e->>'paidBy')::uuid,
    coalesce(e->>'category', 'other'), coalesce((e->>'date')::timestamptz, now()),
    coalesce(e->>'splitMode', 'equal'), coalesce(e->'shares', '[]'::jsonb)
  )
  on conflict (id) do update set
    description = excluded.description, amount = excluded.amount, paid_by = excluded.paid_by,
    category = excluded.category, spent_at = excluded.spent_at, split_mode = excluded.split_mode,
    shares = excluded.shares, updated_at = now();
  perform _touch(v_event);
end $$;

create or replace function public.delete_expense(p_code text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_event uuid := _event_id(p_code);
begin
  delete from expenses where id = p_id and event_id = v_event;
  perform _touch(v_event);
end $$;

create or replace function public.add_payment(p_code text, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_event uuid := _event_id(p_code);
begin
  perform _check_participant(v_event, (p->>'from')::uuid);
  perform _check_participant(v_event, (p->>'to')::uuid);
  insert into payments (id, event_id, from_id, to_id, amount)
  values ((p->>'id')::uuid, v_event, (p->>'from')::uuid, (p->>'to')::uuid, (p->>'amount')::bigint)
  on conflict (id) do nothing;
  perform _touch(v_event);
end $$;

create or replace function public.delete_payment(p_code text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_event uuid := _event_id(p_code);
begin
  delete from payments where id = p_id and event_id = v_event;
  perform _touch(v_event);
end $$;

-- Só as funções da API ficam públicas; os helpers (_*) não.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_event(text, text, text, jsonb),
  public.get_event(text),
  public.update_event(text, text, text),
  public.upsert_participant(text, jsonb),
  public.delete_participant(text, uuid),
  public.upsert_expense(text, jsonb),
  public.delete_expense(text, uuid),
  public.add_payment(text, jsonb),
  public.delete_payment(text, uuid)
to anon, authenticated;

-- Avisa a API para recarregar as funções
notify pgrst, 'reload schema';
