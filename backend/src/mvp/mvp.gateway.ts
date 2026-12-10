import { WebSocketGateway, WebSocketServer, OnGatewayConnection } from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import type { Server, Socket } from 'socket.io';
import { MvpRepository } from './mvp.repository.js';
import { allowedOrigin } from './mvp.security.js';
import type { Change } from './mvp.types.js';
@WebSocketGateway({ path: '/socket.io', transports: ['websocket', 'polling'] })
export class MvpGateway implements OnGatewayConnection {
  @WebSocketServer() server?: Server;
  constructor(
    private readonly repository: MvpRepository,
    private readonly config: ConfigService,
  ) {}
  async handleConnection(socket: Socket) {
    try {
      if (
        !this.repository.enabled() ||
        !allowedOrigin(socket.handshake.headers.origin, socket.handshake.headers.host, this.config)
      ) {
        socket.disconnect(true);
        return;
      }
      const session = await this.repository.session(socket.handshake.headers.cookie);
      if (!session) {
        socket.disconnect(true);
        return;
      }
      await socket.join(`user:${session.userId}`);
      await socket.join(`session:${session.hash}`);
      const timer = setTimeout(
        () => socket.disconnect(true),
        Math.max(0, session.expiresAt.getTime() - Date.now()),
      );
      timer.unref();
      socket.once('disconnect', () => clearTimeout(timer));
      socket.emit('mvp:changed', { resource: 'journeys' });
    } catch {
      socket.disconnect(true);
    }
  }
  publish(changes: Change[]) {
    for (const change of changes)
      for (const id of new Set(change.users))
        this.server?.to(`user:${id}`).emit('mvp:changed', {
          resource: change.resource,
          ...(change.id ? { id: change.id } : {}),
        });
  }
  revoke(hash: string) {
    this.server?.in(`session:${hash}`).disconnectSockets(true);
  }
}
