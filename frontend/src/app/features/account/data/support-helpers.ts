export function safeReturnTo(value: string | null): string {
  return value && /^\/navigation\/[a-zA-Z0-9_-]+$/.test(value) ? value : '/home';
}

export function validCoordinate(point: { lat: number; lng: number }): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
}

export function normalizePhone(value: string): string {
  const phone = value.replace(/[\s().-]/g, '');
  if (!/^\+?[0-9]{7,15}$/.test(phone))
    throw new Error('Saisis un numéro valide, avec son indicatif si nécessaire.');
  return phone;
}

export function smsLink(phones: string[], message: string, ios: boolean): string {
  if (!phones.length) throw new Error('Choisis au moins un contact.');
  return `sms:${phones.map(normalizePhone).join(',')}${ios ? '&' : '?'}body=${encodeURIComponent(message)}`;
}

export const REPORT_CATEGORIES = [
  'Harcèlement',
  'Agression',
  'Comportement inquiétant',
  'Manque d’éclairage',
  'Passage inaccessible',
  'Incident sur la voie publique',
  'Autre situation',
];
export const ARRIVAL_MESSAGES = [
  'Je suis bien arrivé(e) à destination !',
  'Tout va bien, je suis rentré(e).',
  'Mon trajet est terminé, je suis bien arrivé(e).',
];
/** Messages SOS : courts, compréhensibles sans contexte, sans dramatiser. */
export const SOS_MESSAGES = [
  'Je ne me sens pas en sécurité. Peux-tu m’appeler tout de suite ?',
  'J’ai besoin d’aide. Appelle-moi et fais comme si on avait prévu de se voir.',
  'Peux-tu venir me chercher ? Je t’explique plus tard.',
];
export const JOURNEY_LABELS: Record<string, string> = {
  pending: 'En attente',
  accepted: 'Confirmé',
  declined: 'Refusé',
  cancelled: 'Annulé',
  expired: 'Expiré',
  shared: 'Ensemble',
  completed: 'Terminé',
};
