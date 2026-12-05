import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { CategoriesModule } from './categories/categories.module';
import { QuestionsModule } from './questions/questions.module';
import { PowersModule } from './powers/powers.module';
import { GamesModule } from './games/games.module';
import { GameModule } from './game/game.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    PrismaModule,
    CategoriesModule,
    QuestionsModule,
    PowersModule,
    GamesModule,
    GameModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
