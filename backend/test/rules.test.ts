import { Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fingerprint } from '../src/db/fingerprint';
import { testDatabase } from './database';

let db: Awaited<ReturnType<typeof testDatabase>>;
beforeAll(async () => { db = await testDatabase('rules'); });
afterAll(() => db?.close());

const add = (body: string, data: Partial<Prisma.QuestionUncheckedCreateInput> = {}) =>
  db.prisma.question.create({ data: { body, fingerprint: fingerprint(null, body), ...data } });

describe('rule 3: contributor identity', () => {
  it('Contributor and Question have no relation except through Contribution', () => {
    const models = Prisma.dmmf.datamodel.models;
    const related = (name: string) =>
      models.find((m) => m.name === name)!.fields.filter((f) => f.kind === 'object').map((f) => f.type).sort();
    expect(related('Contributor')).toEqual(['Contribution', 'User']);
    expect(related('Question')).not.toContain('Contributor');
    expect(related('Question')).not.toContain('User');
    expect(related('Question')).toContain('Contribution');
  });

  it('a contributed source cannot carry an author handle', async () => {
    const { id: questionId } = await add('Who wrote this?');
    const source = { questionId, reportedAt: new Date(), authorHandle: 'someone' };
    await expect(db.prisma.questionSource.create({ data: { ...source, sourceKind: 'CONTRIBUTED' } })).rejects.toThrow(/no_contributor_handle/);
    await expect(db.prisma.questionSource.create({ data: { ...source, sourceKind: 'SCRAPED' } })).resolves.toBeTruthy();
  });
});

describe('rule 7: questions with sources are never hard-deleted', () => {
  it('the database refuses the delete', async () => {
    const { id } = await add('Can this be deleted?', { sources: { create: { sourceKind: 'SCRAPED', reportedAt: new Date() } } });
    await expect(db.prisma.question.delete({ where: { id } })).rejects.toMatchObject({ code: 'P2003' });
    await expect(db.prisma.question.update({ where: { id }, data: { status: 'REMOVED' } })).resolves.toMatchObject({ status: 'REMOVED' });
  });
});

describe('data integrity', () => {
  it('askedMonth must be the first of a month', async () => {
    await expect(add('Mid month', { askedMonth: new Date('2026-05-14') })).rejects.toThrow(/asked_month_first_day/);
    await expect(add('First of month', { askedMonth: new Date('2026-05-01') })).resolves.toBeTruthy();
  });

  it('the same fingerprint cannot be stored twice', async () => {
    await add('Reverse a list.');
    await expect(add('reverse a LIST')).rejects.toMatchObject({ code: 'P2002' });
  });
});

// Last, because it changes the enum in this file's own throwaway database.
describe('rule 1: origin is REPORTED, once', () => {
  it('is set on creation and rejects any other value', async () => {
    const { id, origin } = await add('Origin test');
    expect(origin).toBe('REPORTED');
    await expect(add('Generated', { origin: 'GENERATED' as never })).rejects.toThrow();
    await expect(db.prisma.$executeRaw`UPDATE "Question" SET origin = 'GENERATED' WHERE id = ${id}`).rejects.toThrow(/enum/);
    await expect(db.prisma.$executeRaw`UPDATE "Question" SET origin = NULL WHERE id = ${id}`).rejects.toThrow();
  });

  it('still holds if someone later adds a value to the enum', async () => {
    const { id } = await add('Enum widened');
    await db.prisma.$executeRawUnsafe(`ALTER TYPE "Origin" ADD VALUE 'GENERATED'`);
    await expect(
      db.prisma.$executeRaw`INSERT INTO "Question" (id, body, fingerprint, origin) VALUES ('x', 'x', 'x', 'GENERATED')`,
    ).rejects.toThrow(/origin_reported_only/);
    await db.prisma.$executeRawUnsafe(`ALTER TABLE "Question" DROP CONSTRAINT "origin_reported_only"`);
    await expect(db.prisma.$executeRaw`UPDATE "Question" SET origin = 'GENERATED' WHERE id = ${id}`).rejects.toThrow(/write-once/);
  });
});
