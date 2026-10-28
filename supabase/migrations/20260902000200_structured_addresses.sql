begin;

alter table public.usuarios
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists latitude double precision check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180);

alter table public.animais
  add column if not exists estado text,
  add column if not exists cep text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists latitude double precision check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180);

alter table public.parceiros
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists cidade text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists latitude double precision check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180);

alter table public.eventos
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists cidade text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text;

alter table public.pontos_mapa
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text;

update public.usuarios
set
  estado = coalesce(estado, upper(nullif(substring(cidade from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = trim(regexp_replace(cidade, '\s*[-/]\s*[A-Za-z]{2}$', ''))
where cidade is not null and cidade <> '';

update public.animais
set
  estado = coalesce(estado, upper(nullif(substring(cidade from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = trim(regexp_replace(cidade, '\s*[-/]\s*[A-Za-z]{2}$', ''))
where cidade is not null and cidade <> '';

update public.parceiros
set
  estado = coalesce(estado, upper(nullif(substring(endereco from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = coalesce(nullif(cidade, ''), trim(nullif(substring(endereco from '-\s*([^-/]+)\s*/\s*[A-Za-z]{2}$'), '')))
where endereco is not null and endereco <> '';

update public.eventos
set
  estado = coalesce(estado, upper(nullif(substring(endereco from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = coalesce(nullif(cidade, ''), trim(nullif(substring(endereco from '-\s*([^-/]+)\s*/\s*[A-Za-z]{2}$'), '')))
where endereco is not null and endereco <> '';

update public.pontos_mapa
set
  estado = coalesce(estado, upper(nullif(substring(endereco from '[-/]\s*([A-Za-z]{2})$'), '')))
where endereco is not null and endereco <> '';

create index if not exists usuarios_estado_cidade_idx on public.usuarios(estado, cidade);
create index if not exists animais_estado_cidade_idx on public.animais(estado, cidade);
create index if not exists parceiros_estado_cidade_idx on public.parceiros(estado, cidade);
create index if not exists eventos_estado_cidade_idx on public.eventos(estado, cidade);
create index if not exists pontos_mapa_estado_cidade_idx on public.pontos_mapa(estado, cidade);

grant update (
  cep, estado, cidade, bairro, logradouro, numero, complemento, latitude, longitude
) on public.usuarios to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.usuarios (
    id, nome, cpf, telefone, whatsapp, email, cidade, estado,
    cep, bairro, logradouro, numero, complemento, latitude, longitude, tipo
  ) values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    nullif(trim(new.raw_user_meta_data ->> 'cpf'), ''),
    coalesce(new.raw_user_meta_data ->> 'telefone', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'cidade', ''),
    nullif(trim(new.raw_user_meta_data ->> 'estado'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'cep'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'bairro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'logradouro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'numero'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'complemento'), ''),
    nullif(new.raw_user_meta_data ->> 'latitude', '')::double precision,
    nullif(new.raw_user_meta_data ->> 'longitude', '')::double precision,
    'ADOTANTE'
  );
  return new;
end;
$$;

commit;
