import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { MvpRepository } from './mvp.repository.js';
export interface SessionRequest extends Request {
  mvpUser: string;
}
export function allowedOrigin(
  origin: string | undefined,
  host: string | undefined,
  config: ConfigService,
): boolean {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol)) return false;
    const origins = config
      .get<string>(
        'MVP_ALLOWED_ORIGINS',
        'http://localhost:4200,http://127.0.0.1:4200,http://localhost:8180,http://127.0.0.1:8180,http://localhost:8443,https://localhost:8443',
      )
      .split(',')
      .map((x) => x.trim());
    return origins.includes(url.origin) || url.host === host;
  } catch {
    return false;
  }
}
@Injectable()
export class MvpGuard implements CanActivate {
  private readonly limits = new Map<string, { count: number; until: number }>();
  constructor(
    private readonly repository: MvpRepository,
    private readonly config: ConfigService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.repository.enabled())
      throw new ServiceUnavailableException('Service de trajets partagés désactivé.');
    const req = context.switchToHttp().getRequest<SessionRequest>();
    context
      .switchToHttp()
      .getResponse<{ setHeader: (key: string, value: string) => void }>()
      .setHeader('Cache-Control', 'no-store');
    if (!allowedOrigin(req.headers.origin, req.headers.host, this.config))
      throw new ForbiddenException('Origine non autorisée.');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers['x-requested-with'] !== 'KeepMeSafe'
    )
      throw new ForbiddenException('En-tête de protection requis.');
    const isLogin = ['/auth/demo', '/auth/login', '/auth/register'].some((p) =>
      req.path.endsWith(p),
    );
    const key = `${req.ip}:${isLogin ? 'login' : 'api'}`;
    const current = Date.now();
    for (const [k, v] of this.limits) if (v.until < current) this.limits.delete(k);
    const bucket = this.limits.get(key) ?? { count: 0, until: current + 60000 };
    bucket.count++;
    this.limits.set(key, bucket);
    if (bucket.count > (isLogin ? 20 : 240))
      throw new HttpException('Trop de requêtes. Réessaie dans une minute.', 429);
    if (isLogin) return true;
    const session = await this.repository.session(req.headers.cookie);
    if (!session) throw new UnauthorizedException('Connecte-toi pour continuer.');
    req.mvpUser = session.userId;
    return true;
  }
}
