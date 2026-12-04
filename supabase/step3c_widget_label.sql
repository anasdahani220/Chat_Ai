-- Étape 3 (suite) : texte au-dessus de la bulle + logo personnalisé (à exécuter une fois dans Supabase > SQL Editor)
alter table shop_settings add column if not exists widget_label text not null default 'Besoin d’aide ? Discutons !';
alter table shop_settings add column if not exists widget_custom_icon text not null default '';
