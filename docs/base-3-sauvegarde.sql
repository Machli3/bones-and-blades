-- =====================================================
-- base-3-sauvegarde.sql : une copie des fiches chaque nuit
--
-- À passer après base-1-personnages.sql et base-2-groupe.sql.
--   · Chaque nuit, une copie de chaque personnage et de chaque « Mon contenu »
--     qui a changé depuis sa dernière copie.
--   · On peut revenir à n'importe quel jour des 30 derniers.
--   · Un personnage effacé pour de bon, ou un compte supprimé, emporte ses copies.
--   · Le site ne voit rien de tout ça : seul l'éditeur SQL de Supabase y accède.
--
-- Ces copies sont dans la même base : elles réparent une erreur, pas la perte du projet.
--
-- Voir les copies   : select * from sauvegarde.liste('nom du personnage');
-- Remettre une copie : select sauvegarde.remettre('numéro du personnage', 'date et heure de la copie');
-- =====================================================

create extension if not exists pg_cron;
create schema sauvegarde;
revoke all on schema sauvegarde from public, anon, authenticated;

create table sauvegarde.fiches (
    character_id uuid not null references public.characters (id) on delete cascade,
    quand        timestamptz not null default now(),
    empreinte    text not null,
    personnage   jsonb not null,               -- la ligne de public.characters
    fiche        jsonb not null,               -- { clé : valeur }
    primary key (character_id, quand)
);
create table sauvegarde.contenus (
    user_id   uuid not null references auth.users (id) on delete cascade,
    quand     timestamptz not null default now(),
    empreinte text not null,
    contenu   jsonb not null,                  -- [{ type, entry_id, data }]
    primary key (user_id, quand)
);
alter table sauvegarde.fiches enable row level security;
alter table sauvegarde.contenus enable row level security;

-- Copier ce qui a changé, puis oublier ce qui a plus de 30 jours.
-- On garde toujours la dernière copie d'avant les 30 jours : c'est l'état de ce jour-là.
create function sauvegarde.copier() returns text language plpgsql set search_path = '' as $$
declare f integer; c integer; o integer; p integer;
begin
    insert into sauvegarde.fiches (character_id, empreinte, personnage, fiche)
    select n.id, n.e, n.personnage, n.fiche from (
        select x.*, md5((x.personnage - 'updated_at')::text || x.fiche::text) as e from (
            select ch.id, to_jsonb(ch) as personnage, coalesce((select jsonb_object_agg(d.key, d.value) from public.character_data d where d.character_id = ch.id), '{}') as fiche
            from public.characters ch) x) n
    where n.e is distinct from (select s.empreinte from sauvegarde.fiches s where s.character_id = n.id order by s.quand desc limit 1)
    on conflict do nothing;
    get diagnostics f = row_count;

    insert into sauvegarde.contenus (user_id, empreinte, contenu)
    select n.user_id, md5(n.contenu::text), n.contenu from (
        select h.user_id, coalesce(jsonb_agg(jsonb_build_object('type', h.type, 'entry_id', h.entry_id, 'data', h.data) order by h.type, h.entry_id) filter (where not h.deleted), '[]') as contenu
        from public.homebrew_entries h group by h.user_id) n
    where md5(n.contenu::text) is distinct from (select s.empreinte from sauvegarde.contenus s where s.user_id = n.user_id order by s.quand desc limit 1)
    on conflict do nothing;
    get diagnostics c = row_count;

    delete from sauvegarde.fiches v where exists (select 1 from sauvegarde.fiches s where s.character_id = v.character_id and s.quand > v.quand and s.quand < now() - interval '30 days');
    get diagnostics o = row_count;
    delete from sauvegarde.contenus v where exists (select 1 from sauvegarde.contenus s where s.user_id = v.user_id and s.quand > v.quand and s.quand < now() - interval '30 days');
    get diagnostics p = row_count;
    return format('%s fiches et %s contenus copiés, %s anciennes copies retirées', f, c, o + p);
end $$;

create function sauvegarde.liste(p_nom text default '') returns table (personnage text, numero uuid, copie timestamptz, cases bigint)
language sql stable set search_path = '' as $$
    select s.personnage ->> 'name', s.character_id, s.quand, (select count(*) from jsonb_object_keys(s.fiche))
    from sauvegarde.fiches s where s.personnage ->> 'name' ilike '%' || p_nom || '%' order by 1, 3 desc;
$$;

-- Remettre un personnage comme il était. L'état actuel est copié d'abord : on peut donc revenir en arrière.
create function sauvegarde.remettre(p_numero uuid, p_copie timestamptz) returns text language plpgsql set search_path = '' as $$
declare v sauvegarde.fiches;
begin
    select * into v from sauvegarde.fiches where character_id = p_numero and quand = p_copie;
    if not found then raise exception 'Aucune copie à cette date pour ce personnage'; end if;
    perform sauvegarde.copier();
    delete from public.character_data where character_id = p_numero and not (v.fiche ? key);
    insert into public.character_data (character_id, user_id, key, value)
        select p_numero, (select user_id from public.characters where id = p_numero), e.key, e.value from jsonb_each_text(v.fiche) e
        on conflict (character_id, key) do update set value = excluded.value where public.character_data.value is distinct from excluded.value;
    update public.characters set name = v.personnage ->> 'name', level = (v.personnage ->> 'level')::integer, class = v.personnage ->> 'class', deleted_at = null where id = p_numero;
    return 'Remis comme le ' || to_char(p_copie at time zone 'Europe/Paris', 'DD/MM/YYYY à HH24:MI');
end $$;

revoke all on all tables in schema sauvegarde from public, anon, authenticated;
revoke all on all functions in schema sauvegarde from public, anon, authenticated;

-- Toutes les nuits, à 3 h 15 (heure universelle).
select cron.schedule('copie-des-fiches', '15 3 * * *', 'select sauvegarde.copier()');
