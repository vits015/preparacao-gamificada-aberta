-- Preparação Gamificada Aberta — schema completo.
-- Rode no Supabase: Dashboard > SQL Editor > New query > cole tudo > Run.

create table if not exists public.campanhas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null default 'Nova campanha',
  assunto text not null,
  tema jsonb not null default '{}'::jsonb,
  material text not null default '',
  fontes jsonb not null default '[]'::jsonb,
  conteudo jsonb not null default '{}'::jsonb,
  estado_geracao jsonb not null default '{"etapa":0}'::jsonb,
  status text not null default 'gerando', -- gerando | pronta | erro
  erro text,
  xp int not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.tentativas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  tipo text not null, -- missao | boss | quiz
  pergunta text not null,
  resposta text not null,
  correta boolean not null,
  correcao text not null default '',
  criado_em timestamptz not null default now()
);

create table if not exists public.mensagens_mestre (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  licao text not null default '',
  autor text not null, -- aluno | mestre
  texto text not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.uso_diario (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null default current_date,
  tipo text not null,
  total int not null default 0,
  primary key (user_id, dia, tipo)
);

create table if not exists public.uso_global (
  dia date primary key default current_date,
  total int not null default 0
);

alter table public.campanhas enable row level security;
alter table public.tentativas enable row level security;
alter table public.mensagens_mestre enable row level security;
alter table public.uso_diario enable row level security;
alter table public.uso_global enable row level security;

drop policy if exists "dono campanhas" on public.campanhas;
create policy "dono campanhas" on public.campanhas
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "dono tentativas" on public.tentativas;
create policy "dono tentativas" on public.tentativas
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "dono mestre" on public.mensagens_mestre;
create policy "dono mestre" on public.mensagens_mestre
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "le proprio uso" on public.uso_diario;
create policy "le proprio uso" on public.uso_diario
  for select using (auth.uid() = user_id);
-- uso_global: sem policy de leitura/escrita direta; só a função abaixo mexe.

-- Registra 1 uso de IA conferindo o limite do usuário e o global, de forma
-- atômica. Retorna {ok, usado, limite} ou {ok:false, motivo}.
create or replace function public.registrar_uso(p_tipo text, p_limite_usuario int, p_limite_global int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_usado int;
  v_global int;
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'motivo', 'sem_login');
  end if;

  insert into public.uso_global (dia, total) values (current_date, 0)
    on conflict (dia) do nothing;
  select total into v_global from public.uso_global where dia = current_date for update;
  if v_global >= p_limite_global then
    return jsonb_build_object('ok', false, 'motivo', 'global', 'usado', v_global, 'limite', p_limite_global);
  end if;

  insert into public.uso_diario (user_id, dia, tipo, total) values (v_user, current_date, p_tipo, 0)
    on conflict (user_id, dia, tipo) do nothing;
  select total into v_usado from public.uso_diario
    where user_id = v_user and dia = current_date and tipo = p_tipo for update;
  if v_usado >= p_limite_usuario then
    return jsonb_build_object('ok', false, 'motivo', 'usuario', 'usado', v_usado, 'limite', p_limite_usuario);
  end if;

  update public.uso_diario set total = total + 1
    where user_id = v_user and dia = current_date and tipo = p_tipo;
  update public.uso_global set total = total + 1 where dia = current_date;

  return jsonb_build_object('ok', true, 'usado', v_usado + 1, 'limite', p_limite_usuario);
end;
$$;

grant execute on function public.registrar_uso(text, int, int) to authenticated;

-- Leitura da cota do usuário logado (uso de hoje por tipo + teto global).
-- security definer porque uso_global não tem policy de leitura direta.
create or replace function public.ler_cota()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_uso jsonb;
  v_global int;
begin
  if v_user is null then
    return jsonb_build_object('uso', '{}'::jsonb, 'global', null);
  end if;
  select coalesce(jsonb_object_agg(tipo, total), '{}'::jsonb) into v_uso
    from public.uso_diario
    where user_id = v_user and dia = current_date;
  select total into v_global from public.uso_global where dia = current_date;
  return jsonb_build_object('uso', v_uso, 'global', coalesce(v_global, 0));
end;
$$;

grant execute on function public.ler_cota() to authenticated;

-- Devolve 1 uso quando a etapa falhou por recusa/erro da IA: falha do
-- site não consome o limite diário do usuário.
create or replace function public.devolver_uso(p_tipo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'motivo', 'sem_login');
  end if;
  update public.uso_diario set total = greatest(total - 1, 0)
    where user_id = v_user and dia = current_date and tipo = p_tipo;
  update public.uso_global set total = greatest(total - 1, 0)
    where dia = current_date;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.devolver_uso(text) to authenticated;
