import { Injectable } from '@nestjs/common';
import { Prisma, QuestionStatus, RoundType, SourceKind, VerificationTier } from '@prisma/client';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { fingerprint } from '../db/fingerprint';
import { ARCHIVE_FLOOR, freshnessScore, monthStart } from '../db/freshness';
import { PrismaService } from '../prisma/prisma.service';

export interface Report {
  body: string;
  companyId: string | null;
  roleId?: string | null;
  roundType?: RoundType;
  verificationTier?: VerificationTier;
  askedMonth: Date | null;
  source: { kind: SourceKind; url?: string; authorHandle?: string; reportedAt: Date };
}

/** The only way a report becomes a question. A repeat report adds a source, never a second row. */
@Injectable()
export class IngestService {
  constructor(private readonly prisma: PrismaService) {}

  async ingest(report: Report, now = new Date()): Promise<{ questionId: string; duplicate: boolean }> {
    const print = fingerprint(report.companyId, report.body);
    const askedMonth = report.askedMonth && monthStart(report.askedMonth);
    const roundType = report.roundType ?? RoundType.UNKNOWN;
    const source = {
      sourceKind: report.source.kind,
      sourceUrl: report.source.url ?? null,
      authorHandle: report.source.kind === SourceKind.CONTRIBUTED ? null : (report.source.authorHandle ?? null),
      reportedAt: report.source.reportedAt,
    };

    let result: { questionId: string; duplicate: boolean };
    try {
      const score = askedMonth ? freshnessScore(roundType, askedMonth, now) : 1;
      const created = await this.prisma.question.create({
        data: {
          body: report.body.trim(), fingerprint: print, companyId: report.companyId, roleId: report.roleId ?? null,
          roundType, askedMonth, freshnessScore: score,
          verificationTier: report.verificationTier ?? VerificationTier.REPORTED,
          status: score < ARCHIVE_FLOOR ? QuestionStatus.ARCHIVED : QuestionStatus.LIVE,
          sources: { create: source },
        },
      });
      result = { questionId: created.id, duplicate: false };
    } catch (error) {
      // The unique fingerprint decides, so two reports arriving together still make one row.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      result = { questionId: await this.addReport(print, askedMonth, source, now), duplicate: true };
    }
    if (report.companyId) await this.refreshCompany(report.companyId);
    return result;
  }

  private addReport(print: string, askedMonth: Date | null, source: Omit<Prisma.QuestionSourceUncheckedCreateInput, 'questionId'>, now: Date) {
    return this.prisma.$transaction(async (tx) => {
      const q = await tx.question.update({
        where: { fingerprint: print }, // locks the row until commit
        data: { timesReported: { increment: 1 }, sources: { create: source } },
      });
      if (askedMonth && (!q.askedMonth || askedMonth > q.askedMonth)) {
        const score = freshnessScore(q.roundType, askedMonth, now);
        await tx.question.update({
          where: { id: q.id },
          data: {
            askedMonth,
            freshnessScore: score,
            // A new sighting revives an archived question. Held and removed ones stay as moderators left them.
            ...(q.status === QuestionStatus.ARCHIVED && score >= ARCHIVE_FLOOR && { status: QuestionStatus.LIVE }),
          },
        });
      }
      return q.id;
    });
  }

  async refreshCompany(companyId: string): Promise<void> {
    const where = { companyId, status: { in: PUBLIC_STATUSES } };
    const [coverageScore, latest] = await Promise.all([
      this.prisma.question.count({ where }),
      this.prisma.questionSource.aggregate({ where: { question: where }, _max: { reportedAt: true } }),
    ]);
    await this.prisma.company.update({ where: { id: companyId }, data: { coverageScore, lastReportedAt: latest._max.reportedAt } });
  }
}
