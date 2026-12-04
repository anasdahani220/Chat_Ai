-- Étape 3 (suite) : icône et position du widget (à exécuter une fois dans Supabase > SQL Editor)
alter table shop_settings add column if not exists widget_icon text not null default 'logo';
alter table shop_settings add column if not exists widget_position text not null default 'right'
  check (widget_position in ('right', 'left', 'center'));
