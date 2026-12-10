// Configuration publique incluse dans le bundle : aucun secret.
export const environment = {
  name: 'production',
  production: true,
  apiBaseUrl: '/api',
  demoMode: false,
  realtimePollingOnly: false,
  smsSignature: '— Envoyé avec KeepMeSafe',
  publicAppUrl: '',
} as const;
