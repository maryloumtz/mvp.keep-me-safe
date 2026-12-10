import { Module } from '@nestjs/common';
import { MvpController } from './mvp.controller.js';
import { MvpService } from './mvp.service.js';
import { MvpRepository } from './mvp.repository.js';
import { MvpGateway } from './mvp.gateway.js';
import { MvpGuard } from './mvp.security.js';
import { MvpRouting } from './mvp.routing.js';
@Module({
  controllers: [MvpController],
  providers: [MvpService, MvpRepository, MvpGateway, MvpGuard, MvpRouting],
})
export class MvpModule {}
