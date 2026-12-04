-- Étape 2 : panneau d'administration (à exécuter une fois dans Supabase > SQL Editor)

-- 1. Rôle des utilisateurs : 'client' par défaut, 'admin' pour le responsable de la boutique
alter table profiles add column if not exists role text not null default 'client'
  check (role in ('client', 'admin'));

-- 2. Donner le rôle admin à votre compte (remplacez l'e-mail par le vôtre)
update profiles set role = 'admin'
where id = (select id from auth.users where email = 'VOTRE_EMAIL@gmail.com');

-- 3. Vérification
select p.full_name, u.email, p.role
from profiles p join auth.users u on u.id = p.id
order by p.role;
