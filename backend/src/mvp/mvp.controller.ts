import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { PERSONAS, hashPassword, loginBody, registerBody, verifyPassword } from './mvp.auth.js';
import { MvpService } from './mvp.service.js';
import { MvpRepository } from './mvp.repository.js';
import { MvpGuard } from './mvp.security.js';
import type { SessionRequest } from './mvp.security.js';
import { MvpGateway } from './mvp.gateway.js';
import { object, text } from './mvp.validation.js';
@Controller('mvp')
@UseGuards(MvpGuard)
export class MvpController {
  constructor(
    private readonly service: MvpService,
    private readonly repository: MvpRepository,
    private readonly gateway: MvpGateway,
  ) {}
  @Post('auth/demo') async login(
    @Body() body: unknown,
    @Req() req: SessionRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const persona = text(object(body).persona, 'Profil', 30);
    // Seuls les profils fictifs sont accessibles sans mot de passe.
    if (!(PERSONAS as readonly string[]).includes(persona))
      throw new BadRequestException('Profil invalide.');
    const me = await this.service.run(persona, (d) => d.me());
    await this.openSession(persona, req, res);
    return me;
  }
  @Post('auth/login') async loginWithPassword(
    @Body() body: unknown,
    @Req() req: SessionRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { email, password } = loginBody(body);
    const account = await this.repository.findAccount(email);
    if (!(await verifyPassword(password, account?.passwordHash ?? null)) || !account)
      throw new UnauthorizedException('Adresse e-mail ou mot de passe incorrect.');
    const me = await this.service.run(account.userId, (d) => d.me());
    await this.openSession(account.userId, req, res);
    return me;
  }
  @Post('auth/register') async register(
    @Body() body: unknown,
    @Req() req: SessionRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { name, age, email, password } = registerBody(body);
    const userId = `u_${randomUUID()}`;
    if (!(await this.repository.createAccount(email, userId, await hashPassword(password))))
      throw new ConflictException('Un compte existe déjà avec cette adresse e-mail.');
    let me;
    try {
      me = await this.service.run(userId, (d) => d.register(name, age));
    } catch (error) {
      await this.repository.deleteAccount(userId).catch(() => undefined);
      throw error;
    }
    await this.openSession(userId, req, res);
    return me;
  }
  private async openSession(userId: string, req: SessionRequest, res: Response) {
    const previous = await this.repository.revokeSession(req.headers.cookie);
    if (previous) this.gateway.revoke(previous);
    const { token } = await this.repository.createSession(userId);
    res.cookie('kms_demo', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
      path: '/',
      maxAge: 12 * 3600000,
    });
  }
  @Post('auth/logout') async logout(
    @Req() req: SessionRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const hash = await this.repository.revokeSession(req.headers.cookie);
    if (hash) this.gateway.revoke(hash);
    res.clearCookie('kms_demo', { path: '/', httpOnly: true, sameSite: 'strict' });
    return { loggedOut: true };
  }
  @Get('me') me(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.me());
  }
  @Patch('me') updateMe(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.service.run(req.mvpUser, (d) => d.updateMe(body));
  }
  @Get('profiles') profiles(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.profiles());
  }
  @Get('journeys') journeys(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.listJourneys());
  }
  @Get('journeys/:id') journey(@Req() req: SessionRequest, @Param('id') id: string) {
    return this.service.run(req.mvpUser, (d) => d.getJourney(id));
  }
  @Post('journeys') createJourney(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.service.run(req.mvpUser, (d) => d.createJourney(body));
  }
  @Post('journeys/:id/actions') action(
    @Req() req: SessionRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.action(req.mvpUser, id, body);
  }
  @Post('journeys/:id/demo') demo(
    @Req() req: SessionRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.run(req.mvpUser, (d) => d.demo(id, body));
  }
  @Get('notifications') notifications(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.listNotices());
  }
  @Post('notifications/:id/read') readNotice(@Req() req: SessionRequest, @Param('id') id: string) {
    return this.service.run(req.mvpUser, (d) => d.readNotice(id));
  }
  @Get('reports/map') mapReports(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.mapReports());
  }
  @Get('reports') reports(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.listReports());
  }
  @Post('reports') createReport(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.service.run(req.mvpUser, (d) => d.createReport(body));
  }
  @Get('reviews') reviews(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.listReviews());
  }
  @Post('reviews') createReview(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.service.run(req.mvpUser, (d) => d.createReview(body));
  }
  @Get('contact-requests') requests(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.listContactRequests());
  }
  @Post('contact-requests') createRequest(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.service.run(req.mvpUser, (d) => d.createContactRequest(body));
  }
  @Post('contact-requests/:id/respond') respond(
    @Req() req: SessionRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.run(req.mvpUser, (d) => d.respondContact(id, body));
  }
  @Get('trusted-contacts') contacts(@Req() req: SessionRequest) {
    return this.service.run(req.mvpUser, (d) => d.listTrustedContacts());
  }
  @Post('trusted-contacts') createContact(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.service.run(req.mvpUser, (d) => d.createTrustedContact(body));
  }
  @Patch('trusted-contacts/:id') updateContact(
    @Req() req: SessionRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.run(req.mvpUser, (d) => d.updateTrustedContact(id, body));
  }
  @Delete('trusted-contacts/:id') deleteContact(
    @Req() req: SessionRequest,
    @Param('id') id: string,
  ) {
    return this.service.run(req.mvpUser, (d) => d.deleteTrustedContact(id));
  }
  @Post('blocks') block(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.service.run(req.mvpUser, (d) =>
      d.block(text(object(body).participantId, 'Participant', 50)),
    );
  }
  @Delete('blocks/:id') unblock(@Req() req: SessionRequest, @Param('id') id: string) {
    return this.service.run(req.mvpUser, (d) => d.unblock(id));
  }
}
