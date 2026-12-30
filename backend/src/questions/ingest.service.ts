import { Injectable } from '@nestjs/common';
import { AiPolicy, Prisma, QuestionStatus, RoundType, SourceKind, VerificationTier } from '@prisma/client';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { fingerprint } from '../db/fingerprint';
import { ARCHIVE_FLOOR, freshnessScore, monthStart } from '../db/freshness';
import { PrismaService } from '../prisma/prisma.service';

export interface Report {
  body: string;
  companyId: string | null;
  roleIds?: string[];
  roundType?: RoundType;
  aiPolicy?: AiPolicy;
  verificationTier?: VerificationTier;
  askedMonth: Date | null;
  askedMonthPrecision?: 'exact' | 'approx';
  source: { kind: SourceKind; url?: string; authorHandle?: string; reportedAt: Date };
}

/** How strong each kind of evidence is. */
export const TRUST: Record<VerificationTier, number> = { UNCONFIRMED: 0, REPORTED: 1, VERIFIED: 2 };

/** The only way a report becomes a question. A repeat report adds a source, never a second row. */
@Injectable()
export class IngestService {
  constructor(private readonly prisma: PrismaService) {}

  /** Pass `db` to make this part of a larger transaction. */
  ingest(report: Report, now = new Date(), db?: Prisma.TransactionClient): Promise<{ questionId: string; duplicate: boolean }> {
    return db ? this.run(db, report, now) : this.prisma.$transaction((tx) => this.run(tx, report, now));
  }

  private async run(db: Prisma.TransactionClient, report: Report, now: Date) {
    if (report.companyId) await this.lockCompany(report.companyId, db);
    const print = fingerprint(report.companyId, report.body);
    const askedMonth = report.askedMonth && monthStart(report.askedMonth);
    const roundType = report.roundType ?? RoundType.UNKNOWN;
    const score = askedMonth ? freshnessScore(roundType, askedMonth, now) : 1;

    // The unique fingerprint decides, so two reports arriving together still make one row.
    const [created] = await db.question.createManyAndReturn({
      data: [{
        body: report.body.trim(), fingerprint: print, companyId: report.companyId,
        roundType, aiPolicy: report.aiPolicy ?? AiPolicy.UNKNOWN, askedMonth, askedMonthPrecision: report.askedMonthPrecision ?? 'approx',
        freshnessScore: score, verificationTier: report.verificationTier ?? VerificationTier.REPORTED,
        status: score < ARCHIVE_FLOOR ? QuestionStatus.ARCHIVED : QuestionStatus.LIVE,
      }],
      skipDuplicates: true,
      select: { id: true },
    });
    const questionId = created?.id ?? (await this.addReport(db, print, askedMonth, report, now));
    // The same question reported for another role is asked for both.
    await db.questionRole.createMany({ data: [...new Set(report.roleIds)].map((roleId) => ({ questionId, roleId })), skipDuplicates: true });
    await db.questionSource.create({
      data: {
        questionId, sourceKind: report.source.kind, sourceUrl: report.source.url ?? null,
        authorHandle: report.source.kind === SourceKind.CONTRIBUTED ? null : (report.source.authorHandle ?? null),
        reportedAt: report.source.reportedAt,
      },
    });
    if (report.companyId) await this.refreshCompany(report.companyId, db);
    return { questionId, duplicate: !created };
  }

  private async addReport(db: Prisma.TransactionClient, print: string, askedMonth: Date | null, report: Report, now: Date) {
    const known = await db.question.findUniqueOrThrow({ where: { fingerprint: print }, select: { id: true, mergedIntoId: true } });
    // A wording that was merged away still counts, for the question that replaced it. The update locks the row until commit.
    const q = await db.question.update({ where: { id: known.mergedIntoId ?? known.id }, data: { timesReported: { increment: 1 } } });
    const data: Prisma.QuestionUncheckedUpdateInput = {};
    if (report.verificationTier && TRUST[report.verificationTier] > TRUST[q.verificationTier]) data.verificationTier = report.verificationTier;
    if (askedMonth && (!q.askedMonth || askedMonth > q.askedMonth)) {
      const score = freshnessScore(q.roundType, askedMonth, now);
      data.askedMonth = askedMonth;
      data.askedMonthPrecision = report.askedMonthPrecision ?? 'approx';
      data.freshnessScore = score;
      // A new sighting revives an archived question. Held and removed ones stay as moderators left them.
      if (q.status === QuestionStatus.ARCHIVED && score >= ARCHIVE_FLOOR) data.status = QuestionStatus.LIVE;
    }
    if (Object.keys(data).length) await db.question.update({ where: { id: q.id }, data });
    return q.id;
  }

  /** One change per company at a time. Otherwise two could count its questions without seeing each other. Take it before any question. */
  async lockCompany(companyId: string, db: Prisma.TransactionClient): Promise<void> {
    await db.$queryRaw`SELECT 1 FROM "Company" WHERE id = ${companyId} FOR NO KEY UPDATE`;
  }

  async refreshCompany(companyId: string, db: Prisma.TransactionClient = this.prisma): Promise<void> {
    const where = { companyId, status: { in: PUBLIC_STATUSES } };
    const coverageScore = await db.question.count({ where });
    const latest = await db.questionSource.aggregate({ where: { question: where }, _max: { reportedAt: true } });
    await db.company.update({ where: { id: companyId }, data: { coverageScore, lastReportedAt: latest._max.reportedAt } });
  }
}
