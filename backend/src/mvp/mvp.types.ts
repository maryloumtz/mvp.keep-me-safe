export interface Coordinate {
  lng: number;
  lat: number;
}
export interface Path {
  coordinates: [number, number][];
  distance: number;
  duration: number;
  destination: Coordinate;
}
export interface Profile {
  id: string;
  name: string;
  age: number;
  avatar: string;
  verified: boolean;
  points: number;
  completed: number;
}
export interface Me extends Profile {
  demo: true;
  blockedIds: string[];
  preferences: Record<string, unknown>;
}
export type Stage =
  'preparing' | 'to_meeting' | 'waiting' | 'shared' | 'separated' | 'solo' | 'arrived' | 'left';
export interface Participant {
  profile: Profile;
  accepted: boolean;
  arrived: boolean;
  confirmed: boolean;
  stage: Stage;
  etaSeconds: number | null;
  updatedAt: string;
}
export interface Journey {
  id: string;
  revision: number;
  ownerId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired' | 'shared' | 'completed';
  participants: Participant[];
  meeting: Coordinate;
  separation: Coordinate;
  shared: Path;
  myBefore: Path | null;
  myAfter: Path | null;
  departureAt: string;
  createdAt: string;
  expiresAt: string;
  startedAt: string | null;
  meetingProposal: { point: Coordinate; approvedIds: string[]; shared: Path } | null;
  demo: boolean;
}
export interface StoredJourney extends Omit<Journey, 'myBefore' | 'myAfter'> {
  privatePaths: Record<string, { before: Path | null; after: Path | null }>;
}
export interface Notice {
  id: string;
  userId: string;
  kind: string;
  title: string;
  body: string;
  journeyId?: string;
  contactRequestId?: string;
  read: boolean;
  createdAt: string;
}
export interface Report {
  id: string;
  userId: string;
  category: string;
  comment: string;
  location: Coordinate;
  createdAt: string;
  status: 'recorded';
}
export interface Review {
  id: string;
  userId: string;
  journeyId: string;
  participantId: string;
  stars: number;
  comment: string;
  createdAt: string;
}
export interface TrustedContact {
  id: string;
  userId: string;
  name: string;
  phone: string;
}
export interface ContactRequest {
  id: string;
  journeyId: string;
  from: Profile;
  to: Profile;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}
export interface State {
  version: 1;
  profiles: Me[];
  journeys: StoredJourney[];
  notices: Notice[];
  reports: Report[];
  reviews: Review[];
  contacts: TrustedContact[];
  requests: ContactRequest[];
  commands: Record<string, { fingerprint: string; resourceId: string }>;
}
export interface Change {
  users: string[];
  resource: 'journeys' | 'notifications' | 'reports' | 'contacts';
  id?: string;
}
