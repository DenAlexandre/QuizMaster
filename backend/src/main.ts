import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { join } from 'path';
import express from 'express';
import { AppModule } from './app.module';

const publicDir = join(__dirname, '..', 'public');

// Sert un front statique sur son propre port (pas de nginx).
// Inactif si la variable de port n'est pas définie (ex. en dev).
function serveFront(dir: string, portEnv?: string) {
  if (!portEnv) return;
  const port = parseInt(portEnv, 10);
  if (!port) return;
  const server = express();
  server.use(express.static(join(publicDir, dir)));
  server.listen(port, '0.0.0.0', () =>
    console.log(`🖥️  Front "${dir}" servi sur http://localhost:${port}`),
  );
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS ouvert (apps mobiles + fronts web)
  app.enableCors({ origin: true, credentials: true });

  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`🎯 QuizMaster backend sur http://localhost:${port}`);

  // Fronts statiques, chacun sur son port :
  //   PLAYER_PORT (ex. 8090) / MASTER_PORT (8091) / BOARD_PORT (8092)
  serveFront('player', process.env.PLAYER_PORT);
  serveFront('master', process.env.MASTER_PORT);
  serveFront('board', process.env.BOARD_PORT);
}
bootstrap();
