import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GamesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.game.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { players: true } } },
    });
  }

  async findByPin(pin: string) {
    const game = await this.prisma.game.findUnique({
      where: { pin },
      include: {
        players: { orderBy: { score: 'desc' } },
      },
    });
    if (!game) throw new NotFoundException(`Partie ${pin} introuvable`);
    return game;
  }
}
