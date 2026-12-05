import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PowersService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.power.findMany();
  }
}
