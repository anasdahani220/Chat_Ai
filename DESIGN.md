# Porterly : système visuel (plateforme ; la boutique garde sa marque, ex. Nova Store)

Monde : **charbon et sable**, sombre, chaud, sobre. Interface de travail (mode Operate) :
la marque vit dans les détails précis, pas dans la décoration. Les jetons sont dans
`app/globals.css` (préfixe `--nv-`) ; l'administration réutilise les mêmes valeurs via
`components/admin/ui.tsx`.

## Couleur
| Jeton | Valeur | Usage |
|---|---|---|
| `--nv-ink` | #1E1E1C | fond de page |
| `--nv-ink-2` | #181816 | panneaux (barre latérale, en-têtes) |
| `--nv-raise` / `--nv-raise-2` | blanc 5 % / 8 % | surfaces posées, survol |
| `--nv-line` / `--nv-line-strong` | blanc 8 % / 14 % | séparateurs, contours de champs |
| `--nv-sand` | #D8CBB3 | accent unique : action principale, sélection, état actif, focus |
| `--nv-sand-hi` | #EAE1CF | survol de l'accent, texte mis en gras |
| `--nv-text` / `-2` / `-3` | blanc 92 / 66 / 56 % | texte, secondaire, libellés (tous ≥ 4,5:1 sur le charbon) |
| `--nv-danger` / `--nv-success` | #F08A80 / #8FCB9B | erreurs, état en ligne |

Le sable ne sert jamais de décoration. Fond : charbon plein, avec une seule lueur sable
douce en bas de page (posée sur le charbon, jamais sur le blanc du `body`).

## Typographie
Une seule famille : **Inter**. Échelle serrée : 12 · 13 · 14 · 14,5 (corps du chat) · 16 · 22–24 (titres).
Graisses 400 / 500 / 600–650. Interlettrage −0,02em sur les titres seulement. Chiffres
tabulaires (`.nv-num`) pour les montants, durées et tableaux. Espace insécable avant « ? ! : ; ».

## Forme et profondeur
Rayons : 8 (lignes de liste), 12 (boutons, champs, cartes), 20 (zone de saisie, cartes de connexion).
Ombres avec décalage et flou doux uniquement (`0 10px 30px rgba(0,0,0,.35)`). Pas de verre,
pas de dégradé de texte, pas de barre de couleur sur un seul côté.

## Composants
- **Boutons** `.nv-btn` (40 px) : `-primary` sable plein (une action principale par écran),
  `-soft` sable 14 % + contour. `.nv-icon-btn` 36 px pour les actions secondaires, toujours avec `aria-label`.
- **Champs** `.nv-field` (44 px) + `.nv-label` visible ; erreur via `aria-invalid` + message sous le champ.
- **Liste de conversations** `.nv-session` : bouton d'ouverture + bouton supprimer (visible au survol,
  au focus, sur l'élément actif et toujours sur écran tactile).
- **Menu** `.nv-menu` : se ferme au clic extérieur et avec Échap.
- **Zone de saisie** `Composer` : texte + message vocal uniquement (les seules entrées réellement traitées).
- **Icônes** : Lucide, trait 2, 14–18 px. Jamais de caractères Unicode ni d'emoji comme icône.

## Mouvement
150–250 ms, `cubic-bezier(0.16, 1, 0.3, 1)`. Le mouvement montre un état (survol, chargement,
« l'assistant écrit »), rien d'autre. Tout s'arrête avec `prefers-reduced-motion`.

## Surfaces du navigateur
Sélection sable 35 %, curseur de saisie sable, barres de défilement fines sable 22 %,
anneau de focus sable 2 px décalé de 2 px, `color-scheme: dark`.

## Mise en page
Chat : colonne de 720 px max. Barre latérale 272 px ; en dessous de 860 px elle devient un tiroir
avec voile, fermé par défaut. Administration : 1100 px (1400 px pour l'onglet Widget).

## Administration
- En-tête collant : logo, compte, « Retour au chat » ; onglets avec icônes (`.nv-tab`, `role="tablist"`),
  l'onglet actif est gardé dans l'adresse (`/admin#commandes`). Les onglets défilent horizontalement sur mobile.
- Chiffres clés dans **une seule bande** (`<dl>`), chiffres en couleur de texte : le sable reste réservé aux actions.
- Graphique : barres sable atténué, aujourd'hui en sable plein, étiquettes de jours raccourcies sur mobile.
- Tableaux `.nv-table` (chiffres tabulaires, actions en `.nv-icon-btn` avec `aria-label`), défilement horizontal si besoin.
- Chargement : squelettes `Skeleton` ; erreur de chargement : `LoadError` avec « Réessayer ».
- États vides qui expliquent quoi faire (ex. « Importez votre FAQ… »).
- Statuts : point de couleur + libellé (succès vert, rupture/annulation rouge) ; jamais la couleur seule.
- Import de documents : zone de dépôt `.nv-drop` (clic ou glisser-déposer), contrôle du format et de la taille avant l'envoi.
- Confirmations destructives : toast `confirmToast` (bouton Annuler focalisé par défaut, action en rouge).

## Structure de l'application (refonte)
L'utilisateur connecté est le gérant de la boutique ; ses clients parlent à l'assistant via le widget, WhatsApp
ou l'application. Barre latérale fixe de 256 px (tiroir sous 900 px) :
Tableau de bord · Conversations · Commandes · Catalogue · Base de connaissances · Canaux · Personnalisation ·
Tester l'assistant ; en bas, la bulle du compte (Profil, Se déconnecter).
- Chaque page : `PageHeader` (titre 22 px + phrase d'aide) dans `Page` (1120 px, 1400 px pour le widget).
- Conversations : tous canaux réunis, puce de canal (icône + libellé), filtres en pastilles `.nv-filter`,
  panneau de lecture à droite `.nv-panel` (560 px, plein écran sur mobile, Échap pour fermer), correction
  d'une réponse directement dans le panneau.
- Grilles : toujours `minmax(0, 1fr)` quand une ligne contient du texte sur une seule ligne (évite le débordement mobile).
