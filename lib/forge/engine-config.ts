export const forgeEngineConfig = {
  scoreWindows: [
    { maxAgeDays: 7, weight: 1 },
    { maxAgeDays: 30, weight: 0.6 },
    { maxAgeDays: 90, weight: 0.3 },
  ],
  scoreWindowDays: 90,
  inactivityGraceDays: 2,
  inactivityReminderDay: 3,
  inactivityPushOfferDay: 4,
  slowInactivityDecay: 0.01,
  normalInactivityDecay: 0.03,
  slowDecayEndDay: 7,
  forgePause: {
    maximumConsecutiveDays: 14,
    maximumTotalDaysPerYear: 30,
  },
  milestoneRequirements: [
    {
      title: 'Apprentice',
      minimumFinalizedScoredDays: 7,
      minimumRollingAverageScore: 70,
      rollingWindowFinalizedScoredDays: 7,
    },
    {
      title: 'Builder',
      minimumFinalizedScoredDays: 30,
      minimumRollingAverageScore: 80,
      rollingWindowFinalizedScoredDays: 30,
    },
    {
      title: 'Craftsman',
      minimumFinalizedScoredDays: 90,
      minimumRollingAverageScore: 88,
      rollingWindowFinalizedScoredDays: 90,
    },
    {
      title: 'Blacksmith',
      minimumFinalizedScoredDays: 365,
      minimumRollingAverageScore: 92,
      rollingWindowFinalizedScoredDays: 365,
    },
    {
      title: 'Master Smith',
      minimumFinalizedScoredDays: 730,
      minimumRollingAverageScore: 93,
      rollingWindowFinalizedScoredDays: 730,
    },
    {
      title: 'Grandmaster',
      minimumFinalizedScoredDays: 1095,
      minimumRollingAverageScore: 94,
      rollingWindowFinalizedScoredDays: 1095,
    },
    {
      title: 'Legend',
      minimumFinalizedScoredDays: 1825,
      minimumRollingAverageScore: 95,
      rollingWindowFinalizedScoredDays: 1825,
    },
  ],
} as const;
