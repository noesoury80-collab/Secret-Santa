alter table public.secret_santa_participants
  add column if not exists access_code text;

create unique index if not exists secret_santa_participants_access_code_key
  on public.secret_santa_participants (access_code)
  where access_code is not null;

create or replace function public.admin_create_participants(p_password text, p_names text[])
returns table(participant_name text, access_code text)
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  n text;
  c text;
  new_id uuid;
begin
  if not public.admin_login(p_password) then
    raise exception 'Invalid admin password';
  end if;
  if p_names is null or cardinality(p_names) = 0 then
    raise exception 'No participant names';
  end if;
  if cardinality(p_names) > 100 then
    raise exception 'Maximum 100 participants';
  end if;

  foreach n in array p_names loop
    if length(trim(n)) = 0 or length(trim(n)) > 80 then
      continue;
    end if;
    c := upper(encode(gen_random_bytes(8), 'hex'));
    insert into public.secret_santa_participants(participant_name, code_hash, access_code)
    values (trim(n), crypt(c, gen_salt('bf')), c)
    returning id into new_id;
    participant_name := trim(n);
    access_code := c;
    return next;
  end loop;
end;
$function$;

drop function if exists public.admin_dashboard(text);

create function public.admin_dashboard(p_password text)
returns table(
  participant_name text,
  recipient_name text,
  has_drawn boolean,
  created_at timestamp with time zone,
  access_code text
)
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
begin
  if not public.admin_login(p_password) then
    raise exception 'Invalid admin password';
  end if;
  return query
  select p.participant_name, r.participant_name, (p.recipient_id is not null), p.created_at, p.access_code
  from public.secret_santa_participants p
  left join public.secret_santa_participants r on r.id = p.recipient_id
  order by p.created_at, p.participant_name;
end;
$function$;

create or replace function public.admin_reset_draw(p_password text)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
begin
  if not public.admin_login(p_password) then
    raise exception 'Invalid admin password';
  end if;
  update public.secret_santa_participants
  set recipient_id = null
  where recipient_id is not null;
  return true;
end;
$function$;

create or replace function public.admin_regenerate_missing_codes(p_password text)
returns table(participant_name text, access_code text)
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_id uuid;
  v_name text;
  c text;
begin
  if not public.admin_login(p_password) then
    raise exception 'Invalid admin password';
  end if;

  for v_id, v_name in
    select p.id, p.participant_name
    from public.secret_santa_participants p
    where p.access_code is null
    order by p.created_at, p.participant_name
  loop
    c := upper(encode(gen_random_bytes(8), 'hex'));
    update public.secret_santa_participants
    set code_hash = crypt(c, gen_salt('bf')),
        access_code = c
    where id = v_id;
    participant_name := v_name;
    access_code := c;
    return next;
  end loop;
end;
$function$;

grant execute on function public.admin_regenerate_missing_codes(text) to anon, authenticated;
