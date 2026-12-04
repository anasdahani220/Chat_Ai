// Statuts des commandes (partagé entre l'agent et l'administration)
export const ORDER_STATUS: Record<string, string> = {
  en_attente: 'En attente de confirmation',
  confirmee: 'Confirmée, en préparation',
  expediee: 'Expédiée, en cours de livraison',
  livree: 'Livrée',
  annulee: 'Annulée',
  retournee: 'Retournée',
}

export type OrderStatus = keyof typeof ORDER_STATUS
