import { Module } from '@nestjs/common';
import { PowersController } from './powers.controller';
import { PowersService } from './powers.service';

@Module({
  controllers: [PowersController],
  providers: [PowersService],
  exports: [PowersService],
})
export class PowersModule {}
