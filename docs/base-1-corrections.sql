-- =====================================================
-- base-1-corrections.sql : remettre la base au propre
--
-- Appliqué le 26 décembre 2026. À passer avant base-2-groupe.sql.
-- Aucune ligne n'est effacée ici : on ne change que des règles d'accès,
-- des limites et des fonctions. Tout passe d'un bloc, ou rien.
-- =====================================================
begin;

-- ---------- 1. Les anciennes tables de session ----------
-- Vieux essais, et plus aucune page ne s'en sert : le groupe en direct a les siennes.
-- On retire toutes leurs règles. Sans règle, personne n'y lit ni n'y écrit.
do $$
declare r record;
begin
    for r in select tablename, policyname from pg_policies
             where schemaname = 'public' and tablename in ('sessions', 'session_players', 'session_state', 'session_bans') loop
        execute format('drop policy %I on public.%I', r.policyname, r.tablename);
    end loop;
    for r in select tablename from pg_publication_tables
             where pubname = 'supabase_realtime' and schemaname = 'public' and tablename in ('session_players', 'session_state') loop
        execute format('alter publication supabase_realtime drop table public.%I', r.tablename);
    end loop;
end $$;
revoke execute on function public.join_session(text, text, text) from public, anon, authenticated;

-- ---------- 2. Les images : chacun dans son dossier ----------
-- Restent : ajouter, remplacer et effacer dans son propre dossier.
drop policy if exists "gm_assets_write_app"        on storage.objects;
drop policy if exists "gm-assets upload perso"     on storage.objects;
drop policy if exists "gm-assets suppression perso" on storage.objects;
drop policy if exists "gm-assets public read"      on storage.objects;
drop policy if exists "gm_assets_read_app"         on storage.objects;
drop policy if exists "gm-assets lecture publique" on storage.objects;
-- Une image garde son adresse publique. Seule la LISTE des fichiers devient privée.
drop policy if exists "gm-assets lister les miens" on storage.objects;
create policy "gm-assets lister les miens" on storage.objects for select to authenticated
    using (bucket_id = 'gm-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- 3. Les données des personnages ----------
-- Deux règles en double laissaient passer des images plus lourdes que la limite.
drop policy if exists character_data_owner     on public.character_data;
drop policy if exists character_data_owner_app on public.character_data;
-- Et on n'écrit que dans un personnage à soi.
drop policy if exists character_data_insert_own on public.character_data;
create policy character_data_insert_own on public.character_data for insert to authenticated
    with check (user_id = (select auth.uid())
                and exists (select 1 from public.characters c where c.id = character_id and c.user_id = (select auth.uid()))
                and public.image_quota_ok(key, value, character_id));
drop policy if exists character_data_update_own on public.character_data;
create policy character_data_update_own on public.character_data for update to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid())
                and exists (select 1 from public.characters c where c.id = character_id and c.user_id = (select auth.uid()))
                and public.image_quota_ok(key, value, character_id));

-- ---------- 4. Les limites ----------
-- Un site entre amis : 50 personnages en ligne au lieu de 3, et « Mon contenu » pour tous.
create or replace function public.free_character_quota() returns integer
    language sql immutable set search_path = '' as $$ select 50; $$;
drop policy if exists homebrew_insert_own on public.homebrew_entries;
drop policy if exists homebrew_update_own on public.homebrew_entries;
drop policy if exists homebrew_delete_own on public.homebrew_entries;
create policy homebrew_insert_own on public.homebrew_entries for insert to authenticated with check (user_id = (select auth.uid()));
create policy homebrew_update_own on public.homebrew_entries for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy homebrew_delete_own on public.homebrew_entries for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- 5. Règles en double, sans effet propre ----------
drop policy if exists "gm owns campaigns"      on public.gm_campaigns;
drop policy if exists gm_campaigns_owner_app   on public.gm_campaigns;
drop policy if exists gm_tree_owner_all        on public.gm_tree;
drop policy if exists gm_tree_owner_app        on public.gm_tree;

-- ---------- 6. Fonctions internes ----------
-- Un visiteur sans compte n'a aucune raison de les appeler.
do $$
declare r record;
begin
    for r in select p.oid::regprocedure as f, p.prorettype = 'trigger'::regtype as declencheur
             from pg_proc p where p.pronamespace = 'public'::regnamespace
               and (p.prorettype = 'trigger'::regtype or p.proname like 'admin\_%'
                    or p.proname in ('personnage_restaurer', 'personnage_supprimer', 'personnage_supprimer_definitivement', 'personnages_corbeille')) loop
        execute format('revoke execute on function %s from public, anon', r.f);
        if r.declencheur then execute format('revoke execute on function %s from authenticated', r.f);
        else execute format('grant execute on function %s to authenticated', r.f); end if;
    end loop;
    for r in select p.oid::regprocedure as f from pg_proc p where p.pronamespace = 'public'::regnamespace
               and p.proname in ('purge_expired_bans', 'touch_updated_at', 'corbeille_duree', 'tombes_seuil_signalements', 'tombes_quota') loop
        execute format('alter function %s set search_path = public', r.f);
    end loop;
end $$;

-- ---------- 7. Supprimer son compte ----------
-- Seul le titulaire connecté peut l'appeler, pour lui-même, et il doit l'écrire en toutes lettres.
-- La page retire d'abord ses fichiers : la base interdit de les effacer d'ici.
create or replace function public.compte_supprimer(p_confirmation text) returns text
    language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
    if moi is null then return 'NON_CONNECTE'; end if;
    if p_confirmation is distinct from 'SUPPRIMER' then return 'PAS_CONFIRME'; end if;
    if exists (select 1 from storage.objects o where o.bucket_id in ('gm-assets', 'tombes') and (storage.foldername(o.name))[1] = moi::text) then return 'FICHIERS'; end if;
    -- Un personnage déjà à la corbeille s'efface vraiment ; les autres y seraient seulement déplacés.
    update public.characters set deleted_at = coalesce(deleted_at, now()) where user_id = moi;
    update public.tombes set portrait = null where user_id = moi and portrait is not null;
    delete from auth.users where id = moi;      -- le reste suit : personnages, contenus, tables
    return 'SUPPRIME';
end $$;
revoke execute on function public.compte_supprimer(text) from public, anon;
grant execute on function public.compte_supprimer(text) to authenticated;

commit;
