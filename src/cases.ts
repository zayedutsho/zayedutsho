export type Case = { title: string; intro: string; notes: { title: string; problem: string; solution: string }[] };

export const cases: Record<string, Case> = {
  geargo: {
    title: 'GearGo',
    intro: 'The full-stack client for the GearUp marketplace: the product customers, providers and admins work in every day.',
    notes: [
      {
        title: 'Refresh tokens that never touch the client',
        problem: 'Tokens had to work in middleware before render and in server-side API calls during it, without being readable from client JavaScript.',
        solution: 'They live only in HTTP-only cookies. Middleware reads them to gate routes, server fetches attach them per request, and one refresh path silently re-issues an expired token before retrying the original call.',
      },
      {
        title: 'Dashboards that showed stale data',
        problem: 'After a rental changed, the dashboard still rendered the previous state. A full route refresh raced the cached query data.',
        solution: 'I replaced the blanket refresh with TanStack Query invalidation, keyed to exactly the queries a mutation affects.',
      },
      {
        title: 'Deleting gear that rentals still depended on',
        problem: 'Removing inventory with rental history either broke a foreign key or threatened to orphan real orders.',
        solution: 'Deletion is blocked at the data layer for any gear with history, and the constraint error becomes a message the provider can understand.',
      },
      {
        title: 'A route that only broke in production',
        problem: "Pages resolved locally but returned 404 once deployed. Windows ignores a case mismatch in a path; Linux doesn't.",
        solution: 'I traced the failure to the mismatch and normalised route casing across the app, so local and deployed behaviour match.',
      },
    ],
  },
  gearup: {
    title: 'GearUp',
    intro: 'The REST API behind GearGo, with customer, provider and admin roles, built on Express, Prisma and PostgreSQL.',
    notes: [
      {
        title: 'Trusting Stripe, not the browser',
        problem: "A success page in the browser proves nothing: anyone can open its address without paying.",
        solution: 'Orders are confirmed by a Stripe webhook whose signature is verified first. The payment and its rental are then updated in one transaction, so they change together or not at all.',
      },
      {
        title: 'Paying for the same order twice',
        problem: 'A customer could return to an order that was already paid and start checkout again.',
        solution: 'The API checks the payment status before it creates a Stripe session, and answers a paid order with a clear 409 conflict.',
      },
      {
        title: 'Prices that change after booking',
        problem: 'Providers edit their prices, but an existing order has to keep the price the customer agreed to.',
        solution: 'Each rental item stores its own price per day when the order is created, in the same transaction as the order itself.',
      },
    ],
  },
  spillrx: {
    title: 'SpillRx',
    intro: 'A healthcare community where people share medication experiences and discuss treatments without exposing who they are.',
    notes: [
      {
        title: 'Anonymity without losing accountability',
        problem: 'People needed to post without revealing themselves, while moderation and rate limiting still had to know the author.',
        solution: 'Posts store an opaque pseudonym per community. A separate privileged table maps pseudonyms back to accounts, and only service-role queries can join the two.',
      },
      {
        title: 'Row-level security that stays maintainable',
        problem: 'Policies multiplied across posts, comments, reactions and profiles. One missing policy could have exposed private rows.',
        solution: "I moved the authorization rules into reusable SQL functions that every table's policy calls, so an unauthorized read fails closed by default.",
      },
      {
        title: 'Live threads without hammering the database',
        problem: 'Simple subscriptions fetched the entire thread again on every new comment.',
        solution: 'Subscriptions are keyed by thread, and incoming events are merged into the client cache instead of triggering a refetch.',
      },
    ],
  },
  arena: {
    title: 'Contest Arena',
    intro: "The hard part was never the CRUD. It was keeping every client agreed on a leaderboard that changes every few seconds.",
    notes: [
      {
        title: 'Leaderboard reads that grew with the audience',
        problem: 'Every participant subscribed to the full standings, so a single submission fanned out into hundreds of document reads.',
        solution: 'Standings became one aggregate document per contest, updated by a scoring function. Each viewer subscribes to that one document.',
      },
      {
        title: 'Everyone registering in the same second',
        problem: 'Contests open at a fixed time, and capacity-limited ones were overselling their seats.',
        solution: "Seats are allocated in a Firestore transaction that reads the counter and writes the registration together. Anyone too late sees that the contest is full.",
      },
      {
        title: 'Clock skew during timed rounds',
        problem: 'The countdown ran on the client clock, so a wrong system time showed the wrong time remaining.',
        solution: 'The client works out its offset from the server timestamp and corrects every countdown. Submission windows are still enforced on the server.',
      },
    ],
  },
};
