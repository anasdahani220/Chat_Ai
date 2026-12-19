# Porterly (assistant IA pour boutiques COD)

## What it is
Assistant de service client IA pour une boutique e-commerce marocaine (paiement à la livraison).
Il répond à partir des documents de la boutique (RAG), consulte le catalogue, crée et suit les
commandes, confirme le paiement à la livraison sur WhatsApp et expédie via Ozon Express.

## Who uses it
- **Clients de la boutique** : chat de l'application, widget sur le site, WhatsApp. Souvent sur
  téléphone, en français ou en darija. Ils veulent une réponse sûre et rapide (prix, livraison,
  commande), pas une conversation.
- **Le gérant de la boutique** : panneau d'administration (commandes, catalogue, documents,
  widget, statistiques). Sur ordinateur, plusieurs fois par jour, en tâche.

## Surfaces and modes
| Surface | Route | Mode |
|---|---|---|
| Chat client | `/`, `/chat/[id]` | Operate |
| Connexion, inscription | `/login`, `/register` | Operate |
| Administration | `/admin` | Operate (dense) |
| Widget intégrable | `/widget`, `public/widget.js` | Operate, sur le site d'un tiers |

## Voice
Français clair et poli, vouvoiement, phrases courtes. Les boutons nomment l'action
(« Se connecter », « Expédier (Ozon) »). Les erreurs disent le problème et la solution.
Aucune promesse que les données ne permettent pas.

## Constraints
- Ne jamais afficher une fonction que l'assistant ne sait pas faire.
- Contraste AA minimum ; tout utilisable au clavier et sur téléphone (390 px).
- Identité existante conservée : charbon #1E1E1C + sable #D8CBB3, logo NOVA STORE.
