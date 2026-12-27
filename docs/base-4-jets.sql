-- =====================================================
-- base-4-jets.sql : les jets de dés partagés à une table
--
-- À passer après base-2-groupe.sql.
--   · Chacun choisit qui voit ses jets : toute la table, les joueurs seuls, ou le MJ seul.
--     « Personne » n'envoie rien : le jet ne quitte pas la fiche.
--   · Le tri se fait ici : un jet caché à quelqu'un ne part jamais vers son appareil.
--   · On garde les 60 derniers jets d'une table, et un jour au plus.
-- =====================================================
begin;

create table public.groupe_jets (
    id         bigint generated always as identity primary key,
    groupe_id  uuid not null references public.groupes (id) on delete cascade,
    user_id    uuid not null references auth.users (id) on delete cascade,
    perso      text,                               -- vide : c'est le MJ
    nom        text not null,
    quoi       text not null,
    total      int not null,
    detail     text not null default '',
    naturel    int not null default 0,
    pour       text not null check (pour in ('tous', 'joueurs', 'mj')),
    quand      timestamptz not null default now()
);
create index groupe_jets_groupe on public.groupe_jets (groupe_id, id);
create index groupe_jets_user on public.groupe_jets (user_id, quand);
alter table public.groupe_jets enable row level security;
revoke all on public.groupe_jets from public, anon, authenticated;

/* Envoyer un jet. Sans p_perso, c'est le MJ. */
create function public.groupe_jet(p_id uuid, p_perso text, p_jet jsonb, p_pour text) returns jsonb
    language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); n text; t numeric;
begin
    if moi is null then return '{"erreur":"NON_CONNECTE"}'; end if;
    if p_perso is null then select 'Le MJ' into n from public.groupes where id = p_id and mj = moi;
    else select nom into n from public.groupe_joueurs where groupe_id = p_id and user_id = moi and perso = p_perso; end if;
    if n is null then return '{"erreur":"FERMEE"}'; end if;
    if coalesce(p_pour, '') not in ('tous', 'joueurs', 'mj') or jsonb_typeof(p_jet -> 'total') is distinct from 'number' then return '{"erreur":"REFUS"}'; end if;
    t := (p_jet ->> 'total')::numeric; if abs(t) > 100000 then return '{"erreur":"REFUS"}'; end if;
    if (select count(*) from public.groupe_jets where user_id = moi and quand > now() - interval '1 minute') >= 40 then return '{"erreur":"TROP_VITE"}'; end if;
    insert into public.groupe_jets (groupe_id, user_id, perso, nom, quoi, total, detail, naturel, pour)
        values (p_id, moi, p_perso, n, left(coalesce(p_jet ->> 'quoi', 'Jet'), 80), round(t)::int, left(coalesce(p_jet ->> 'detail', ''), 160),
                case p_jet ->> 'naturel' when '20' then 20 when '1' then 1 else 0 end, p_pour);
    delete from public.groupe_jets where groupe_id = p_id and (quand < now() - interval '1 day'
        or id <= (select id from public.groupe_jets where groupe_id = p_id order by id desc offset 60 limit 1));
    perform public.groupe_signaler(p_id);
    return '{}';
end $$;

/* Les jets des autres que j'ai le droit de voir, depuis le numéro p_apres. « dernier » : le numéro à redonner la fois suivante. */
create function public.groupe_jets_lire(p_id uuid, p_perso text, p_apres bigint default null) returns jsonb
    language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
    if moi is null or not (case when p_perso is null then exists (select 1 from public.groupes where id = p_id and mj = moi)
        else exists (select 1 from public.groupe_joueurs where groupe_id = p_id and user_id = moi and perso = p_perso) end) then return '{"erreur":"FERMEE"}'; end if;
    return (with vus as (
        select * from public.groupe_jets j where j.groupe_id = p_id and j.id > coalesce(p_apres, 0) and quand > now() - interval '1 day'
            and (j.user_id, j.perso) is distinct from (moi, p_perso)
            and j.pour in ('tous', case when p_perso is null then 'mj' else 'joueurs' end)
        order by j.id desc limit 12)
        select jsonb_build_object('dernier', greatest(coalesce(p_apres, 0), coalesce(max(id), 0)),
            'jets', coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'quoi', quoi, 'total', total, 'detail', detail, 'naturel', naturel, 'pour', pour, 'quand', quand) order by id), '[]')) from vus);
end $$;

revoke execute on function public.groupe_jet(uuid, text, jsonb, text), public.groupe_jets_lire(uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.groupe_jet(uuid, text, jsonb, text), public.groupe_jets_lire(uuid, text, bigint) to authenticated;

commit;
