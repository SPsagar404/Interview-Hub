import { Injectable, Logger } from '@nestjs/common';
import { Prisma, QuestionStatus } from '@prisma/client';
import { SiteService } from '../common/site.service';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { ARCHIVE_FLOOR, freshnessScore } from '../db/freshness';
import { PrismaService } from '../prisma/prisma.service';

const HOUR = 3_600_000;
const JOB = 'freshness';

/** The working day in India, starting at 02:00. IST is UTC+5:30 all year. */
export const jobDay = (now: Date) => new Date(now.getTime() + 3.5 * HOUR).toISOString().slice(0, 10);

/**
 * Lets questions age. It checks every hour whether today's run has happened, so a server that slept
 * through the night catches up when it wakes, and several servers still run it once.
 */
@Injectable()
export class NightlyService {
  private readonly log = new Logger(NightlyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly site: SiteService,
  ) {}

  /** Called by the server only, so tests and scripts never start a timer. */
  start(): void {
    const tick = () => this.runIfDue().catch((error: Error) => this.log.error(`Nightly update failed, trying again in an hour: ${error.message}`));
    void tick();
    setInterval(tick, HOUR).unref();
  }

  async runIfDue(now = new Date()): Promise<{ updated: number; archived: number } | null> {
    const day = jobDay(now);
    const result = await this.prisma.$transaction(async (tx) => {
      // Claiming the day and doing the work commit together, so a failed run is not marked as done.
      const claimed = await tx.$queryRaw<unknown[]>`
        INSERT INTO "JobRun" ("name", "day", "ranAt") VALUES (${JOB}, ${day}, ${now})
        ON CONFLICT ("name") DO UPDATE SET "day" = EXCLUDED."day", "ranAt" = EXCLUDED."ranAt" WHERE "JobRun"."day" < EXCLUDED."day"
        RETURNING "name"`;
      return claimed.length ? this.recompute(tx, now) : null;
    }, { timeout: 5 * 60_000 });
    if (result) {
      this.log.log(`Freshness updated for ${result.updated} questions, ${result.archived} newly archived.`);
      await this.site.refresh();
    }
    return result;
  }

  /** Held and removed questions are left alone. Coverage counts both live and archived, so it does not change. */
  private async recompute(tx: Prisma.TransactionClient, now: Date) {
    const groups = await tx.question.groupBy({
      by: ['roundType', 'askedMonth'], where: { status: { in: PUBLIC_STATUSES }, askedMonth: { not: null } },
    });
    let updated = 0;
    let archived = 0;
    for (const { roundType, askedMonth } of groups) {
      const score = freshnessScore(roundType, askedMonth!, now);
      const next = score < ARCHIVE_FLOOR ? QuestionStatus.ARCHIVED : QuestionStatus.LIVE;
      if (next === QuestionStatus.ARCHIVED) archived += await tx.question.count({ where: { roundType, askedMonth, status: QuestionStatus.LIVE } });
      updated += (await tx.question.updateMany({ where: { roundType, askedMonth, status: { in: PUBLIC_STATUSES } }, data: { freshnessScore: score, status: next } })).count;
    }
    return { updated, archived };
  }
}
