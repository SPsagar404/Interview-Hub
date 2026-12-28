import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { type Debrief, Prisma, SourceKind, type User } from '@prisma/client';
import { SiteService } from '../common/site.service';
import { findCompany, toSlug } from '../companies/match';
import { fingerprint, normaliseBody } from '../db/fingerprint';
import { PrismaService } from '../prisma/prisma.service';
import { ClassificationService } from '../questions/classification.service';
import { IngestService } from '../questions/ingest.service';
import { toMonth } from '../questions/questions.service';
import type { DecisionDto, DecisionResultDto, ModerationOptionsDto, QueueDto } from './moderation.dto';

/** How long a sender should wait at most. */
export const SLA_MS = 48 * 3_600_000;
const QUEUE_PAGE = 20;

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ingest: IngestService,
    private readonly classification: ClassificationService,
    private readonly site: SiteService,
  ) {}

  async queue(moderator: User): Promise<QueueDto> {
    const where = { state: 'pending' };
    const [total, debriefs, roles] = await Promise.all([
      this.prisma.debrief.count({ where }),
      this.prisma.debrief.findMany({
        where, orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }], take: QUEUE_PAGE,
        include: { user: { select: { contributor: { select: { acceptedCount: true, rejectedCount: true } } } } },
      }),
      this.prisma.role.findMany({ select: { id: true, title: true, titleVariants: true } }),
    ]);
    const roleIds = new Map(roles.flatMap((r) => [r.title, ...r.titleVariants].map((t) => [normaliseBody(t), r.id] as const)));
    const items = await Promise.all(debriefs.map(async (d) => {
      const company = await findCompany(this.prisma, d.companyName);
      const prints = d.questions.map((q) => fingerprint(company?.id ?? null, q));
      const known = company ? await this.prisma.question.findMany({ where: { fingerprint: { in: prints } }, select: { fingerprint: true } }) : [];
      const seen = new Set(known.map((k) => k.fingerprint));
      return {
        id: d.id, companyName: d.companyName, companyMatch: company?.name ?? null, roleTitle: d.roleTitle, roleId: roleIds.get(normaliseBody(d.roleTitle)) ?? null,
        roundType: d.roundType, askedMonth: toMonth(d.askedMonth)!, aiPolicy: d.aiPolicy, durationMin: d.durationMin, notes: d.rawBody,
        questions: d.questions.map((body, index) => ({ index, body, known: seen.has(prints[index]!) })),
        submittedAt: d.submittedAt.toISOString(), dueAt: new Date(d.submittedAt.getTime() + SLA_MS).toISOString(),
        senderAccepted: d.user.contributor?.acceptedCount ?? 0, senderRejected: d.user.contributor?.rejectedCount ?? 0, own: d.userId === moderator.id,
      };
    }));
    return { total, items };
  }

  async options(): Promise<ModerationOptionsDto> {
    const [companies, roles, categories] = await Promise.all([
      this.prisma.company.findMany({ select: { name: true }, orderBy: { name: 'asc' } }),
      this.prisma.role.findMany({ select: { id: true, title: true }, orderBy: { title: 'asc' } }),
      this.prisma.category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    ]);
    return { companies: companies.map((c) => c.name), roles: roles.map((r) => ({ id: r.id, name: r.title })), categories };
  }

  /** All or nothing: the decision, the questions and the credit are one transaction. */
  async decide(id: string, moderator: User, body: DecisionDto): Promise<DecisionResultDto> {
    const debrief = await this.prisma.debrief.findUnique({ where: { id } });
    if (!debrief) throw new NotFoundException('Debrief not found');
    if (body.decision === 'accept') this.check(debrief, body);
    let questionIds: string[];
    try {
      questionIds = await this.prisma.$transaction(async (tx) => {
        const accepted = body.decision === 'accept';
        // Only one decision can win, however many moderators press the button.
        const { count } = await tx.debrief.updateMany({
          where: { id, state: 'pending' },
          data: { state: accepted ? 'accepted' : 'rejected', rejectReason: accepted ? null : body.reason, decidedAt: new Date(), decidedById: moderator.id },
        });
        if (!count) throw new ConflictException('This debrief was already decided.');
        const contributor = await tx.contributor.update({
          where: { userId: debrief.userId }, data: accepted ? { acceptedCount: { increment: 1 } } : { rejectedCount: { increment: 1 } },
        });
        if (accepted) return this.publish(tx, debrief, contributor.id, body);
        // Let them fix it and send it again.
        if (debrief.trackId) await tx.interviewTrack.updateMany({ where: { id: debrief.trackId, userId: debrief.userId }, data: { debriefedAt: null } });
        return [];
      }, { timeout: 20_000 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Someone else just added that company. Try again.');
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') throw new UnprocessableEntityException('That role or topic no longer exists. Reload the page.');
      throw error;
    }
    // After the commit, or the website could cache the old answer again.
    return { questionIds, siteUpdated: questionIds.length === 0 || (await this.site.refresh()) };
  }

  private check(debrief: Debrief, body: DecisionDto) {
    if (body.tier === 'VERIFIED' && !body.proofSeen) throw new UnprocessableEntityException('Verified needs proof of the interview. Confirm that you saw it.');
    if (body.questions!.some((q) => q.index >= debrief.questions.length)) throw new UnprocessableEntityException('That question is not in this debrief.');
  }

  private async publish(tx: Prisma.TransactionClient, debrief: Debrief, contributorId: string, body: DecisionDto): Promise<string[]> {
    const companyId = await this.companyId(tx, body);
    // The day only. An exact time next to a question could help an employer work out who sent it.
    const reportedAt = new Date(debrief.submittedAt.toISOString().slice(0, 10));
    const ids = new Set<string>();
    for (const { index, categoryId } of body.questions!) {
      const text = debrief.questions[index]!;
      // One person repeating a question is still one report.
      const known = await tx.question.findUnique({ where: { fingerprint: fingerprint(companyId, text) }, select: { id: true, mergedIntoId: true } });
      const mine = known && (await tx.contribution.findFirst({ where: { contributorId, questionId: known.mergedIntoId ?? known.id }, select: { questionId: true } }));
      const questionId = mine?.questionId ?? (await this.ingest.ingest({
        body: text, companyId, roleId: body.roleId ?? null, roundType: body.roundType, aiPolicy: debrief.aiPolicy, verificationTier: body.tier,
        askedMonth: debrief.askedMonth, askedMonthPrecision: 'exact', source: { kind: SourceKind.CONTRIBUTED, reportedAt },
      }, new Date(), tx)).questionId;
      if (ids.has(questionId)) continue;
      ids.add(questionId);
      await this.classification.classify(questionId, { categoryId, roundType: body.roundType, aiPolicy: debrief.aiPolicy }, tx);
      await tx.contribution.create({ data: { contributorId, questionId, debriefId: debrief.id, state: 'accepted', submittedAt: debrief.submittedAt } });
    }
    return [...ids];
  }

  private async companyId(tx: Prisma.TransactionClient, body: DecisionDto): Promise<string> {
    const name = body.companyName!;
    const found = await findCompany(tx, name);
    if (found) return found.id;
    if (!body.createCompany) throw new UnprocessableEntityException(`We do not have "${name}" yet. Pick a known company, or confirm that it is new.`);
    const slug = toSlug(name);
    if (!slug) throw new UnprocessableEntityException('Write the company name in Latin letters.');
    const similar = await tx.company.findUnique({ where: { slug } });
    if (similar) throw new ConflictException(`That looks the same as "${similar.name}". Use that name instead.`);
    return (await tx.company.create({ data: { name, slug } })).id;
  }
}
