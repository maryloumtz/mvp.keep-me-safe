// Configuration publique incluse dans le bundle : aucun secret.
// Build de démonstration hébergé (Vercel + backend Render) : connexion démo activée,
// temps réel en long-polling car le proxy Vercel ne relaie pas les WebSockets.
export const environment = {
  name: 'demo',
  production: true,
  apiBaseUrl: '/api',
  demoMode: true,
  realtimePollingOnly: true,
  smsSignature: '— Envoyé avec KeepMeSafe',
  publicAppUrl: '',
} as const;
