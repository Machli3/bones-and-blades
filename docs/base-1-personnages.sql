-- =====================================================
-- base-1-personnages.sql : comptes, personnages, corbeille, contenu perso
--
-- Pour une base Supabase neuve. À passer en premier, puis base-2-groupe.sql.
-- =====================================================

create table public.characters (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid not null references auth.users (id) on delete cascade,
    name       text not null,
    level      integer default 1,
    class      text default '',
    created_at timestamptz default now(),
    updated_at timestamptz default now(),
    archived   boolean not null default false,
    sort_order integer,
    deleted_at timestamptz                     -- rempli : le personnage est à la corbeille
);
create index characters_user_sort_idx on public.characters (user_id, archived, sort_order);

create table public.character_data (
    id           uuid primary key default gen_random_uuid(),
    character_id uuid not null references public.characters (id) on delete cascade,
    user_id      uuid not null references auth.users (id) on delete cascade,
    key          text not null,
    value        text,
    updated_at   timestamptz default now(),
    unique (character_id, key)
);
create index character_data_user_idx on public.character_data (user_id);

create table public.homebrew_entries (
    user_id    uuid not null references auth.users (id) on delete cascade,
    type       text not null,
    entry_id   text not null,
    data       jsonb,
    deleted    boolean not null default false,
    updated_at timestamptz not null default now(),
    primary key (user_id, type, entry_id)
);

alter table public.characters       enable row level security;
alter table public.character_data   enable row level security;
alter table public.homebrew_entries enable row level security;
revoke all on public.characters, public.character_data, public.homebrew_entries from public, anon, authenticated;
grant select, insert, update, delete on public.characters, public.character_data, public.homebrew_entries to authenticated;

create function public.touch_updated_at() returns trigger
    language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
create trigger homebrew_touch before update on public.homebrew_entries for each row execute function public.touch_updated_at();

create function public.personnages_max() returns integer language sql immutable set search_path = '' as $$ select 50; $$;
create function public.corbeille_duree() returns interval language sql immutable set search_path = '' as $$ select interval '30 days'; $$;

create function public.personnage_place() returns boolean
    language sql stable security definer set search_path = '' as $$
    select count(*) < public.personnages_max() from public.characters where user_id = (select auth.uid()) and deleted_at is null;
$$;

create function public.image_place(p_key text, p_value text, p_char uuid) returns boolean
    language sql stable security definer set search_path = '' as $$
    select case when p_key is distinct from 'dnd-avatar' or coalesce(p_value, '') = '' then true
        when length(p_value) * 3 / 4 > 300 * 1024 then false
        else (select coalesce(sum(length(d.value) * 3 / 4), 0) from public.character_data d
              where d.user_id = (select auth.uid()) and d.key = 'dnd-avatar' and d.character_id is distinct from p_char)
             + length(p_value) * 3 / 4 <= 15 * 1024 * 1024 end;
$$;

create policy characters_lire on public.characters for select to authenticated using (user_id = (select auth.uid()) and deleted_at is null);
create policy characters_creer on public.characters for insert to authenticated with check (user_id = (select auth.uid()) and deleted_at is null and public.personnage_place());
create policy characters_modifier on public.characters for update to authenticated using (user_id = (select auth.uid()) and deleted_at is null) with check (user_id = (select auth.uid()) and deleted_at is null);
create policy characters_supprimer on public.characters for delete to authenticated using (user_id = (select auth.uid()));

create policy character_data_lire on public.character_data for select to authenticated using (user_id = (select auth.uid()));
create policy character_data_creer on public.character_data for insert to authenticated
    with check (user_id = (select auth.uid()) and exists (select 1 from public.characters c where c.id = character_id and c.user_id = (select auth.uid())) and public.image_place(key, value, character_id));
create policy character_data_modifier on public.character_data for update to authenticated using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()) and exists (select 1 from public.characters c where c.id = character_id and c.user_id = (select auth.uid())) and public.image_place(key, value, character_id));
create policy character_data_supprimer on public.character_data for delete to authenticated using (user_id = (select auth.uid()));

create policy homebrew_a_moi on public.homebrew_entries for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

/* Une suppression directe passe aussi par la corbeille. Une ligne déjà à la corbeille s'efface vraiment. */
create function public.characters_suppression_douce() returns trigger
    language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null or old.deleted_at is not null then return old; end if;
    update public.characters set deleted_at = now() where id = old.id;
    return null;
end $$;
create trigger characters_suppression_douce before delete on public.characters for each row execute function public.characters_suppression_douce();

create function public.personnage_supprimer(p_id uuid) returns text
    language plpgsql security definer set search_path = '' as $$
begin
    update public.characters set deleted_at = now() where id = p_id and user_id = auth.uid() and deleted_at is null;
    return case when found then 'corbeille' else 'introuvable' end;
end $$;

create function public.personnage_restaurer(p_id uuid) returns text
    language plpgsql security definer set search_path = '' as $$
begin
    if not exists (select 1 from public.characters where id = p_id and user_id = auth.uid() and deleted_at >= now() - public.corbeille_duree()) then return 'introuvable'; end if;
    if not public.personnage_place() then return 'quota'; end if;
    update public.characters set deleted_at = null where id = p_id and user_id = auth.uid();
    return 'restaure';
end $$;

create function public.personnage_supprimer_definitivement(p_id uuid) returns text
    language plpgsql security definer set search_path = '' as $$
begin
    delete from public.characters where id = p_id and user_id = auth.uid() and deleted_at is not null;
    return case when found then 'supprime' else 'introuvable' end;
end $$;

/* Ma corbeille. Ce qui y dort depuis plus de 30 jours s'efface au passage. */
create function public.personnages_corbeille() returns table (id uuid, name text, level integer, class text, deleted_at timestamptz, purge_at timestamptz)
    language plpgsql security definer set search_path = '' as $$
begin
    delete from public.characters c where c.user_id = auth.uid() and c.deleted_at < now() - public.corbeille_duree();
    return query select c.id, c.name, c.level, c.class, c.deleted_at, c.deleted_at + public.corbeille_duree()
        from public.characters c where c.user_id = auth.uid() and c.deleted_at is not null order by c.deleted_at desc;
end $$;

/* Supprimer son compte : seulement le sien, et en l'écrivant en toutes lettres. */
create function public.compte_supprimer(p_confirmation text) returns text
    language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
    if moi is null then return 'NON_CONNECTE'; end if;
    if p_confirmation is distinct from 'SUPPRIMER' then return 'PAS_CONFIRME'; end if;
    update public.characters set deleted_at = coalesce(deleted_at, now()) where user_id = moi;
    delete from auth.users where id = moi;
    return 'SUPPRIME';
end $$;

do $$
declare r record;
begin
    for r in select p.oid::regprocedure as f, p.prorettype = 'trigger'::regtype as d from pg_proc p where p.pronamespace = 'public'::regnamespace
        and p.proname in ('touch_updated_at','personnages_max','corbeille_duree','personnage_place','image_place','characters_suppression_douce','personnage_supprimer','personnage_restaurer','personnage_supprimer_definitivement','personnages_corbeille','compte_supprimer') loop
        execute format('revoke execute on function %s from public, anon, authenticated', r.f);
        if not r.d then execute format('grant execute on function %s to authenticated', r.f); end if;
    end loop;
end $$;
