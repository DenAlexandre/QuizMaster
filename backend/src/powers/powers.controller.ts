import { Controller, Get } from '@nestjs/common';
import { PowersService } from './powers.service';

@Controller('powers')
export class PowersController {
  constructor(private readonly powers: PowersService) {}

  @Get()
  findAll() {
    return this.powers.findAll();
  }
}
