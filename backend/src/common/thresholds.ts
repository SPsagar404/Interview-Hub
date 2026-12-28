import { QuestionStatus } from '@prisma/client';

/** Hard limits, rule 5. A page below its limit is a 404, everywhere. */
export const THRESHOLDS = { company: 5, companyRole: 5, role: 20, topic: 15 } as const;

/** Statuses the public may see. Both count towards thresholds, so ageing never removes a ranked page. */
export const PUBLIC_STATUSES: QuestionStatus[] = [QuestionStatus.LIVE, QuestionStatus.ARCHIVED];
