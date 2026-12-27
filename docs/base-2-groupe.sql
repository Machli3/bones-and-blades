-- =====================================================
-- base-2-groupe.sql : le groupe en direct
--
-- Appliqué le 26 décembre 2026. À passer après base-1-personnages.sql.
--
-- L'idée : personne ne touche aux tables directement. Tout passe par les
-- fonctions ci-dessous, et chacune vérifie qui appelle.
--   · Le MJ écrit la table (combat, butin, envois, séance). Jamais une fiche.
--   · Un joueur envoie sa fiche et ses gestes, sous son seul nom.
--   · Entre joueurs, on ne reçoit que ce que chacun montre et que le MJ permet.
--   · Les notes du MJ, sa banque et les points de vie des monstres sont dans
--     « prive » : aucune fonction ne les rend à un joueur.
--
-- « etat » : { permis:{pv,etats}, seance, ordre:[{id,nom,val,camp,mob,mort}], actif, round, lance,
--              butin:{pieces,objets:[{id,nom,qte,pris:{nom:n}…}],parts,accords,des}, envois:[{id,a,x,statut}], autres:[…] }
-- Dans « ordre », un joueur a l'id « j: » + son nom.
-- =====================================================
begin;

create table public.groupes (
    id         uuid primary key default gen_random_uuid(),
    mj         uuid not null references auth.users (id) on delete cascade,
    code       text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
    nom        text not null check (length(nom) between 1 and 60),
    edition    text not null default '5e' check (edition in ('5e', '5.5e')),
    etat       jsonb not null,
    prive      jsonb not null default '{}',
    version    bigint not null default 1,
    butin_n    bigint not null default 1,      -- change quand le butin change : un accord donné avant ne vaut plus
    maj        timestamptz not null default now()
);
create index groupes_mj on public.groupes (mj);

create table public.groupe_joueurs (
    groupe_id  uuid not null references public.groupes (id) on delete cascade,
    user_id    uuid not null references auth.users (id) on delete cascade,
    perso      text not null check (length(perso) between 1 and 80),
    nom        text not null,
    fiche      jsonb not null default '{}',    -- clé de la fiche → son texte
    vers       jsonb not null default '{}',    -- clé de la fiche → la version où elle a changé
    resume     jsonb not null default '{}',    -- classe, points de vie, états
    partage    jsonb not null default '{"pv":true,"etats":true}',
    version    bigint not null default 1,
    gestes     text[] not null default '{}',   -- les derniers gestes reçus : le même ne compte qu'une fois
    maj        timestamptz not null default now(),
    primary key (groupe_id, user_id, perso),
    unique (groupe_id, nom)
);
create index groupe_joueurs_user on public.groupe_joueurs (user_id);

create table public.groupe_photos (
    groupe_id  uuid not null references public.groupes (id) on delete cascade,
    cle        text not null check (cle ~ '^bb:[0-9a-f]{40}$'),
    photo      text not null check (length(photo) <= 400000 and photo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'),
    maj        timestamptz not null default now(),
    primary key (groupe_id, cle)
);

-- Ce que les pages écoutent : « quelque chose a changé », et rien d'autre.
create table public.groupe_signaux (
    groupe_id  uuid primary key references public.groupes (id) on delete cascade,
    n          bigint not null default 1
);

create table public.groupe_essais (
    user_id    uuid not null references auth.users (id) on delete cascade,
    quand      timestamptz not null default now()
);
create index groupe_essais_user on public.groupe_essais (user_id, quand);

alter table public.groupes        enable row level security;
alter table public.groupe_joueurs enable row level security;
alter table public.groupe_photos  enable row level security;
alter table public.groupe_signaux enable row level security;
alter table public.groupe_essais  enable row level security;
revoke all on public.groupes, public.groupe_joueurs, public.groupe_photos, public.groupe_signaux, public.groupe_essais from public, anon, authenticated;

-- ---------- Outils internes ----------
create function public.groupe_membre(p_id uuid) returns boolean
    language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.groupes g where g.id = p_id and g.mj = auth.uid())
        or exists (select 1 from public.groupe_joueurs j where j.groupe_id = p_id and j.user_id = auth.uid());
$$;
grant select on public.groupe_signaux to authenticated;
create policy groupe_signaux_membres on public.groupe_signaux for select to authenticated using (public.groupe_membre(groupe_id));

create function public.groupe_signaler(p_id uuid) returns void
    language sql security definer set search_path = '' as $$
    insert into public.groupe_signaux as s (groupe_id) values (p_id) on conflict (groupe_id) do update set n = s.n + 1;
$$;

/* Range une clé sous un autre nom. Sans nouveau nom, la retire. */
create function public.groupe_cle(o jsonb, de text, a text) returns jsonb
    language sql immutable set search_path = '' as $$
    select case when o is null or jsonb_typeof(o) <> 'object' then '{}'::jsonb when not o ? de then o
                when a is null then o - de else (o - de) || jsonb_build_object(a, o -> de) end;
$$;

/* Un joueur change de nom, ou s'en va (p_a vide) : la table suit partout. */
create function public.groupe_renommer(e jsonb, p_de text, p_a text) returns jsonb
    language plpgsql immutable set search_path = '' as $$
declare b jsonb := e -> 'butin'; rang int; suivant text;
begin
    if p_a is null and e ->> 'actif' = 'j:' || p_de then      -- c'était son tour : au suivant
        select ord into rang from jsonb_array_elements(e -> 'ordre') with ordinality t(o, ord) where o ->> 'id' = 'j:' || p_de;
        select o ->> 'id' into suivant from jsonb_array_elements(e -> 'ordre') with ordinality t(o, ord)
            where o ->> 'id' <> 'j:' || p_de and not coalesce((o ->> 'mort')::boolean, false) order by (ord < rang), ord limit 1;
        e := jsonb_set(e, '{actif}', to_jsonb(coalesce(suivant, '')));
    elsif e ->> 'actif' = 'j:' || p_de then e := jsonb_set(e, '{actif}', to_jsonb('j:' || p_a)); end if;
    e := jsonb_set(e, '{ordre}', coalesce((select jsonb_agg(case when o ->> 'id' = 'j:' || p_de then o || jsonb_build_object('id', 'j:' || p_a, 'nom', p_a) else o end order by ord)
        from jsonb_array_elements(e -> 'ordre') with ordinality t(o, ord) where p_a is not null or o ->> 'id' <> 'j:' || p_de), '[]'));
    e := jsonb_set(e, '{envois}', coalesce((select jsonb_agg(case when o ->> 'a' = p_de then o || jsonb_build_object('a', p_a) else o end order by ord)
        from jsonb_array_elements(e -> 'envois') with ordinality t(o, ord) where p_a is not null or o ->> 'a' <> p_de), '[]'));
    b := jsonb_set(b, '{objets}', coalesce((select jsonb_agg(o || jsonb_build_object('pris', public.groupe_cle(o -> 'pris', p_de, p_a)) order by ord)
        from jsonb_array_elements(b -> 'objets') with ordinality t(o, ord)), '[]'));
    b := b || jsonb_build_object('parts', public.groupe_cle(b -> 'parts', p_de, p_a), 'accords', public.groupe_cle(b -> 'accords', p_de, p_a));
    return jsonb_set(e, '{butin}', b);
end $$;

/* Deux personnes ne portent jamais le même nom à une table. */
create function public.groupe_nom_libre(p_id uuid, p_etat jsonb, p_nom text, p_user uuid, p_perso text) returns text
    language plpgsql stable security definer set search_path = '' as $$
declare base text := left(btrim(replace(coalesce(p_nom, ''), '/', ' ')), 50); n text; k int := 2;
begin
    if base = '' then base := 'Sans nom'; end if; n := base;
    while lower(n) in ('moi', 'table')
        or exists (select 1 from public.groupe_joueurs j where j.groupe_id = p_id and j.nom = n and (j.user_id, j.perso) is distinct from (p_user, p_perso))
        or exists (select 1 from jsonb_array_elements(p_etat -> 'autres') a where a ->> 'nom' = n) loop
        n := base || ' ' || k; k := k + 1;
    end loop;
    return n;
end $$;

/* La table envoyée par le MJ a-t-elle la bonne forme et un poids raisonnable ? */
create function public.groupe_etat_ok(e jsonb) returns boolean
    language sql immutable set search_path = '' as $$
    select coalesce(jsonb_typeof(e -> 'permis') = 'object' and jsonb_typeof(e -> 'ordre') = 'array' and jsonb_typeof(e -> 'envois') = 'array'
        and jsonb_typeof(e -> 'autres') = 'array' and jsonb_typeof(e #> '{butin,objets}') = 'array' and jsonb_typeof(e #> '{butin,pieces}') = 'object'
        and jsonb_typeof(e #> '{butin,parts}') = 'object' and jsonb_typeof(e #> '{butin,accords}') = 'object' and octet_length(e::text) < 600000, false);
$$;

/* Ce qu'un joueur montre aux autres : ce que le MJ permet ET que lui veut bien. */
create function public.groupe_montre(p_nom text, p_resume jsonb, p_partage jsonb, p_permis jsonb) returns jsonb
    language sql immutable set search_path = '' as $$
    select jsonb_build_object('nom', p_nom, 'qui', left(coalesce(p_resume ->> 'qui', ''), 120))
        || case when p_permis ->> 'pv' = 'true' and p_partage ->> 'pv' = 'true' then jsonb_build_object('pv', p_resume -> 'pv', 'max', p_resume -> 'max') else '{}' end
        || case when p_permis ->> 'etats' = 'true' and p_partage ->> 'etats' = 'true' then jsonb_build_object('etats', p_resume -> 'etats') else '{}' end;
$$;

-- ---------- Le MJ ----------
create function public.groupe_creer(p_code text, p_nom text, p_edition text, p_etat jsonb, p_prive jsonb) returns jsonb
    language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); neuf uuid;
begin
    if moi is null then return '{"erreur":"NON_CONNECTE"}'; end if;
    if not public.groupe_etat_ok(p_etat) or octet_length(p_prive::text) > 3000000 then return '{"erreur":"TROP_GROS"}'; end if;
    if (select count(*) from public.groupes where mj = moi) >= 20 then return '{"erreur":"TROP_DE_TABLES"}'; end if;
    insert into public.groupes (mj, code, nom, edition, etat, prive) values (moi, p_code, left(p_nom, 60), p_edition, p_etat, coalesce(p_prive, '{}'))
        on conflict (code) do nothing returning id into neuf;
    if neuf is null then return '{"erreur":"CODE_PRIS"}'; end if;
    perform public.groupe_signaler(neuf);
    return jsonb_build_object('id', neuf, 'version', 1, 'butin_n', 1);
end $$;

/* Le MJ enregistre sa table. p_version : la dernière qu'il a vue. Si un joueur a agi entre-temps,
   rien n'est écrit et il reçoit la nouvelle : sa page réunit les deux, puis recommence. */
create function public.groupe_publier(p_id uuid, p_version bigint, p_code text, p_nom text, p_edition text, p_etat jsonb, p_prive jsonb) returns jsonb
    language plpgsql security definer set search_path = '' as $$
declare g public.groupes; change boolean; bouge boolean;
begin
    select * into g from public.groupes where id = p_id and mj = auth.uid() for update;
    if not found then return '{"erreur":"FERMEE"}'; end if;
    if p_etat is not null and g.version <> p_version then return '{"erreur":"CONFLIT"}'; end if;
    if p_etat is not null and not public.groupe_etat_ok(p_etat) or octet_length(p_prive::text) > 3000000 then return '{"erreur":"TROP_GROS"}'; end if;
    if p_code <> g.code and exists (select 1 from public.groupes where code = p_code) then return '{"erreur":"CODE_PRIS"}'; end if;
    bouge := p_etat is not null and ((p_etat -> 'butin') - 'accords' - 'des') is distinct from ((g.etat -> 'butin') - 'accords' - 'des');
    if bouge then p_etat := jsonb_set(p_etat, '{butin,accords}', '{}'); end if;
    change := (p_etat is not null and p_etat <> g.etat) or left(p_nom, 60) <> g.nom;
    update public.groupes set code = p_code, nom = left(p_nom, 60), edition = p_edition, etat = coalesce(p_etat, etat), prive = coalesce(p_prive, prive),
        version = version + change::int, butin_n = butin_n + coalesce(bouge, false)::int, maj = now() where id = p_id returning * into g;
    -- Les photos qui ne servent plus s'en vont. L'heure de grâce laisse finir un envoi en cours.
    delete from public.groupe_photos f where f.groupe_id = p_id and f.maj < now() - interval '1 hour'
        and strpos(g.etat::text, f.cle) = 0 and strpos(g.prive::text, f.cle) = 0;
    if change then perform public.groupe_signaler(p_id); end if;
    return jsonb_build_object('version', g.version, 'butin_n', g.butin_n, 'etat', case when bouge then g.etat end);
end $$;

create function public.groupe_supprimer(p_id uuid) returns text
    language plpgsql security definer set search_path = '' as $$
begin
    delete from public.groupes where id = p_id and mj = auth.uid();
    return case when found then 'SUPPRIMEE' else 'FERMEE' end;
end $$;

/* Sur un autre appareil : le MJ retrouve sa table entière. */
create function public.groupe_reprendre(p_id uuid) returns jsonb
    language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('id', id, 'code', code, 'nom', nom, 'edition', edition, 'etat', etat, 'prive', prive, 'version', version, 'butin_n', butin_n)
        from public.groupes where id = p_id and mj = auth.uid();
$$;

/* Mes tables : celles que je mène, et celles où je joue. */
create function public.groupes_a_moi() returns jsonb
    language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'mj', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'nom', g.nom, 'edition', g.edition, 'maj', g.maj,
                    'joueurs', (select count(*) from public.groupe_joueurs j where j.groupe_id = g.id)) order by g.maj desc)
                from public.groupes g where g.mj = auth.uid()), '[]'),
        'joueur', coalesce((select jsonb_agg(jsonb_build_object('id', j.groupe_id, 'perso', j.perso) order by j.maj desc)
                from public.groupe_joueurs j where j.user_id = auth.uid()), '[]'));
$$;

-- ---------- Lire ----------
/* Le MJ (sans p_perso) reçoit la table et ce qui a changé dans les fiches depuis p_vues.
   Un joueur reçoit la table filtrée. « etat » est vide s'il n'a pas bougé depuis p_version. */
create function public.groupe_lire(p_id uuid, p_perso text default null, p_version bigint default 0, p_vues jsonb default '{}') returns jsonb
    language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); g public.groupes; j public.groupe_joueurs; r jsonb;
begin
    select * into g from public.groupes where id = p_id;
    if not found or moi is null then return '{"erreur":"FERMEE"}'; end if;
    r := jsonb_build_object('version', g.version, 'butin_n', g.butin_n, 'nom', g.nom, 'edition', g.edition);
    if p_perso is null then
        if g.mj <> moi then return '{"erreur":"FERMEE"}'; end if;
        return r || jsonb_build_object('etat', case when g.version <> p_version then g.etat end, 'joueurs', coalesce((
            select jsonb_agg(jsonb_build_object('u', x.user_id, 'perso', x.perso, 'nom', x.nom, 'partage', x.partage, 'resume', x.resume, 'v', x.version, 'maj', x.maj,
                'fiche', (select coalesce(jsonb_object_agg(f.key, f.value), '{}') from jsonb_each(x.fiche) f
                          where coalesce((x.vers ->> f.key)::bigint, 0) > coalesce((p_vues ->> (x.user_id || '/' || x.perso))::bigint, 0))) order by x.nom)
            from public.groupe_joueurs x where x.groupe_id = p_id), '[]'));
    end if;
    select * into j from public.groupe_joueurs where groupe_id = p_id and user_id = moi and perso = p_perso;
    if not found then return '{"erreur":"FERMEE"}'; end if;
    return r || jsonb_build_object('moi', j.nom, 'partage', j.partage,
        'etat', case when g.version <> p_version then (g.etat - 'autres') || jsonb_build_object('envois',
            coalesce((select jsonb_agg(e order by ord) from jsonb_array_elements(g.etat -> 'envois') with ordinality t(e, ord) where e ->> 'a' = j.nom), '[]')) end,
        'allies', (select coalesce(jsonb_agg(public.groupe_montre(x.nom, x.resume, x.partage, g.etat -> 'permis') order by x.nom), '[]')
                   from public.groupe_joueurs x where x.groupe_id = p_id and (x.user_id, x.perso) is distinct from (moi, p_perso)) || (g.etat -> 'autres'));
end $$;

-- ---------- Le joueur ----------
create function public.groupe_rejoindre(p_code text, p_perso text, p_nom text) returns jsonb
    language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); g public.groupes; n text;
begin
    if moi is null then return '{"erreur":"NON_CONNECTE"}'; end if;
    delete from public.groupe_essais where quand < now() - interval '1 hour';
    if (select count(*) from public.groupe_essais where user_id = moi) >= 15 then return '{"erreur":"TROP_D_ESSAIS"}'; end if;
    select * into g from public.groupes where code = upper(btrim(p_code)) for update;
    if not found then insert into public.groupe_essais (user_id) values (moi); return '{"erreur":"CODE_INCONNU"}'; end if;
    if exists (select 1 from public.groupe_joueurs where groupe_id = g.id and user_id = moi and perso = p_perso) then return jsonb_build_object('id', g.id); end if;
    if (select count(*) from public.groupe_joueurs where groupe_id = g.id) >= 12 then return '{"erreur":"COMPLET"}'; end if;
    n := public.groupe_nom_libre(g.id, g.etat, p_nom, moi, p_perso);
    insert into public.groupe_joueurs (groupe_id, user_id, perso, nom) values (g.id, moi, p_perso, n);
    perform public.groupe_signaler(g.id);
    return jsonb_build_object('id', g.id);
end $$;

/* Le joueur envoie ce qui a changé sur sa fiche. Une clé à « null » a disparu. */
create function public.groupe_fiche(p_id uuid, p_perso text, p_nom text, p_fiche jsonb, p_resume jsonb, p_partage jsonb) returns jsonb
    language plpgsql security definer set search_path = '' as $$
declare g public.groupes; j public.groupe_joueurs; n text; v bigint;
begin
    select * into g from public.groupes where id = p_id for update;
    if not found then return '{"erreur":"FERMEE"}'; end if;
    select * into j from public.groupe_joueurs where groupe_id = p_id and user_id = auth.uid() and perso = p_perso for update;
    if not found then return '{"erreur":"FERMEE"}'; end if;
    v := j.version + 1; p_fiche := coalesce(p_fiche, '{}');
    if exists (select 1 from jsonb_each(p_fiche) x where x.key !~ '^dnd-[A-Za-z0-9_-]{1,80}$' or jsonb_typeof(x.value) not in ('string', 'null')) then return '{"erreur":"FICHE"}'; end if;
    j.fiche := j.fiche || p_fiche;
    if octet_length(j.fiche::text) > 2500000 or octet_length(p_resume::text) > 6000 then return '{"erreur":"TROP_GROS"}'; end if;
    n := public.groupe_nom_libre(p_id, g.etat, p_nom, j.user_id, p_perso);
    if n <> j.nom and btrim(replace(p_nom, '/', ' ')) <> regexp_replace(j.nom, ' \d+$', '') then
        update public.groupes set etat = public.groupe_renommer(etat, j.nom, n), version = version + 1, maj = now() where id = p_id;
    else n := j.nom; end if;
    update public.groupe_joueurs set nom = n, fiche = j.fiche, resume = coalesce(p_resume, resume),
        partage = jsonb_build_object('pv', p_partage ->> 'pv' = 'true', 'etats', p_partage ->> 'etats' = 'true'),
        vers = j.vers || (select coalesce(jsonb_object_agg(k, v), '{}') from jsonb_object_keys(p_fiche) k), version = v, maj = now()
        where groupe_id = p_id and user_id = j.user_id and perso = p_perso;
    perform public.groupe_signaler(p_id);
    return jsonb_build_object('nom', n);
end $$;

/* Un geste du joueur, sous son nom et celui-là seulement. p_cle : le même geste, renvoyé après une coupure, ne compte qu'une fois.
   { pris:{objet:n}, part:{Or:3}|null, accord:true, butin_n:…, depot:{…}, des:objet, init:17, fini:'j:Nom', reponses:{envoi:'accepte'} } */
create function public.groupe_geste(p_id uuid, p_perso text, p_cle text, p_geste jsonb) returns jsonb
    language plpgsql security definer set search_path = '' as $$
declare
    g public.groupes; j public.groupe_joueurs; e jsonb; b jsonb; o jsonb; avant jsonb; k text; v text; i int; n int; reste int; id_moi text; rang int; total int; tours int; jets jsonb;
begin
    select * into g from public.groupes where id = p_id for update;
    if not found then return '{"erreur":"FERMEE"}'; end if;
    select * into j from public.groupe_joueurs where groupe_id = p_id and user_id = auth.uid() and perso = p_perso for update;
    if not found then return '{"erreur":"FERMEE"}'; end if;
    if p_cle = any (j.gestes) then return '{"deja":true}'; end if;
    e := g.etat; b := e -> 'butin'; id_moi := 'j:' || j.nom;

    -- Le butin : ce que je prends, ma part, ce que je pose, un départage aux dés.
    avant := (b - 'accords') - 'des';
    if jsonb_typeof(p_geste -> 'pris') = 'object' then
        for k, v in select * from jsonb_each_text(p_geste -> 'pris') loop
            select ord - 1, t.o into i, o from jsonb_array_elements(b -> 'objets') with ordinality t(o, ord) where t.o ->> 'id' = k;
            continue when i is null;
            n := greatest(0, least(v::int, (o ->> 'qte')::int));
            b := jsonb_set(b, array['objets', i::text, 'pris'], (coalesce(o -> 'pris', '{}') - j.nom) || case when n > 0 then jsonb_build_object(j.nom, n) else '{}' end);
            i := null;
        end loop;
    end if;
    if p_geste ? 'part' then
        b := jsonb_set(b, '{parts}', (b -> 'parts') - j.nom);
        if jsonb_typeof(p_geste -> 'part') = 'object' then
            o := '{}';
            foreach k in array array['Platine', 'Or', 'Électrum', 'Argent', 'Cuivre'] loop
                reste := coalesce((b -> 'pieces' ->> k)::int, 0) - coalesce((select sum((x.value ->> k)::int) from jsonb_each(b -> 'parts') x), 0);
                n := greatest(0, least(coalesce((p_geste -> 'part' ->> k)::int, 0), reste));
                if n > 0 then o := o || jsonb_build_object(k, n); end if;
            end loop;
            b := jsonb_set(b, array['parts', j.nom], o);
        end if;
    end if;
    if jsonb_typeof(p_geste -> 'depot') = 'object' and jsonb_array_length(b -> 'objets') < 200 then
        o := p_geste -> 'depot'; n := greatest(1, least(coalesce((o ->> 'qte')::int, 1), 9999)); k := left(btrim(o ->> 'nom'), 100);
        if coalesce(k, '') <> '' then
            select ord - 1 into i from jsonb_array_elements(b -> 'objets') with ordinality t(x, ord) where x ->> 'nom' = k;
            if i is not null then b := jsonb_set(b, array['objets', i::text, 'qte'], to_jsonb((b #>> array['objets', i::text, 'qte'])::int + n));
            else b := jsonb_set(b, '{objets}', (b -> 'objets') || jsonb_build_array(jsonb_build_object('id', left(o ->> 'id', 40), 'nom', k, 'qte', n, 'desc', left(coalesce(o ->> 'desc', ''), 4000),
                'image', left(o ->> 'image', 40), 'photo', case when o ->> 'photo' ~ '^bb:[0-9a-f]{40}$' then o ->> 'photo' end,
                'couleur', case when o ->> 'couleur' ~ '^#[0-9a-fA-F]{3,8}$' then o ->> 'couleur' end, 'pris', '{}'::jsonb))); end if;
            i := null;
        end if;
    end if;
    if p_geste ? 'des' then      -- la base lance : personne ne choisit son résultat
        select ord - 1, t.o into i, o from jsonb_array_elements(b -> 'objets') with ordinality t(o, ord) where t.o ->> 'id' = p_geste ->> 'des';
        select sum(x.value::int) into total from jsonb_each_text(o -> 'pris') x;
        if i is not null and o -> 'pris' ? j.nom and total > (o ->> 'qte')::int then
            select jsonb_agg(jsonb_build_object('q', t.q, 'n', t.n, 'd', t.d) order by t.d desc, t.r) into jets
                from (select x.key q, x.value::int n, 1 + floor(random() * 20)::int d, random() r from jsonb_each_text(o -> 'pris') x) t;
            reste := (o ->> 'qte')::int; o := jsonb_set(o, '{pris}', '{}');
            for k, n in select x ->> 'q', (x ->> 'n')::int from jsonb_array_elements(jets) x loop
                n := least(n, reste); reste := reste - n; if n > 0 then o := jsonb_set(o, array['pris', k], to_jsonb(n)); end if;
            end loop;
            b := jsonb_set(b, array['objets', i::text], o);
            b := jsonb_set(b, '{des}', jsonb_build_object('n', p_cle, 'nom', o ->> 'nom', 'jets', jets));
        end if;
        i := null;
    end if;
    if ((b - 'accords') - 'des') is distinct from avant then
        b := jsonb_set(b, '{accords}', '{}'); g.butin_n := g.butin_n + 1;
    elsif p_geste ? 'accord' then
        if p_geste ->> 'accord' <> 'true' then b := jsonb_set(b, '{accords}', '{}');
        elsif (p_geste ->> 'butin_n')::bigint = g.butin_n then b := jsonb_set(b, array['accords', j.nom], 'true'); end if;
    end if;
    e := jsonb_set(e, '{butin}', b);

    -- Ce que le MJ m'a envoyé : je réponds, et seulement à mes envois.
    if jsonb_typeof(p_geste -> 'reponses') = 'object' then
        for k, v in select * from jsonb_each_text(p_geste -> 'reponses') loop
            continue when v not in ('accepte', 'refuse', 'attente');
            select ord - 1 into i from jsonb_array_elements(e -> 'envois') with ordinality t(x, ord)
                where x ->> 'id' = k and x ->> 'a' = j.nom and x ->> 'statut' in ('attente', 'accorde', 'accepte', 'refuse');
            if i is not null then e := jsonb_set(e, array['envois', i::text, 'statut'], to_jsonb(v)); end if;
            i := null;
        end loop;
    end if;

    -- Le combat : entrer dans l'ordre, puis finir son tour quand c'est le sien.
    if p_geste ? 'init' and jsonb_array_length(e -> 'ordre') > 0 and not exists (select 1 from jsonb_array_elements(e -> 'ordre') x where x ->> 'id' = id_moi) then
        n := greatest(-20, least((p_geste ->> 'init')::int, 99));
        select jsonb_agg(t.x order by (t.x ->> 'val')::numeric desc, t.ord) into o
            from (select x, ord from jsonb_array_elements(e -> 'ordre') with ordinality s(x, ord)
                  union all select jsonb_build_object('id', id_moi, 'nom', j.nom, 'val', n), 100000) t;
        e := jsonb_set(e, '{ordre}', o);
        if e ->> 'lance' is distinct from 'true' then e := jsonb_set(e, '{actif}', o #> '{0,id}'); end if;
    end if;
    if p_geste ->> 'fini' = id_moi and e ->> 'actif' = id_moi then
        total := jsonb_array_length(e -> 'ordre'); tours := total;
        select ord - 1 into rang from jsonb_array_elements(e -> 'ordre') with ordinality t(x, ord) where x ->> 'id' = id_moi;
        loop
            rang := rang + 1; tours := tours - 1;
            if rang >= total then rang := 0; e := jsonb_set(e, '{round}', to_jsonb(coalesce((e ->> 'round')::int, 1) + 1)); end if;
            exit when tours <= 0 or not coalesce((e #>> array['ordre', rang::text, 'mort'])::boolean, false);
        end loop;
        e := jsonb_set(e, '{actif}', e #> array['ordre', rang::text, 'id']) || '{"lance":true}';
    end if;

    if not public.groupe_etat_ok(e) then return '{"erreur":"TROP_GROS"}'; end if;
    update public.groupe_joueurs set gestes = (array_append(j.gestes, left(p_cle, 60)))[greatest(1, cardinality(j.gestes) - 38):], maj = now()
        where groupe_id = p_id and user_id = j.user_id and perso = p_perso;
    if e <> g.etat then
        update public.groupes set etat = e, version = version + 1, butin_n = g.butin_n, maj = now() where id = p_id;
        perform public.groupe_signaler(p_id);
    end if;
    return '{"fait":true}';
end $$;

/* Quitter, ou, pour le MJ, retirer quelqu'un. */
create function public.groupe_sortir(p_id uuid, p_user uuid, p_perso text) returns text
    language plpgsql security definer set search_path = '' as $$
declare g public.groupes; n text;
begin
    select * into g from public.groupes where id = p_id for update;
    if not found or not (coalesce(p_user, auth.uid()) = auth.uid() or g.mj = auth.uid()) then return 'FERMEE'; end if;
    delete from public.groupe_joueurs where groupe_id = p_id and user_id = coalesce(p_user, auth.uid()) and perso = p_perso returning nom into n;
    if n is null then return 'FERMEE'; end if;
    update public.groupes set etat = public.groupe_renommer(etat, n, null), version = version + 1, butin_n = butin_n + 1, maj = now() where id = p_id;
    perform public.groupe_signaler(p_id);
    return 'PARTI';
end $$;

-- ---------- Les photos ----------
create function public.groupe_photo_poser(p_id uuid, p_cle text, p_photo text) returns text
    language plpgsql security definer set search_path = '' as $$
begin
    if not public.groupe_membre(p_id) then return 'FERMEE'; end if;
    if (select count(*) from public.groupe_photos where groupe_id = p_id) >= 300 then return 'TROP_DE_PHOTOS'; end if;
    insert into public.groupe_photos (groupe_id, cle, photo) values (p_id, p_cle, p_photo) on conflict (groupe_id, cle) do update set maj = now();
    return 'POSEE';
end $$;
/* Un joueur ne reçoit que les photos de ce qu'il a le droit de voir : le butin et ses envois. */
create function public.groupe_photos_lire(p_id uuid, p_cles text[]) returns jsonb
    language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_object_agg(f.cle, f.photo), '{}') from public.groupe_photos f join public.groupes g on g.id = f.groupe_id
        where f.groupe_id = p_id and f.cle = any (p_cles) and (g.mj = auth.uid()
            or (public.groupe_membre(p_id) and strpos((g.etat -> 'butin')::text, f.cle) > 0)
            or exists (select 1 from public.groupe_joueurs j, jsonb_array_elements(g.etat -> 'envois') e
                       where j.groupe_id = p_id and j.user_id = auth.uid() and e ->> 'a' = j.nom and e #>> '{x,photo}' = f.cle));
$$;

-- ---------- Qui peut appeler quoi ----------
do $$
declare r record;
begin
    for r in select p.oid::regprocedure as f, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~ '^groupes?_' loop
        execute format('revoke execute on function %s from public, anon, authenticated', r.f);
        if r.proname in ('groupe_membre', 'groupe_creer', 'groupe_publier', 'groupe_supprimer', 'groupe_reprendre', 'groupes_a_moi', 'groupe_lire',
                         'groupe_rejoindre', 'groupe_fiche', 'groupe_geste', 'groupe_sortir', 'groupe_photo_poser', 'groupe_photos_lire') then
            execute format('grant execute on function %s to authenticated', r.f);
        end if;
    end loop;
end $$;

-- Seul le signal est diffusé en direct.
alter publication supabase_realtime add table public.groupe_signaux;

commit;
