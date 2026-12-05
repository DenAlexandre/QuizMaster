import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class QuestionsService {
  constructor(private prisma: PrismaService) {}

  findAll(categoryKey?: string) {
    return this.prisma.question.findMany({
      where: categoryKey ? { category: { key: categoryKey } } : undefined,
      include: { answers: { orderBy: { position: 'asc' } }, category: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  findOne(id: string) {
    return this.prisma.question.findUnique({
      where: { id },
      include: { answers: { orderBy: { position: 'asc' } }, category: true },
    });
  }

  count() {
    return this.prisma.question.count();
  }
}
