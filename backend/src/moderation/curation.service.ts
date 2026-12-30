import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { AiPolicy, Prisma, QuestionStatus, RoundType, SourceKind, type User } from '@prisma/client';
import { SiteService } from '../common/site.service';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { normaliseBody } from '../db/fingerprint';
import { findCompany } from '../companies/match';
import { ARCHIVE_FLOOR, freshnessScore } from '../db/freshness';
import { PrismaService } from '../prisma/prisma.service';
import { AnswersService } from '../questions/answers.service';
import { ClassificationService } from '../questions/classification.service';
import { IngestService, TRUST } from '../questions/ingest.service';
import { QuestionsService } from '../questions/questions.service';
import type { AddedDto, AddQuestionDto, AdminQuestionDto, EditQuestionDto, ManagedPageDto, ManagedQuestionDto, ManageQuery, VisibilityDto } from './moderation.dto';

const LABELS = ['roundType', 'aiPolicy', 'categoryId', 'verificationTier'] as const;
const PAGE = 25;
const NOTE_WORDS = { min: 80, max: 150 };

/** Corrects labels and joins duplicates. Like everything else here, it has no way to change a question's text. */
@Injectable()
export class CurationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ingest: IngestService,
    private readonly classification: ClassificationService,
    private readonly questions: QuestionsService,
    private readonly site: SiteService,
    private readonly answers: AnswersService,
  ) {}

  /** Every question in any state, newest first. */
  async list({ q, status, page }: ManageQuery): Promise<ManagedPageDto> {
    const text = (word: string) => ({ contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const });
    const where: Prisma.QuestionWhereInput = {
      ...(status && { status }),
      ...(q && { AND: q.split(/\s+/).slice(0, 8).map((w) => ({ OR: [{ body: text(w) }, { company: { name: text(w) } }, { roles: { some: { role: { title: text(w) } } } }] })) }),
    };
    const [total, items] = await Promise.all([this.prisma.question.count({ where }), this.managed(where, PAGE, (page - 1) * PAGE)]);
    return { total, pageSize: PAGE, items };
  }

  private async managed(where: Prisma.QuestionWhereInput, take: number, skip = 0): Promise<ManagedQuestionDto[]> {
    const items = await this.questions.list(where, take, skip, [{ createdAt: 'desc' }, { id: 'asc' }]);
    const rows = await this.prisma.question.findMany({ where: { id: { in: items.map((i) => i.id) } }, select: { id: true, status: true } });
    const status = new Map(rows.map((r) => [r.id, r.status]));
    return items.map((i) => ({ ...i, status: status.get(i.id)! }));
  }

  /** Adds a question somebody posted in public, with the link as its evidence. */
  async add(moderator: User, body: AddQuestionDto): Promise<AddedDto> {
    const { companyName, askedMonth, sourceUrl, categoryId, tier, ...rest } = body;
    if (askedMonth > new Date(Date.now() + 43_200_000).toISOString().slice(0, 7)) throw new UnprocessableEntityException('That month has not happened yet.');
    const company = await findCompany(this.prisma, companyName);
    if (!company) throw new UnprocessableEntityException(`We do not have "${companyName}" yet. Add the company first.`);
    const added = await this.known(() => this.prisma.$transaction(async (tx) => {
      await this.ingest.lockCompany(company.id, tx);
      if (await tx.questionSource.count({ where: { sourceUrl, question: { companyId: company.id, body: rest.body } } })) throw new ConflictException('This question was already added from that link.');
      const result = await this.ingest.ingest({
        ...rest, companyId: company.id, verificationTier: tier, askedMonth: new Date(`${askedMonth}-01T00:00:00Z`),
        source: { kind: SourceKind.SCRAPED, url: sourceUrl, reportedAt: new Date() },
      }, new Date(), tx);
      await this.classification.classify(result.questionId, { categoryId }, tx);
      await tx.questionAction.create({ data: { questionId: result.questionId, moderatorId: moderator.id, action: 'add', reason: sourceUrl } });
      return result;
    }));
    return { id: added.questionId, duplicate: added.duplicate, siteUpdated: await this.site.refresh() };
  }

  /** Approach notes are ours, not the candidate's, so they can be rewritten. */
  async note(id: string, moderator: User, body: string | null): Promise<VisibilityDto> {
    const words = body?.split(/\s+/).filter(Boolean).length ?? 0;
    if (body !== null && (words < NOTE_WORDS.min || words > NOTE_WORDS.max))
      throw new UnprocessableEntityException(`A note is ${NOTE_WORDS.min} to ${NOTE_WORDS.max} words. This one is ${words}.`);
    const q = await this.prisma.question.findUnique({ where: { id }, select: { status: true } });
    if (!q || q.status === QuestionStatus.REMOVED) throw new NotFoundException('Question not found');
    const reviewed = { reviewedBy: moderator.id, reviewedAt: new Date() };
    await this.prisma.$transaction([
      body === null ? this.prisma.approachNote.deleteMany({ where: { questionId: id } })
        : this.prisma.approachNote.upsert({ where: { questionId: id }, create: { questionId: id, body, ...reviewed }, update: { body, ...reviewed } }),
      this.prisma.questionAction.create({ data: { questionId: id, moderatorId: moderator.id, action: 'note', reason: body === null ? 'taken away' : 'written' } }),
    ]);
    return { siteUpdated: await this.site.refresh() };
  }

  /** Saving an answer also says that a person checked it. */
  async answer(id: string, moderator: User, body: string | null): Promise<VisibilityDto> {
    await this.prisma.$transaction(async (tx) => {
      const q = await tx.question.findUnique({ where: { id }, select: { status: true, body: true } });
      if (!q || q.status === QuestionStatus.REMOVED) throw new NotFoundException('Question not found');
      await this.answers.save(q.body, body, moderator.id, tx);
      await tx.questionAction.create({ data: { questionId: id, moderatorId: moderator.id, action: 'answer', reason: body === null ? 'taken away' : 'written' } });
    });
    return { siteUpdated: await this.site.refresh() };
  }

  private async known<R>(work: () => Promise<R>): Promise<R> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') throw new UnprocessableEntityException('That role or topic no longer exists. Reload the page.');
      throw error;
    }
  }

  /** The labels to edit, and the questions most likely to be the same one. */
  async describe(id: string): Promise<AdminQuestionDto> {
    const q = await this.prisma.question.findUnique({
      where: { id }, select: { id: true, body: true, companyId: true, status: true, roundType: true, aiPolicy: true, categoryId: true, roles: { select: { roleId: true } }, approachNote: { select: { body: true } }, actions: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });
    if (!q || q.status === QuestionStatus.REMOVED) throw new NotFoundException('Question not found');
    const words = (text: string) => new Set(normaliseBody(text).split(' '));
    const own = words(q.body);
    const others = await this.prisma.question.findMany({
      where: { companyId: q.companyId, id: { not: id }, status: { in: PUBLIC_STATUSES } }, select: { id: true, body: true }, take: 2000,
    });
    const ranked = others
      .map((o) => { const w = words(o.body); const shared = [...w].filter((x) => own.has(x)).length; return { id: o.id, score: shared / (own.size + w.size - shared) }; })
      .sort((a, b) => b.score - a.score).slice(0, 8);
    const order = new Map(ranked.map((r, i) => [r.id, i]));
    const similar = (await this.questions.list({ id: { in: [...order.keys()] } }, 8)).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    const [question] = await this.managed({ id }, 1);
    const [answer] = (await this.answers.find([q.body])).values();
    const history = q.actions.map((a) => ({ action: a.action, reason: a.reason, at: a.createdAt.toISOString() }));
    return { question: question!, note: q.approachNote?.body ?? null, answer: answer?.body ?? null, answerReviewed: answer?.reviewed ?? false, history, id: q.id, roundType: q.roundType, aiPolicy: q.aiPolicy, categoryId: q.categoryId, roleIds: q.roles.map((r) => r.roleId), similar };
  }

  async edit(id: string, moderator: User, wanted: EditQuestionDto): Promise<VisibilityDto> {
    if (wanted.verificationTier === 'VERIFIED' && !wanted.proofSeen) throw new UnprocessableEntityException('Verified needs proof of the interview. Confirm that you saw it.');
    const changed = await this.known(() => this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "Question" WHERE id = ${id} FOR UPDATE`;
        const q = await tx.question.findUnique({ where: { id }, include: { roles: { select: { role: { select: { id: true, title: true } } } } } });
        if (!q || q.status === QuestionStatus.REMOVED) throw new NotFoundException('Question not found');
        const changes = LABELS.filter((k) => wanted[k] !== undefined && wanted[k] !== q[k]);
        const had = q.roles.map((r) => r.role.id);
        const roleIds = wanted.roleIds && (wanted.roleIds.length !== had.length || wanted.roleIds.some((r) => !had.includes(r))) ? wanted.roleIds : null;
        if (!changes.length && !roleIds) return false;
        const reasons = changes.map((k) => `${k}: ${q[k]} to ${wanted[k]}`);
        if (roleIds) {
          await tx.questionRole.deleteMany({ where: { questionId: id } });
          await tx.questionRole.createMany({ data: roleIds.map((roleId) => ({ questionId: id, roleId })) });
          const now = await tx.role.findMany({ where: { id: { in: roleIds } }, select: { title: true } });
          const list = (titles: string[]) => titles.sort().join(', ') || 'none';
          reasons.push(`roles: ${list(q.roles.map((r) => r.role.title))} to ${list(now.map((r) => r.title))}`);
        }
        const data: Prisma.QuestionUncheckedUpdateInput = Object.fromEntries(changes.map((k) => [k, wanted[k]]));
        if (changes.includes('roundType') && q.askedMonth) Object.assign(data, this.age(wanted.roundType!, q.askedMonth, q.status));
        await tx.question.update({ where: { id }, data });
        await tx.questionAction.create({ data: { questionId: id, moderatorId: moderator.id, action: 'edit', reason: reasons.join('; ') } });
        return true;
    }));
    return { siteUpdated: !changed || (await this.site.refresh()) };
  }

  /** Moves everything from one question to another and leaves the first as a signpost. */
  async merge(id: string, intoId: string, moderator: User): Promise<VisibilityDto> {
    if (id === intoId) throw new UnprocessableEntityException('Choose a different question to merge into.');
    await this.prisma.$transaction(async (tx) => {
      const company = (await tx.question.findUnique({ where: { id }, select: { companyId: true } }))?.companyId;
      if (company) await this.ingest.lockCompany(company, tx);
      // Always in the same order, so two merges in opposite directions wait and do not deadlock.
      await tx.$queryRaw`SELECT 1 FROM "Question" WHERE id IN (${id}, ${intoId}) ORDER BY id FOR UPDATE`;
      const include = { approachNote: { select: { id: true } }, contributions: { select: { contributorId: true } }, roles: { select: { roleId: true } } } as const;
      const [from, into] = [await tx.question.findUnique({ where: { id }, include }), await tx.question.findUnique({ where: { id: intoId }, include })];
      if (!from || !into) throw new NotFoundException('Question not found');
      if (from.status === QuestionStatus.REMOVED || !PUBLIC_STATUSES.includes(into.status)) throw new ConflictException('One of these questions was already merged, hidden or removed.');
      if (from.companyId !== into.companyId) throw new UnprocessableEntityException('Only questions from the same company can be merged.');

      const already = new Set(into.contributions.map((c) => c.contributorId));
      const twice = new Set(from.contributions.map((c) => c.contributorId).filter((c) => already.has(c))).size;
      const newer = from.askedMonth && (!into.askedMonth || from.askedMonth > into.askedMonth) ? from : into;
      const roundType = into.roundType === RoundType.UNKNOWN ? from.roundType : into.roundType;

      await tx.questionSource.updateMany({ where: { questionId: id }, data: { questionId: intoId } });
      await tx.contribution.updateMany({ where: { questionId: id }, data: { questionId: intoId } });
      await tx.questionRole.createMany({ data: from.roles.map(({ roleId }) => ({ questionId: intoId, roleId })), skipDuplicates: true });
      await this.answers.carryOver(from.body, into.body, tx);
      const saves = await tx.savedQuestion.findMany({ where: { questionId: id }, select: { userId: true, createdAt: true } });
      await tx.savedQuestion.createMany({ data: saves.map((s) => ({ ...s, questionId: intoId })), skipDuplicates: true });
      await tx.savedQuestion.deleteMany({ where: { questionId: id } });
      if (from.approachNote && !into.approachNote) await tx.approachNote.update({ where: { id: from.approachNote.id }, data: { questionId: intoId } });
      await tx.question.updateMany({ where: { mergedIntoId: id }, data: { mergedIntoId: intoId } });
      await tx.question.update({ where: { id }, data: { status: QuestionStatus.REMOVED, mergedIntoId: intoId } });
      await tx.question.update({
        where: { id: intoId },
        data: {
          // One person who reported both wordings is one report.
          timesReported: into.timesReported + from.timesReported - twice,
          verificationTier: TRUST[from.verificationTier] > TRUST[into.verificationTier] ? from.verificationTier : into.verificationTier,
          askedMonth: newer.askedMonth, askedMonthPrecision: newer.askedMonthPrecision, roundType,
          ...(newer.askedMonth && this.age(roundType, newer.askedMonth, into.status)),
          // Only fills blanks: the question being kept wins.
          categoryId: into.categoryId ?? from.categoryId,
          aiPolicy: into.aiPolicy === AiPolicy.UNKNOWN ? from.aiPolicy : into.aiPolicy,
          tags: into.tags.length ? into.tags : from.tags,
        },
      });
      await tx.questionAction.create({ data: { questionId: id, moderatorId: moderator.id, action: 'merge', reason: `into ${intoId}` } });
      if (into.companyId) await this.ingest.refreshCompany(into.companyId, tx);
    }, { timeout: 20_000 });
    return { siteUpdated: await this.site.refresh() };
  }

  private age(roundType: RoundType, askedMonth: Date, status: QuestionStatus) {
    const score = freshnessScore(roundType, askedMonth, new Date());
    // A hidden question stays hidden.
    return { freshnessScore: score, ...(PUBLIC_STATUSES.includes(status) && { status: score < ARCHIVE_FLOOR ? QuestionStatus.ARCHIVED : QuestionStatus.LIVE }) };
  }
}
