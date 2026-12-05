import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import * as express from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', true); // Host/X-Forwarded-Host derrière Cloudflare

  // CORS ouvert (apps mobiles + fronts web)
  app.enableCors({ origin: true, credentials: true });

  // Fronts statiques servis PAR SOUS-DOMAINE (derrière le tunnel Cloudflare).
  // Chaque sous-domaine pointe vers ce même backend ; on choisit le dossier
  // selon le Host. Ex. : quizmaster-player.geekinfo.org -> public/player
  //   BOARD_HOST / MASTER_HOST / PLAYER_HOST = hostnames publics correspondants.
  const publicDir = join(__dirname, '..', 'public');
  const fronts: Array<{ host?: string; dir: string }> = [
    { host: process.env.BOARD_HOST, dir: 'board' },
    { host: process.env.MASTER_HOST, dir: 'master' },
    { host: process.env.PLAYER_HOST, dir: 'player' },
  ];
  const byHost = new Map<string, express.RequestHandler>();
  for (const f of fronts) {
    if (f.host) {
      byHost.set(f.host.toLowerCase(), express.static(join(publicDir, f.dir)));
    }
  }
  if (byHost.size > 0) {
    app.use((req, res, next) => {
      const handler = byHost.get((req.hostname || '').toLowerCase());
      return handler ? handler(req, res, next) : next();
    });
  }

  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`🎯 QuizMaster backend sur http://localhost:${port}`);
}
bootstrap();
