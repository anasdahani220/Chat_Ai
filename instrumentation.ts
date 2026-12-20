/**
 * Appels serveur → Supabase : on force HTTP/1.1.
 * Sur certains réseaux (VPN, antivirus, box), la connexion HTTP/2 de Node est coupée
 * (« bad record mac », « The session has been destroyed ») et tous les appels suivants échouent
 * jusqu'au redémarrage : connexion impossible, « fetch failed ».
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { Agent, setGlobalDispatcher } = await import('undici')
  setGlobalDispatcher(new Agent({ allowH2: false }))
}
