import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  app.useWebSocketAdapter(new IoAdapter(app));

  const swaggerEnabled =
    config.get<string>('SWAGGER_ENABLED') ??
    String(config.get<string>('NODE_ENV', 'development') === 'development');
  if (swaggerEnabled === 'true') {
    const documentConfig = new DocumentBuilder()
      .setTitle('TakeMeSafe API')
      .setDescription(
        'API MVP de démonstration : trajets persistants, notifications et vie du compte.',
      )
      .setVersion('0.0.1')
      .build();
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, documentConfig));
  }

  await app.listen(
    Number(config.get<string>('PORT', '3000')),
    config.get<string>('HOST', '127.0.0.1'),
  );
}
void bootstrap();
