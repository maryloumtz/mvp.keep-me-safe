// Configuration publique incluse dans le bundle : aucun secret.
export const environment = {
  name: 'development',
  production: false,
  apiBaseUrl: '/api',
  demoMode: true,
  realtimePollingOnly: false,
  smsSignature: '— Envoyé avec KeepMeSafe',
  publicAppUrl: '',
} as const;
