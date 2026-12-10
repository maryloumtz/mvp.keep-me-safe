import { ConflictException, Injectable } from '@nestjs/common';
import { MvpDomain } from './mvp.domain.js';
import { MvpRepository } from './mvp.repository.js';
import { MvpGateway } from './mvp.gateway.js';
import { MvpRouting } from './mvp.routing.js';
import { coordinate, object } from './mvp.validation.js';
@Injectable()
export class MvpService {
  constructor(
    private readonly repository: MvpRepository,
    private readonly gateway: MvpGateway,
    private readonly routing: MvpRouting,
  ) {}
  async action(userId: string, id: string, value: unknown) {
    const body = object(value);
    if (body.action !== 'propose_meeting')
      return this.run(userId, (domain) => domain.action(id, body));
    const context = await this.run(userId, (domain) => ({
      replay: domain.replayAction(id, body),
      journey: domain.getJourney(id),
    }));
    if (context.replay) return context.replay;
    if (context.journey.status !== 'accepted')
      throw new ConflictException(
        'Le rendez-vous peut être modifié uniquement avant le trajet collectif.',
      );
    const start = coordinate(body.point);
    const shared = await this.routing.walking(start, context.journey.separation);
    return this.run(userId, (domain) => domain.action(id, body, shared));
  }
  async run<T>(userId: string, operation: (domain: MvpDomain) => T): Promise<T> {
    const result = await this.repository.transaction((state) => {
      const domain = new MvpDomain(state, userId);
      const value = operation(domain);
      return { value, changes: domain.changes };
    });
    this.gateway.publish(result.changes);
    return result.value;
  }
}
