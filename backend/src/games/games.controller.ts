import { Controller, Get, Param } from '@nestjs/common';
import { GamesService } from './games.service';

@Controller('games')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Get()
  findAll() {
    return this.games.findAll();
  }

  @Get(':pin')
  findByPin(@Param('pin') pin: string) {
    return this.games.findByPin(pin);
  }
}
