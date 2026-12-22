-- Étape 11 : sécurité (à exécuter dans Supabase > SQL Editor)
-- Sans RLS, la clé publique permettait de lire, modifier ou effacer ces tables depuis Internet.

alter table public.documents enable row level security;              -- accès serveur uniquement
alter table if exists public.n8n_chat_histories enable row level security;  -- ancien historique n8n

-- La recherche dans les documents doit respecter ces règles (et non les contourner)
do $$
declare f record;
begin
  for f in select oid::regprocedure as sig from pg_proc
           where proname = 'match_documents' and pronamespace = 'public'::regnamespace loop
    execute format('alter function %s security invoker', f.sig);
  end loop;
end $$;

-- Contrôle : la liste des comptes administrateurs (il ne doit y avoir que les vôtres)
select u.email, p.role, u.created_at
from public.profiles p join auth.users u on u.id = p.id
where p.role = 'admin';
