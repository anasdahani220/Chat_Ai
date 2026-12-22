-- Étape 10 : sécurité (à exécuter dans Supabase > SQL Editor)

-- 1. Personne ne peut modifier son profil (ni son rôle) depuis le navigateur.
--    L'application écrit dans « profiles » uniquement côté serveur (clé secrète).
revoke insert, update, delete on public.profiles from anon, authenticated;

-- 2. Vérification : toutes les tables doivent avoir rls = true
select c.relname as table_name, c.relrowsecurity as rls,
       coalesce(string_agg(p.policyname || ' (' || p.cmd || ')', ', '), 'aucune règle') as regles
from pg_class c
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
where c.relkind = 'r'
group by c.relname, c.relrowsecurity
order by c.relrowsecurity, c.relname;
