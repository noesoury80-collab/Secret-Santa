drop function if exists public.admin_dashboard(text);

create function public.admin_dashboard(p_password text)
returns table(
  participant_name text,
  recipient_name text,
  has_drawn boolean,
  created_at timestamp with time zone,
  access_code text,
  participant_id uuid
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
  select p.participant_name, r.participant_name, (p.recipient_id is not null), p.created_at, p.access_code, p.id
  from public.secret_santa_participants p
  left join public.secret_santa_participants r on r.id = p.recipient_id
  order by p.created_at, p.participant_name;
end;
$function$;

create or replace function public.admin_delete_participant(p_password text, p_participant_id uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  deleted_count integer;
begin
  if not public.admin_login(p_password) then
    raise exception 'Invalid admin password';
  end if;

  if exists (
    select 1
    from public.secret_santa_participants
    where recipient_id is not null
  ) then
    raise exception 'Reset the draw before deleting participants';
  end if;

  delete from public.secret_santa_participants
  where id = p_participant_id;

  get diagnostics deleted_count = row_count;
  return deleted_count = 1;
end;
$function$;

grant execute on function public.admin_delete_participant(text, uuid) to anon, authenticated;
