import type { components } from './api-types';

type S = components['schemas'];
export type Question = S['QuestionDto'];
export type QuestionDetail = S['QuestionDetailDto'];
export type QuestionPage = S['QuestionPageDto'];
export type Company = S['CompanyDto'];
export type CompanySummary = S['CompanySummaryDto'];
export type CompanyRole = S['CompanyRoleDto'];
export type Role = S['RoleDto'];
export type RoleSummary = S['RoleSummaryDto'];
export type Topic = S['CategoryDto'];
export type StudyItem = S['StudyItemDto'];
export type TopicSummary = S['CategorySummaryDto'];
export type Stats = S['StatsDto'];
export type Trending = S['TrendingDto'];
export type SitemapEntry = S['SitemapEntryDto'];
export type SlugCount = S['SlugCount'];
export type MonthCount = S['MonthCount'];
export type RoundType = S['RoundType'];
export type Coverage = Pick<
  Company,
  'liveCount' | 'archivedCount' | 'reportCount' | 'lastAskedMonth' | 'rounds' | 'topics' | 'roles' | 'companies' | 'months' | 'questions' | 'archived'
>;
export type Me = S['MeDto'];
export type Session = S['SessionDto'];
export type Track = S['TrackDto'];
export type MyDebrief = S['MyDebriefDto'];
export type Queue = S['QueueDto'];
export type QueuedDebrief = S['QueuedDebriefDto'];
export type ModerationOptions = S['ModerationOptionsDto'];
export type HiddenQuestion = S['HiddenQuestionDto'];
export type AdminQuestion = S['AdminQuestionDto'];
export type ManagedPage = S['ManagedPageDto'];
export type QuestionStatus = S['QuestionStatus'];
export type Entry = S['EntryDto'];
export type PeoplePage = S['PeoplePageDto'];
export type Analytics = S['AnalyticsDto'];
