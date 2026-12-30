import type { RoundType } from '@prisma/client';

// Invented sample data. Never load this into a public database.

export const CATEGORIES = {
  'data-structures': 'Data structures',
  algorithms: 'Algorithms',
  'distributed-systems': 'Distributed systems',
  databases: 'Databases',
  concurrency: 'Concurrency',
  'api-design': 'API design',
  'ui-engineering': 'UI engineering',
  'web-performance': 'Web performance',
  mobile: 'Mobile',
  testing: 'Testing',
  infrastructure: 'Infrastructure',
  security: 'Security',
  'machine-learning': 'Machine learning',
  'data-pipelines': 'Data pipelines',
  debugging: 'Debugging',
  leadership: 'Leadership and ownership',
} as const;
export type CategorySlug = keyof typeof CATEGORIES;

const ALG = 'ALGORITHM_SCREEN';
const SYS = 'SYSTEM_DESIGN';
const TAKE = 'TAKE_HOME';
const PAIR = 'PAIR_PROGRAMMING';
const AI = 'AI_AUGMENTED';
const BEH = 'BEHAVIOURAL';
const DOM = 'DOMAIN';

export type BankQuestion = readonly [round: RoundType, category: CategorySlug, body: string];

export const ROLES: readonly {
  slug: string;
  family: string;
  title: string;
  variants: string[];
  questions: readonly BankQuestion[];
}[] = [
  {
    slug: 'backend-engineer',
    family: 'Engineering',
    title: 'Backend engineer',
    variants: ['SDE 2 Backend', 'Software Engineer, Backend', 'Java Developer'],
    questions: [
      [SYS, 'distributed-systems', 'Design a payment webhook delivery system. Merchants must receive every event at least once, and one slow merchant must not delay the others.'],
      [PAIR, 'concurrency', 'Here is a small ledger service with a failing test. Two concurrent refunds can overdraw an account. Find out why and fix it.'],
      [ALG, 'data-structures', 'Given a stream of transactions, return the top K merchants by volume over the last 60 minutes.'],
      [SYS, 'api-design', 'How would you make a payment capture endpoint idempotent when the client retries after a timeout?'],
      [TAKE, 'api-design', 'Build a small service that assigns orders to delivery partners. Include tests and a README explaining what you left out.'],
      [AI, 'debugging', 'Using the AI assistant provided, find why this order service leaks database connections under load. Explain how you checked its suggestions.'],
      [ALG, 'algorithms', 'Merge overlapping settlement windows and return the total uncovered time in a day.'],
      [DOM, 'databases', 'A query filtering on status and created_at ignores your composite index. What would you check, and in what order?'],
      [BEH, 'leadership', 'Tell me about a production incident you caused. What did you change afterwards?'],
      [PAIR, 'concurrency', 'Implement a rate limiter for an API used by several server instances. Start with one process, then extend it.'],
    ],
  },
  {
    slug: 'frontend-engineer',
    family: 'Engineering',
    title: 'Frontend engineer',
    variants: ['SDE Frontend', 'UI Engineer', 'React Developer'],
    questions: [
      [PAIR, 'ui-engineering', 'Build an OTP input that supports paste, backspace across fields and screen readers.'],
      [SYS, 'ui-engineering', 'Design the checkout SDK that merchants embed on their own site. How do you isolate styles and keep card data out of the host page?'],
      [ALG, 'algorithms', 'Write a debounce function with leading, trailing and cancel support. Then explain where you would use throttle instead.'],
      [TAKE, 'ui-engineering', 'Build a restaurant listing page with filters that survive a refresh and work with the back button.'],
      [DOM, 'web-performance', 'The product page has a poor Largest Contentful Paint on low-end Android phones. How do you find the cause?'],
      [AI, 'ui-engineering', 'Use an AI assistant to convert this class component to hooks. Point out anything in its output you would not ship.'],
      [PAIR, 'web-performance', 'This list of 10,000 rows drops frames while scrolling. Profile it and fix it without adding a library.'],
      [BEH, 'leadership', 'Describe a time you disagreed with a designer about an interaction. How was it settled?'],
      [DOM, 'security', 'Where would you store an access token in a browser app, and what does each option expose you to?'],
      [ALG, 'data-structures', 'Given a nested comment tree, flatten it into display order with the correct indent level for each item.'],
    ],
  },
  {
    slug: 'full-stack-engineer',
    family: 'Engineering',
    title: 'Full-stack engineer',
    variants: ['MERN Stack Developer', 'Product Engineer'],
    questions: [
      [AI, 'api-design', 'Use the AI assistant provided to add search to this ticketing app, then explain which of its suggestions you rejected and why.'],
      [TAKE, 'databases', 'Build a shared expense tracker where two people can edit the same group. Show how you handle conflicting edits.'],
      [SYS, 'databases', 'Design a multi-tenant helpdesk. How do you stop one tenant from ever seeing the data of another?'],
      [PAIR, 'api-design', 'Add cursor pagination to this endpoint and wire it to an infinite list. Offset pagination is already there and skips rows.'],
      [ALG, 'data-structures', 'Implement an in-memory cache with a size limit and per-key expiry.'],
      [DOM, 'security', 'Walk through how a cross-site request forgery attack would work against this form, then close the hole.'],
      [BEH, 'leadership', 'Tell me about something you shipped that nobody used. What did you learn from it?'],
      [PAIR, 'debugging', 'A form submits twice for some users. Reproduce it, then fix it on both the client and the server.'],
      [SYS, 'distributed-systems', 'Design live order tracking for a food delivery app, from the rider phone to the customer screen.'],
      [TAKE, 'testing', 'Extend this booking app with cancellations. We will read your tests before we read your code.'],
    ],
  },
  {
    slug: 'android-engineer',
    family: 'Mobile',
    title: 'Android engineer',
    variants: ['SDE Android', 'Kotlin Developer', 'Mobile Engineer, Android'],
    questions: [
      [SYS, 'mobile', 'Design offline support for a UPI payments app. What may the user do with no network, and what must be blocked?'],
      [PAIR, 'mobile', 'This screen loses its state on rotation. Fix it, then make it survive process death as well.'],
      [DOM, 'mobile', 'Explain how you would find and fix a memory leak caused by a listener held after the activity is destroyed.'],
      [ALG, 'algorithms', 'Given app session start and end times, find the largest number of sessions active at the same moment.'],
      [TAKE, 'mobile', 'Build a two-screen app that lists mutual funds and shows a chart for each. It should work offline after first load.'],
      [AI, 'mobile', 'With an AI assistant, migrate this XML layout to Compose. Show how you confirmed that both render the same.'],
      [PAIR, 'concurrency', 'Two coroutines update the same cart and items go missing. Write a test that shows it, then fix it.'],
      [BEH, 'leadership', 'Tell me about a release you had to roll back. How did you decide?'],
      [DOM, 'security', 'How would you keep an API key out of a decompiled APK? Be honest about what is not possible.'],
      [SYS, 'mobile', 'Design an image loading library with memory and disk caching for a shopping feed.'],
    ],
  },
  {
    slug: 'data-engineer',
    family: 'Data',
    title: 'Data engineer',
    variants: ['Big Data Engineer', 'ETL Developer', 'Analytics Engineer'],
    questions: [
      [SYS, 'data-pipelines', 'Design a pipeline that gives the finance team yesterday’s settlements by 7 am, even when a source arrives late.'],
      [PAIR, 'databases', 'Write a query for each customer’s longest run of consecutive days with an order.'],
      [DOM, 'data-pipelines', 'A Spark join runs for three hours because one key holds 40% of the rows. What are your options?'],
      [TAKE, 'data-pipelines', 'Load these three messy CSV files into a model an analyst could query. Document every assumption you make.'],
      [ALG, 'algorithms', 'Find duplicate records across two sorted files that are each too large to fit in memory.'],
      [AI, 'data-pipelines', 'Use an AI assistant to write a backfill for this table, then show how you proved it did not double count.'],
      [SYS, 'data-pipelines', 'Design change data capture from an orders database to a warehouse. How do you handle deletes and schema changes?'],
      [BEH, 'leadership', 'Describe a time a dashboard you owned showed wrong numbers. Who did you tell first?'],
      [DOM, 'databases', 'When would you choose a columnar table over a row store, and when would you regret it?'],
      [PAIR, 'debugging', 'This daily job passes but the row count is 2% lower than the source. Find the missing rows.'],
    ],
  },
  {
    slug: 'devops-engineer',
    family: 'Infrastructure',
    title: 'DevOps engineer',
    variants: ['Site Reliability Engineer', 'Platform Engineer', 'Cloud Engineer'],
    questions: [
      [SYS, 'infrastructure', 'Design a deployment system for 200 services that can roll back any one of them in under two minutes.'],
      [PAIR, 'debugging', 'A pod is stuck in CrashLoopBackOff and its logs are empty. Share your screen and work through it.'],
      [DOM, 'infrastructure', 'Explain what happens, step by step, when a Kubernetes node loses its network connection for ten minutes.'],
      [TAKE, 'infrastructure', 'Write Terraform for a small web service with a database and private networking. Keep it as simple as you can defend.'],
      [ALG, 'algorithms', 'Given services and their dependencies, return a safe start order, or report the cycle.'],
      [AI, 'infrastructure', 'Use an AI assistant to write a CI pipeline for this repo. Which parts of its output would worry you in production?'],
      [SYS, 'distributed-systems', 'How would you prepare a ticketing platform for a sale that brings 50 times normal traffic at noon?'],
      [BEH, 'leadership', 'Walk me through the worst on-call night you have had. What changed because of it?'],
      [DOM, 'security', 'A cloud access key was pushed to a public repository an hour ago. What do you do, in order?'],
      [PAIR, 'testing', 'Write an alert for this service that catches real failures and does not wake anyone for a single slow request.'],
    ],
  },
  {
    slug: 'qa-automation-engineer',
    family: 'Quality',
    title: 'QA automation engineer',
    variants: ['SDET', 'Test Automation Engineer', 'Quality Engineer'],
    questions: [
      [PAIR, 'testing', 'This browser test fails about one run in ten. Find out why and make it reliable without adding a sleep.'],
      [SYS, 'testing', 'Design a test strategy for a payments release that ships every week. What do you automate first?'],
      [ALG, 'data-structures', 'Check whether the brackets in a configuration file are balanced, and report the position of the first error.'],
      [TAKE, 'testing', 'Write an API test suite for this public booking service. Tell us what you chose not to test.'],
      [DOM, 'testing', 'What would you test on a coupon field at checkout? Start with the cases most likely to lose money.'],
      [AI, 'testing', 'Ask an AI assistant to generate tests for this function. Which of them are worthless, and what did it miss?'],
      [BEH, 'leadership', 'Tell me about a time you blocked a release. Were you right?'],
      [PAIR, 'api-design', 'Write a contract test between these two services so that a renamed field fails the build.'],
      [DOM, 'testing', 'How would you test an app that must work on a 2G connection?'],
      [ALG, 'algorithms', 'Given a list of builds and a function that says whether one is bad, find the first bad build with few calls.'],
    ],
  },
  {
    slug: 'machine-learning-engineer',
    family: 'Data',
    title: 'Machine learning engineer',
    variants: ['ML Engineer', 'ML', 'Applied Scientist'],
    questions: [
      [SYS, 'machine-learning', 'Design fraud scoring for card payments with a 100 ms budget. What happens when the model is down?'],
      [DOM, 'machine-learning', 'Your delivery time model is accurate offline and poor in production. List the likely causes, most likely first.'],
      [TAKE, 'machine-learning', 'Predict which users will cancel next month from this dataset. We care more about your evaluation than your score.'],
      [PAIR, 'machine-learning', 'Implement k-means from scratch, then make it handle an empty cluster.'],
      [ALG, 'algorithms', 'Return the K nearest restaurants to a point without sorting the full list.'],
      [AI, 'machine-learning', 'Use an AI assistant to build a baseline ranking model, then find the data leak we left in the features.'],
      [SYS, 'machine-learning', 'Design search ranking for a grocery app where stock changes every few minutes.'],
      [BEH, 'leadership', 'Tell me about a model you decided not to ship.'],
      [DOM, 'machine-learning', 'Only 0.2% of transactions are fraud. Which metrics would you report, and which would mislead?'],
      [PAIR, 'data-pipelines', 'This feature is computed differently in training and serving. Find the mismatch and remove it.'],
    ],
  },
  {
    slug: 'engineering-manager',
    family: 'Leadership',
    title: 'Engineering manager',
    variants: ['Technical Lead Manager', 'Software Development Manager'],
    questions: [
      [BEH, 'leadership', 'Tell me about someone on your team who was struggling. What did you do in the first month?'],
      [SYS, 'distributed-systems', 'Take a system your team owns and walk me through its weakest part. Why has it not been fixed?'],
      [BEH, 'leadership', 'Your two strongest engineers disagree about a rewrite. How do you reach a decision?'],
      [DOM, 'leadership', 'A quarterly goal will be missed by six weeks. When do you say so, to whom, and with what?'],
      [BEH, 'leadership', 'Describe a hiring decision you got wrong and what you changed in your process.'],
      [SYS, 'infrastructure', 'How would you plan the move of a monolith to services with a team of eight and no feature freeze?'],
      [TAKE, 'leadership', 'Write a one-page plan for your first 90 days with a team that has missed three releases in a row.'],
      [DOM, 'testing', 'Your team ships fast and breaks checkout twice a month. What do you change first?'],
      [BEH, 'leadership', 'Tell me about a time you had to deliver a decision you did not agree with.'],
      [AI, 'leadership', 'Review this AI-assisted pull request as you would for your team. What policy would you set for the next one?'],
    ],
  },
  {
    slug: 'support-engineer',
    family: 'Engineering',
    title: 'Application support engineer',
    variants: ['Production Support Engineer', 'L2 Support Engineer', 'System Engineer'],
    questions: [
      [DOM, 'debugging', 'A client says the application is slow, but only between 10 and 11 am. How do you investigate?'],
      [PAIR, 'debugging', 'Here are logs from three servers. Find the request that failed and the first error that caused it.'],
      [DOM, 'databases', 'Two sessions are blocking each other in the database. Show how you find them and what you do next.'],
      [ALG, 'data-structures', 'Read a log file and print the ten most frequent error codes with their counts.'],
      [BEH, 'leadership', 'Tell me about an angry client you had to handle. What did you promise them?'],
      [SYS, 'infrastructure', 'Design monitoring for a batch system that runs 400 jobs a night. Who gets told what, and when?'],
      [TAKE, 'debugging', 'Write a runbook for a full disk on a production server. Assume the reader is new and it is 3 am.'],
      [DOM, 'databases', 'What is the difference between DELETE, TRUNCATE and DROP, and which of them can you undo?'],
      [AI, 'debugging', 'Use an AI assistant to explain this stack trace. Where was its explanation wrong or too confident?'],
      [ALG, 'algorithms', 'Reverse the order of words in a sentence without using a built-in split function.'],
    ],
  },
];

/** name, sector, question count. Counts total 300, and the last few sit below the page threshold on purpose. */
export const COMPANIES: readonly (readonly [name: string, sector: string, count: number, aliases?: string[]])[] = [
  ['Razorpay', 'Fintech', 18], ['PhonePe', 'Fintech', 17], ['Swiggy', 'Food delivery', 16, ['Bundl Technologies']],
  ['Zomato', 'Food delivery', 14, ['Eternal']], ['Flipkart', 'E-commerce', 18], ['Zoho', 'SaaS', 14],
  ['Freshworks', 'SaaS', 12, ['Freshdesk']], ['CRED', 'Fintech', 11], ['Groww', 'Fintech', 10], ['Meesho', 'E-commerce', 10],
  ['TCS', 'IT services', 15, ['Tata Consultancy Services']], ['Infosys', 'IT services', 14], ['Wipro', 'IT services', 11],
  ['Cognizant', 'IT services', 11, ['CTS']], ['HCLTech', 'IT services', 7, ['HCL']], ['Tech Mahindra', 'IT services', 6],
  ['Paytm', 'Fintech', 7, ['One97 Communications']], ['Zerodha', 'Fintech', 6], ['Ola', 'Mobility', 6, ['ANI Technologies']],
  ['Myntra', 'E-commerce', 6], ['Nykaa', 'E-commerce', 5], ['BigBasket', 'Grocery', 5], ['Zepto', 'Grocery', 5],
  ['Blinkit', 'Grocery', 5, ['Grofers']], ['Dream11', 'Gaming', 5], ['MakeMyTrip', 'Travel', 5, ['MMT']],
  ['Postman', 'Developer tools', 5], ['BrowserStack', 'Developer tools', 5], ['InMobi', 'Advertising', 5],
  ['ShareChat', 'Social', 5], ['Delhivery', 'Logistics', 5], ['Urban Company', 'Services', 5, ['UrbanClap']],
  ['PolicyBazaar', 'Insurance', 2], ['Lenskart', 'Retail', 2], ['upGrad', 'Education', 2], ['Pine Labs', 'Fintech', 1],
  ['Chargebee', 'SaaS', 1], ['Hasura', 'Developer tools', 1], ['Rapido', 'Mobility', 1], ['Porter', 'Logistics', 1],
];

/** Roles people search for that share questions with the ones above. A position is `role slug/position in its list`. */
const every = (slug: string) => ROLES.find((r) => r.slug === slug)!.questions.map((_, i) => `${slug}/${i}`);
const some = (slug: string, ...at: number[]) => at.map((i) => `${slug}/${i}`);
export const SHARED_ROLES: { slug: string; family: string; title: string; variants: string[]; questions: string[] }[] = [
  {
    slug: 'software-engineer', family: 'Engineering', title: 'Software engineer (SDE)',
    variants: ['SDE', 'SDE 1', 'SDE 2', 'SDE 3', 'SDE I', 'SDE II', 'SDE III', 'SWE', 'Software Engineer', 'Software Development Engineer', 'Programmer'],
    questions: ['backend-engineer', 'frontend-engineer', 'full-stack-engineer', 'android-engineer'].flatMap(every),
  },
  {
    slug: 'data-scientist', family: 'Data', title: 'Data scientist', variants: ['Data Science', 'Data Science Engineer', 'Decision Scientist'],
    questions: [...some('machine-learning-engineer', 0, 1, 2, 3, 5, 6, 7, 8), ...some('data-engineer', 1, 3, 7)],
  },
  {
    slug: 'ai-engineer', family: 'Data', title: 'AI engineer', variants: ['AI', 'GenAI Engineer', 'Generative AI Engineer', 'LLM Engineer', 'AI ML Engineer'],
    questions: [...some('machine-learning-engineer', 0, 1, 3, 5, 6, 7, 9), ...some('full-stack-engineer', 0)],
  },
];

/** Keyed by role slug and position in that role's list. 80–150 words each. */
export const APPROACH_NOTES: Readonly<Record<string, string>> = {
  'backend-engineer/0':
    'A strong answer separates accepting an event from delivering it. The event is stored in the same transaction as the payment change, then workers deliver it with retries and growing delays. The trade-off being probed is isolation against cost: one queue per merchant is clean but expensive, while a shared queue needs limits per merchant so that a slow endpoint only delays itself. Say plainly that at least once means duplicates, so every event carries a stable ID and merchants must ignore repeats. Cover signing, a cut-off after which delivery stops, and a way for merchants to replay missed events. The common failure is promising exactly once delivery, or retrying inside the request that created the payment.',
  'backend-engineer/3':
    'A strong answer has the client send an idempotency key and the server store that key with a unique constraint before calling the bank. A repeat with the same key returns the saved result, and a repeat with a different amount is rejected. The trade-off being probed is what to do when the first attempt is still running: waiting is simple but holds connections, while returning a conflict pushes work to the client. Discuss the hard case, where the bank call times out and nobody knows the result, which needs a status check before any retry. The common failure is checking for the key and then inserting it in two steps, which lets two requests through together.',
  'frontend-engineer/0':
    'A strong answer starts from the platform: one real input with a one-time-code autocomplete hint can be styled to look like separate boxes, and it gets paste, autofill and screen reader support for free. If the interviewer insists on separate inputs, handle paste on any box, move focus on entry, and make backspace on an empty box clear the previous one. The trade-off being probed is visual fidelity against the behaviour you must rebuild by hand. Label the group, announce errors, and keep the numeric keyboard on phones. The common failure is a version that works when typed slowly but breaks on paste, on SMS autofill, or when a digit in the middle is corrected.',
};
