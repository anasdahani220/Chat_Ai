-- Apprentissage : réponses ajoutées ou corrigées par la boutique (à exécuter une fois dans Supabase > SQL Editor)
create table if not exists faq_answers (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  origin text not null default 'manual' check (origin in ('unanswered', 'corrected', 'manual')),
  message_id uuid,                     -- message de l'assistant à l'origine (sans réponse ou jugé pas utile)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table faq_answers enable row level security;  -- accès serveur uniquement

-- Une question traitée (réponse ajoutée, corrigée ou ignorée) ne s'affiche plus dans le tableau de bord
alter table messages add column if not exists resolved_at timestamptz;
