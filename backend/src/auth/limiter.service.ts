import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 86_400_000;

/** Per-account limits, stored in the database so a restart or a second server does not reset them. */
@Injectable()
export class LimiterService {
  constructor(private readonly prisma: PrismaService) {}

  /** Records an attempt first and counts second, so parallel attempts cannot slip past. */
  async allow(kind: string, key: string, limit: number, windowMs: number): Promise<boolean> {
    const keyHash = this.hash(key);
    await this.prisma.rateEvent.create({ data: { kind, keyHash } });
    const used = await this.prisma.rateEvent.count({ where: { kind, keyHash, createdAt: { gt: new Date(Date.now() - windowMs) } } });
    if (Math.random() < 0.02) await this.prisma.rateEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - DAY) } } });
    return used <= limit;
  }

  async clear(kind: string, key: string): Promise<void> {
    await this.prisma.rateEvent.deleteMany({ where: { kind, keyHash: this.hash(key) } });
  }

  private hash(key: string) {
    return createHash('sha256').update(key).digest('hex');
  }
}
