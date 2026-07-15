import { getLocalDateKey } from './calendar';
import { forgeEngineConfig } from './engine-config';
import {
  buildVisualProgressSummary,
  type VisualProgressSummary,
} from './visual-progress';
import type {
  ForgeCommitment,
  ForgeJourneyStatus,
  ForgeLocalData,
  ForgePauseAllowance,
  ForgeProgressHistoryRecord,
  ForgeScoreHistoryRecord,
  ForgeScoreIncreaseSignal,
  ForgeStreakHistoryRecord,
  Timeline,
} from './types';

type ScoreCandidate = {
  date: string;
  score: number;
};

type MilestoneRequirement = (typeof forgeEngineConfig.milestoneRequirements)[number];
type MilestoneIdentityStageConfig = (typeof forgeEngineConfig.milestoneIdentityStages)[number];

type MilestoneQualification = {
  currentActiveMilestone: string;
  highestMilestoneEarned: string;
  hasActiveMilestone: boolean;
  hasEarnedMilestone: boolean;
};

export type ForgeScoreDiagnosticRecord = {
  date: string;
  score: number;
};

export type ForgeScoreDiagnostics = {
  finalizedScoredDayCount: number;
  finalizedDailyPercentages: ForgeScoreDiagnosticRecord[];
  officialForgeScore: number;
  todayCompletion: number | null;
  projectedForgeScore: number;
};

export type ForgeEvidenceMetric = {
  label: string;
  value: string;
  note: string;
};

export type ForgeJourneyTimelineEvent = {
  id: string;
  date: string;
  title: string;
  description: string;
  kind:
    | 'first-scored-day'
    | 'first-perfect-day'
    | 'milestone-earned'
    | 'longest-streak'
    | 'period-commitment-completed';
};

export type ForgeMilestoneStageSummary = {
  name: string;
  shortDescription: string;
  meaning: string;
  requirement: string;
  inspirationalQuote: string;
  isActive: boolean;
  isEarned: boolean;
};

export type ForgeNextMilestoneSummary = {
  name: string;
  requirement: string;
  progressLabel: string;
  progressPercentage: number;
  daysCompleted: number;
  daysRequired: number;
};

export type ForgeIdentityFoundationSummary = {
  currentStage: ForgeMilestoneStageSummary;
  finalizedScoredDayCount: number;
  daysCompletedTowardNextStage: number;
  daysRequiredForNextStage: number;
  progressLabel: string;
  progressPercentage: number;
  nextMilestone: ForgeNextMilestoneSummary;
  celebrationEffects: typeof forgeEngineConfig.milestoneCelebrationEffects;
};

export type ForgeEngineSummary = {
  identityTitle: string;
  forgeScore: number;
  scoreLabel: 'Projected' | 'Official';
  officialForgeScore: number;
  projectedForgeScore: number;
  todayCompletion: number | null;
  journeyStatus: ForgeJourneyStatus;
  currentStreak: number;
  longestStreak: number;
  highestForgeScore: number;
  promisesKept: number;
  averageCompletion: number;
  weeklyCommitmentsCompleted: number;
  monthlyCommitmentsCompleted: number;
  yearlyCommitmentsCompleted: number;
  currentActiveMilestone: string;
  highestMilestoneEarned: string;
  hasActiveMilestone: boolean;
  hasEarnedMilestone: boolean;
  pauseAllowance: ForgePauseAllowance;
  evidenceMetrics: ForgeEvidenceMetric[];
  scoreDiagnostics: ForgeScoreDiagnostics;
  identityFoundation: ForgeIdentityFoundationSummary;
  milestoneStages: ForgeMilestoneStageSummary[];
  latestScoreIncrease?: ForgeScoreIncreaseSignal;
  journeyTimeline: ForgeJourneyTimelineEvent[];
  visualProgressPrivacyPromise: string;
  visualProgressComparisonWindows: readonly string[];
  visualProgress: VisualProgressSummary;
};

function clampPercentage(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(Math.round(value), 0), 100);
}

function parseLocalDateKey(dateKey: string) {
  const [year = 0, month = 1, day = 1] = dateKey.split('-').map(Number);

  return new Date(year, month - 1, day);
}

function addDays(dateKey: string, days: number) {
  const date = parseLocalDateKey(dateKey);

  date.setDate(date.getDate() + days);

  return getLocalDateKey(date);
}

function getDaysBetween(startDateKey: string, endDateKey: string) {
  const start = parseLocalDateKey(startDateKey).getTime();
  const end = parseLocalDateKey(endDateKey).getTime();

  return Math.round((end - start) / 86400000);
}

function getInclusiveDaysBetween(startDateKey: string, endDateKey: string) {
  return Math.max(getDaysBetween(startDateKey, endDateKey) + 1, 0);
}

function getPreviousDateKey(date: Date) {
  const previousDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  previousDate.setDate(previousDate.getDate() - 1);

  return getLocalDateKey(previousDate);
}

function getScoreRecordId(dateKey: string) {
  return `score-${dateKey}`;
}

function getDecayRecordId(dateKey: string) {
  return `inactivity-${dateKey}`;
}

function getStreakRecordId(dateKey: string) {
  return `streak-${dateKey}`;
}

function hasScoreRecord(scoreHistory: ForgeScoreHistoryRecord[], dateKey: string) {
  return scoreHistory.some(({ date }) => date === dateKey);
}

function isFinalizedDailyScoreRecord(record: ForgeScoreHistoryRecord) {
  return record.kind === undefined || record.kind === 'daily';
}

function getFinalizedDailyScoreRecords(scoreHistory: ForgeScoreHistoryRecord[]) {
  const seenDates = new Set<string>();

  return [...scoreHistory]
    .filter(isFinalizedDailyScoreRecord)
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((record) => {
      if (seenDates.has(record.date)) {
        return false;
      }

      seenDates.add(record.date);

      return true;
    });
}

function getCommitmentCompletionPercentage(commitment: ForgeCommitment) {
  if (commitment.progressMode === 'check') {
    return commitment.isCompleted ? 100 : 0;
  }

  if (commitment.target <= 0) {
    return 0;
  }

  return clampPercentage((commitment.current / commitment.target) * 100);
}

export function getEvaluatedCommitments(data: Pick<ForgeLocalData, 'commitments'>) {
  return data.commitments;
}

export function calculateDailyCompletionPercentage(
  commitments: ForgeCommitment[]
): number | null {
  if (commitments.length === 0) {
    return null;
  }

  const totalCompletion = commitments.reduce(
    (total, commitment) => total + getCommitmentCompletionPercentage(commitment),
    0
  );

  return clampPercentage(totalCompletion / commitments.length);
}

function isPauseActiveOnDate(pauseRecord: { startDate: string; endDate?: string }, dateKey: string) {
  if (dateKey < pauseRecord.startDate) {
    return false;
  }

  return pauseRecord.endDate === undefined || dateKey <= pauseRecord.endDate;
}

function isForgePauseActive(data: Pick<ForgeLocalData, 'forgePauseRecords'>, dateKey: string) {
  return data.forgePauseRecords.some((record) => isPauseActiveOnDate(record, dateKey));
}

function getPauseUsedDaysInYear(
  data: Pick<ForgeLocalData, 'forgePauseRecords'>,
  year: number,
  today: string
) {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;

  return data.forgePauseRecords.reduce((total, record) => {
    const startDate = record.startDate < yearStart ? yearStart : record.startDate;
    const recordEndDate = record.endDate ?? today;
    const endDate = recordEndDate > yearEnd ? yearEnd : recordEndDate;

    if (endDate < yearStart || startDate > yearEnd) {
      return total;
    }

    return total + getInclusiveDaysBetween(startDate, endDate);
  }, 0);
}

function getActivePauseRemainingDays(
  data: Pick<ForgeLocalData, 'forgePauseRecords'>,
  dateKey: string
) {
  const activePause = data.forgePauseRecords.find((record) => isPauseActiveOnDate(record, dateKey));

  if (!activePause) {
    return 0;
  }

  const usedConsecutiveDays = getInclusiveDaysBetween(activePause.startDate, dateKey);

  return Math.max(forgeEngineConfig.forgePause.maximumConsecutiveDays - usedConsecutiveDays, 0);
}

export function calculatePauseAllowance(
  data: Pick<ForgeLocalData, 'forgePauseRecords'>,
  date = new Date()
): ForgePauseAllowance {
  const today = getLocalDateKey(date);
  const year = date.getFullYear();
  const totalUsedDays = Math.min(
    getPauseUsedDaysInYear(data, year, today),
    forgeEngineConfig.forgePause.maximumTotalDaysPerYear
  );

  return {
    year,
    totalUsedDays,
    remainingDays: Math.max(
      forgeEngineConfig.forgePause.maximumTotalDaysPerYear - totalUsedDays,
      0
    ),
    activePauseRemainingDays: getActivePauseRemainingDays(data, today),
    maximumConsecutiveDays: forgeEngineConfig.forgePause.maximumConsecutiveDays,
    maximumTotalDaysPerYear: forgeEngineConfig.forgePause.maximumTotalDaysPerYear,
  };
}

function getLatestStreak(data: Pick<ForgeLocalData, 'streakHistory'>) {
  const latestRecord = [...data.streakHistory].sort((a, b) => b.date.localeCompare(a.date))[0];

  return {
    currentStreak: latestRecord?.streakDays ?? 0,
    longestStreak: latestRecord?.longestStreakDays ?? latestRecord?.streakDays ?? 0,
  };
}

function getLastOfficialScore(data: Pick<ForgeLocalData, 'forgeScoreHistory'>) {
  return [...data.forgeScoreHistory].sort((a, b) => b.date.localeCompare(a.date))[0]?.score ?? 0;
}

function addScoreRecord(
  scoreHistory: ForgeScoreHistoryRecord[],
  record: ForgeScoreHistoryRecord
) {
  if (scoreHistory.some(({ id, date }) => id === record.id || date === record.date)) {
    return scoreHistory;
  }

  return [...scoreHistory, record];
}

function addStreakRecord(
  streakHistory: ForgeStreakHistoryRecord[],
  record: ForgeStreakHistoryRecord
) {
  if (streakHistory.some(({ id }) => id === record.id)) {
    return streakHistory;
  }

  return [...streakHistory, record];
}

function finalizeScoredDay(data: ForgeLocalData, dateKey: string, createdDate: string) {
  const completion = calculateDailyCompletionPercentage(getEvaluatedCommitments(data));

  if (completion === null || hasScoreRecord(data.forgeScoreHistory, dateKey)) {
    return data;
  }

  const { currentStreak, longestStreak } = getLatestStreak(data);
  const nextStreak = completion === 100 ? currentStreak + 1 : 0;
  const nextLongestStreak = Math.max(longestStreak, nextStreak);

  return {
    ...data,
    forgeScoreHistory: addScoreRecord(data.forgeScoreHistory, {
      id: getScoreRecordId(dateKey),
      date: dateKey,
      score: completion,
      kind: 'daily',
      createdDate,
    }),
    streakHistory: addStreakRecord(data.streakHistory, {
      id: getStreakRecordId(dateKey),
      date: dateKey,
      streakDays: nextStreak,
      longestStreakDays: nextLongestStreak,
      createdDate,
    }),
  };
}

function getInactivityDayNumber(noCommitmentSinceDate: string | undefined, dateKey: string) {
  if (!noCommitmentSinceDate) {
    return 1;
  }

  return getInclusiveDaysBetween(noCommitmentSinceDate, dateKey);
}

function getDecayedScore(previousScore: number, inactivityDayNumber: number) {
  const decayRate =
    inactivityDayNumber <= forgeEngineConfig.slowDecayEndDay
      ? forgeEngineConfig.slowInactivityDecay
      : forgeEngineConfig.normalInactivityDecay;

  return clampPercentage(previousScore * (1 - decayRate));
}

function applyInactiveDay(data: ForgeLocalData, dateKey: string, createdDate: string) {
  const noCommitmentSinceDate = data.settings.noCommitmentSinceDate ?? dateKey;
  const inactivityDayNumber = getInactivityDayNumber(noCommitmentSinceDate, dateKey);
  let nextScoreHistory = data.forgeScoreHistory;

  if (
    inactivityDayNumber >= forgeEngineConfig.inactivityPushOfferDay &&
    !hasScoreRecord(nextScoreHistory, dateKey)
  ) {
    nextScoreHistory = addScoreRecord(nextScoreHistory, {
      id: getDecayRecordId(dateKey),
      date: dateKey,
      score: getDecayedScore(getLastOfficialScore(data), inactivityDayNumber),
      kind: 'inactivity-decay',
      createdDate,
    });
  }

  return {
    ...data,
    forgeScoreHistory: nextScoreHistory,
    settings: {
      ...data.settings,
      noCommitmentSinceDate,
      preparedInAppReminderDate:
        inactivityDayNumber >= forgeEngineConfig.inactivityReminderDay
          ? data.settings.preparedInAppReminderDate ?? dateKey
          : data.settings.preparedInAppReminderDate,
      preparedPushOfferDate:
        inactivityDayNumber >= forgeEngineConfig.inactivityPushOfferDay
          ? data.settings.preparedPushOfferDate ?? dateKey
          : data.settings.preparedPushOfferDate,
    },
  };
}

function processEngineDay(data: ForgeLocalData, dateKey: string, createdDate: string) {
  if (isForgePauseActive(data, dateKey)) {
    return data;
  }

  if (getEvaluatedCommitments(data).length > 0) {
    const scoredData = finalizeScoredDay(data, dateKey, createdDate);

    return {
      ...scoredData,
      settings: {
        ...scoredData.settings,
        noCommitmentSinceDate: undefined,
      },
    };
  }

  return applyInactiveDay(data, dateKey, createdDate);
}

export function processForgeEngine(data: ForgeLocalData, date = new Date()): ForgeLocalData {
  const today = getLocalDateKey(date);
  const previousDateKey = getPreviousDateKey(date);
  const createdDate = date.toISOString();
  let nextData = data;
  let processDateKey = data.settings.lastOpenedDate;

  while (processDateKey < today && processDateKey <= previousDateKey) {
    nextData = processEngineDay(nextData, processDateKey, createdDate);
    processDateKey = addDays(processDateKey, 1);
  }

  return {
    ...nextData,
    settings: {
      ...nextData.settings,
      pauseAllowance: calculatePauseAllowance(nextData, date),
    },
  };
}

function getScoreAgeDays(scoreDate: string, today: string) {
  return Math.max(getDaysBetween(scoreDate, today), 0);
}

function getScoreWeight(ageDays: number) {
  const window = forgeEngineConfig.scoreWindows.find(({ maxAgeDays }) => ageDays <= maxAgeDays);

  return window?.weight ?? 0;
}

export function calculateWeightedForgeScore(
  scoreHistory: ForgeScoreHistoryRecord[],
  date = new Date()
) {
  const today = getLocalDateKey(date);
  const candidates: ScoreCandidate[] = getFinalizedDailyScoreRecords(scoreHistory)
    .filter((record) => getScoreAgeDays(record.date, today) <= forgeEngineConfig.scoreWindowDays)
    .map(({ date: scoreDate, score }) => ({ date: scoreDate, score }));

  return calculateWeightedScoreCandidates(candidates, today);
}

function calculateWeightedScoreCandidates(candidates: ScoreCandidate[], today: string) {
  const weighted = candidates.reduce(
    (total, candidate) => {
      const weight = getScoreWeight(getScoreAgeDays(candidate.date, today));

      return {
        score: total.score + candidate.score * weight,
        weight: total.weight + weight,
      };
    },
    { score: 0, weight: 0 }
  );

  if (weighted.weight === 0) {
    return 0;
  }

  return clampPercentage(weighted.score / weighted.weight);
}

export function calculateProjectedForgeScore(
  scoreHistory: ForgeScoreHistoryRecord[],
  todayScore: number | null,
  date = new Date()
) {
  const today = getLocalDateKey(date);
  const candidates: ScoreCandidate[] = getFinalizedDailyScoreRecords(scoreHistory)
    .filter((record) => getScoreAgeDays(record.date, today) <= forgeEngineConfig.scoreWindowDays)
    .map(({ date: scoreDate, score }) => ({ date: scoreDate, score }));

  if (
    todayScore !== null &&
    !candidates.some((candidate) => candidate.date === today)
  ) {
    candidates.push({ date: today, score: todayScore });
  }

  return calculateWeightedScoreCandidates(candidates, today);
}

export function buildForgeScoreDiagnostics(
  data: ForgeLocalData,
  date = new Date()
): ForgeScoreDiagnostics {
  const finalizedDailyScores = getFinalizedDailyScoreRecords(data.forgeScoreHistory);
  const todayCompletion = calculateDailyCompletionPercentage(getEvaluatedCommitments(data));
  const officialForgeScore = calculateWeightedForgeScore(data.forgeScoreHistory, date);
  const projectedForgeScore = calculateProjectedForgeScore(
    data.forgeScoreHistory,
    todayCompletion,
    date
  );

  return {
    finalizedScoredDayCount: finalizedDailyScores.length,
    finalizedDailyPercentages: finalizedDailyScores.map(({ date: scoreDate, score }) => ({
      date: scoreDate,
      score,
    })),
    officialForgeScore,
    todayCompletion,
    projectedForgeScore,
  };
}

function countCompletedHistoryByTimeline(
  history: ForgeProgressHistoryRecord[],
  timeline: Timeline
) {
  return history.filter((record) => record.timeline === timeline && record.fullyCompleted).length;
}

function getHighestScore(data: ForgeLocalData, projectedScore: number) {
  return Math.max(
    projectedScore,
    ...getFinalizedDailyScoreRecords(data.forgeScoreHistory).map(({ score }) => score),
    0
  );
}

function getAverageScore(records: ForgeScoreHistoryRecord[]) {
  if (records.length === 0) {
    return 0;
  }

  return clampPercentage(records.reduce((total, record) => total + record.score, 0) / records.length);
}

function getMilestoneRollingAverage(
  records: ForgeScoreHistoryRecord[],
  requirement: MilestoneRequirement
) {
  const windowRecords = records.slice(-requirement.rollingWindowFinalizedScoredDays);

  return getAverageScore(windowRecords);
}

function meetsMilestoneRequirement(
  records: ForgeScoreHistoryRecord[],
  requirement: MilestoneRequirement
) {
  if (records.length < requirement.minimumFinalizedScoredDays) {
    return false;
  }

  return getMilestoneRollingAverage(records, requirement) >= requirement.minimumRollingAverageScore;
}

function getHighestQualifiedMilestone(records: ForgeScoreHistoryRecord[]) {
  return forgeEngineConfig.milestoneRequirements.reduce<MilestoneRequirement | undefined>(
    (highestMilestone, requirement) =>
      meetsMilestoneRequirement(records, requirement) ? requirement : highestMilestone,
    undefined
  );
}

function getHighestEarnedMilestone(records: ForgeScoreHistoryRecord[]) {
  return records.reduce<MilestoneRequirement | undefined>((highestMilestone, _record, index) => {
    const recordsThroughDate = records.slice(0, index + 1);
    const qualifiedMilestone = getHighestQualifiedMilestone(recordsThroughDate);

    return qualifiedMilestone ?? highestMilestone;
  }, undefined);
}

function getMilestoneEarnedEvents(records: ForgeScoreHistoryRecord[]): ForgeJourneyTimelineEvent[] {
  const earnedMilestones = new Set<string>();

  return records.flatMap((record, index) => {
    const recordsThroughDate = records.slice(0, index + 1);
    const qualifiedMilestone = getHighestQualifiedMilestone(recordsThroughDate);

    if (!qualifiedMilestone || earnedMilestones.has(qualifiedMilestone.title)) {
      return [];
    }

    earnedMilestones.add(qualifiedMilestone.title);

    return [
      {
        id: `milestone-earned-${qualifiedMilestone.title}-${record.date}`,
        date: record.date,
        title: `${qualifiedMilestone.title} earned`,
        description: 'Consistency built this.',
        kind: 'milestone-earned' as const,
      },
    ];
  });
}

function getMilestoneQualification(
  data: Pick<ForgeLocalData, 'forgeScoreHistory'>
): MilestoneQualification {
  const finalizedDailyScores = getFinalizedDailyScoreRecords(data.forgeScoreHistory);
  const activeMilestone = getHighestQualifiedMilestone(finalizedDailyScores);
  const highestEarnedMilestone = getHighestEarnedMilestone(finalizedDailyScores);

  return {
    currentActiveMilestone:
      activeMilestone?.title ??
      (highestEarnedMilestone ? 'Rebuilding Momentum' : 'Building Your Forge'),
    highestMilestoneEarned: highestEarnedMilestone?.title ?? 'Building Your Forge',
    hasActiveMilestone: activeMilestone !== undefined,
    hasEarnedMilestone: highestEarnedMilestone !== undefined,
  };
}

function getMilestoneStageConfig(name: string): MilestoneIdentityStageConfig {
  return (
    forgeEngineConfig.milestoneIdentityStages.find((stage) => stage.name === name) ??
    forgeEngineConfig.milestoneIdentityStages[0]
  );
}

function getMilestoneRequirement(name: string) {
  return forgeEngineConfig.milestoneRequirements.find((requirement) => requirement.title === name);
}

function getNextMilestoneRequirement(highestEarnedMilestone: MilestoneRequirement | undefined) {
  if (!highestEarnedMilestone) {
    return forgeEngineConfig.milestoneRequirements[0];
  }

  const highestEarnedIndex = forgeEngineConfig.milestoneRequirements.findIndex(
    (requirement) => requirement.title === highestEarnedMilestone.title
  );

  return forgeEngineConfig.milestoneRequirements[
    Math.min(highestEarnedIndex + 1, forgeEngineConfig.milestoneRequirements.length - 1)
  ];
}

function buildMilestoneStageSummary(
  stage: MilestoneIdentityStageConfig,
  milestoneQualification: MilestoneQualification
): ForgeMilestoneStageSummary {
  return {
    name: stage.name,
    shortDescription: stage.shortDescription,
    meaning: stage.meaning,
    requirement: stage.requirement,
    inspirationalQuote: stage.inspirationalQuote,
    isActive: stage.name === milestoneQualification.currentActiveMilestone,
    isEarned:
      stage.name === 'Building Your Forge'
        ? !milestoneQualification.hasEarnedMilestone
        : Boolean(
            getMilestoneRequirement(stage.name) &&
              forgeEngineConfig.milestoneRequirements.findIndex(
                (requirement) => requirement.title === stage.name
              ) <=
                forgeEngineConfig.milestoneRequirements.findIndex(
                  (requirement) => requirement.title === milestoneQualification.highestMilestoneEarned
                )
          ),
  };
}

function getProgressLabel(daysCompleted: number, daysRequired: number) {
  return `${Math.min(daysCompleted, daysRequired)} of ${daysRequired} scored days`;
}

function buildIdentityFoundationSummary(
  data: Pick<ForgeLocalData, 'forgeScoreHistory'>,
  milestoneQualification: MilestoneQualification
): ForgeIdentityFoundationSummary {
  const finalizedDailyScores = getFinalizedDailyScoreRecords(data.forgeScoreHistory);
  const finalizedScoredDayCount = finalizedDailyScores.length;
  const highestEarnedMilestone = getHighestEarnedMilestone(finalizedDailyScores);
  const nextMilestoneRequirement = getNextMilestoneRequirement(highestEarnedMilestone);
  const daysRequired = nextMilestoneRequirement.minimumFinalizedScoredDays;
  const progressPercentage = clampPercentage((finalizedScoredDayCount / daysRequired) * 100);
  const currentStage = buildMilestoneStageSummary(
    getMilestoneStageConfig(milestoneQualification.currentActiveMilestone),
    milestoneQualification
  );
  const nextStage = getMilestoneStageConfig(nextMilestoneRequirement.title);

  return {
    currentStage,
    finalizedScoredDayCount,
    daysCompletedTowardNextStage: Math.min(finalizedScoredDayCount, daysRequired),
    daysRequiredForNextStage: daysRequired,
    progressLabel: getProgressLabel(finalizedScoredDayCount, daysRequired),
    progressPercentage,
    nextMilestone: {
      name: nextStage.name,
      requirement: nextStage.requirement,
      progressLabel: getProgressLabel(finalizedScoredDayCount, daysRequired),
      progressPercentage,
      daysCompleted: Math.min(finalizedScoredDayCount, daysRequired),
      daysRequired,
    },
    celebrationEffects: forgeEngineConfig.milestoneCelebrationEffects,
  };
}

function buildMilestoneStages(milestoneQualification: MilestoneQualification) {
  return forgeEngineConfig.milestoneIdentityStages.map((stage) =>
    buildMilestoneStageSummary(stage, milestoneQualification)
  );
}

function getIdentityTitle(
  journeyStatus: ForgeJourneyStatus,
  milestoneQualification: MilestoneQualification
) {
  if (!milestoneQualification.hasEarnedMilestone || !milestoneQualification.hasActiveMilestone) {
    return milestoneQualification.currentActiveMilestone;
  }

  return `${journeyStatus} ${milestoneQualification.currentActiveMilestone}`;
}

function getJourneyStatus(data: ForgeLocalData, date = new Date()): ForgeJourneyStatus {
  const today = getLocalDateKey(date);

  if (isForgePauseActive(data, today)) {
    return 'Paused';
  }

  if (getEvaluatedCommitments(data).length > 0) {
    return 'Active';
  }

  const inactivityDayNumber = getInactivityDayNumber(data.settings.noCommitmentSinceDate, today);

  return inactivityDayNumber >= forgeEngineConfig.inactivityReminderDay ? 'Inactive' : 'Active';
}

function getPromisesKept(data: ForgeLocalData) {
  const historicalPromises = data.progressHistory.filter((record) => record.fullyCompleted).length;
  const activePromises = data.commitments.filter(
    (commitment) => getCommitmentCompletionPercentage(commitment) === 100
  ).length;

  return historicalPromises + activePromises;
}

function getAverageCompletion(data: ForgeLocalData, todayCompletion: number | null) {
  const dailyScores = data.forgeScoreHistory
    .filter((record) => record.kind !== 'inactivity-decay')
    .map(({ score }) => score);

  if (todayCompletion !== null) {
    dailyScores.push(todayCompletion);
  }

  if (dailyScores.length === 0) {
    return 0;
  }

  return clampPercentage(dailyScores.reduce((total, score) => total + score, 0) / dailyScores.length);
}

function getFirstCompletedHistoryByTimeline(
  history: ForgeProgressHistoryRecord[],
  timeline: Timeline
) {
  return [...history]
    .filter((record) => record.timeline === timeline && record.fullyCompleted)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
}

function buildJourneyTimeline(data: ForgeLocalData): ForgeJourneyTimelineEvent[] {
  const events: ForgeJourneyTimelineEvent[] = [];
  const finalizedDailyScores = getFinalizedDailyScoreRecords(data.forgeScoreHistory);
  const firstScoredDay = finalizedDailyScores[0];
  const firstPerfectDay = finalizedDailyScores.find(({ score }) => score === 100);
  const longestStreakRecord = [...data.streakHistory].sort(
    (a, b) =>
      (b.longestStreakDays ?? b.streakDays) - (a.longestStreakDays ?? a.streakDays) ||
      a.date.localeCompare(b.date)
  )[0];

  if (firstScoredDay) {
    events.push({
      id: `first-scored-day-${firstScoredDay.date}`,
      date: firstScoredDay.date,
      title: 'First scored day',
      description: `Forge Score finalized at ${firstScoredDay.score}.`,
      kind: 'first-scored-day',
    });
  }

  if (firstPerfectDay) {
    events.push({
      id: `first-perfect-day-${firstPerfectDay.date}`,
      date: firstPerfectDay.date,
      title: 'First perfect day',
      description: 'A 100% day was finalized.',
      kind: 'first-perfect-day',
    });
  }

  events.push(...getMilestoneEarnedEvents(finalizedDailyScores));

  if (
    longestStreakRecord &&
    (longestStreakRecord.longestStreakDays ?? longestStreakRecord.streakDays) > 0
  ) {
    const longestStreakDays =
      longestStreakRecord.longestStreakDays ?? longestStreakRecord.streakDays;

    events.push({
      id: `longest-streak-${longestStreakDays}-${longestStreakRecord.date}`,
      date: longestStreakRecord.date,
      title: 'Longest streak reached',
      description: `${longestStreakDays} ${longestStreakDays === 1 ? 'day' : 'days'} in a row.`,
      kind: 'longest-streak',
    });
  }

  (['Weekly', 'Monthly', 'Yearly'] as const).forEach((timeline) => {
    const firstCompletedRecord = getFirstCompletedHistoryByTimeline(data.progressHistory, timeline);

    if (!firstCompletedRecord) {
      return;
    }

    events.push({
      id: `${timeline.toLowerCase()}-commitment-completed-${firstCompletedRecord.id}`,
      date: firstCompletedRecord.date,
      title: `${timeline} commitment completed`,
      description: 'A longer commitment cycle was completed.',
      kind: 'period-commitment-completed',
    });
  });

  const seenEventIds = new Set<string>();

  return events
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))
    .filter((event) => {
      if (seenEventIds.has(event.id)) {
        return false;
      }

      seenEventIds.add(event.id);

      return true;
    });
}

export function buildForgeEngineSummary(data: ForgeLocalData, date = new Date()): ForgeEngineSummary {
  const today = getLocalDateKey(date);
  const todayCompletion = calculateDailyCompletionPercentage(getEvaluatedCommitments(data));
  const officialForgeScore = calculateWeightedForgeScore(data.forgeScoreHistory, date);
  const projectedForgeScore = calculateProjectedForgeScore(
    data.forgeScoreHistory,
    todayCompletion,
    date
  );
  const forgeScore = officialForgeScore;
  const { currentStreak, longestStreak } = getLatestStreak(data);
  const highestForgeScore = getHighestScore(data, projectedForgeScore);
  const milestoneQualification = getMilestoneQualification(data);
  const identityFoundation = buildIdentityFoundationSummary(data, milestoneQualification);
  const promisesKept = getPromisesKept(data);
  const averageCompletion = getAverageCompletion(data, todayCompletion);
  const weeklyCommitmentsCompleted = countCompletedHistoryByTimeline(data.progressHistory, 'Weekly');
  const monthlyCommitmentsCompleted = countCompletedHistoryByTimeline(data.progressHistory, 'Monthly');
  const yearlyCommitmentsCompleted = countCompletedHistoryByTimeline(data.progressHistory, 'Yearly');
  const scoreLabel = 'Official';

  return {
    identityTitle: getIdentityTitle(getJourneyStatus(data, date), milestoneQualification),
    forgeScore,
    scoreLabel,
    officialForgeScore,
    projectedForgeScore,
    todayCompletion,
    journeyStatus: getJourneyStatus(data, date),
    currentStreak,
    longestStreak,
    highestForgeScore,
    promisesKept,
    averageCompletion,
    weeklyCommitmentsCompleted,
    monthlyCommitmentsCompleted,
    yearlyCommitmentsCompleted,
    currentActiveMilestone: milestoneQualification.currentActiveMilestone,
    highestMilestoneEarned: milestoneQualification.highestMilestoneEarned,
    hasActiveMilestone: milestoneQualification.hasActiveMilestone,
    hasEarnedMilestone: milestoneQualification.hasEarnedMilestone,
    pauseAllowance: data.settings.pauseAllowance ?? calculatePauseAllowance(data, date),
    scoreDiagnostics: buildForgeScoreDiagnostics(data, date),
    identityFoundation,
    milestoneStages: buildMilestoneStages(milestoneQualification),
    latestScoreIncrease:
      data.settings.latestScoreIncrease?.date === today
        ? data.settings.latestScoreIncrease
        : undefined,
    journeyTimeline: buildJourneyTimeline(data),
    visualProgressPrivacyPromise:
      forgeEngineConfig.visualProgressPrivacyRules.uiPromiseLines.join(' '),
    visualProgressComparisonWindows: forgeEngineConfig.visualProgressComparisonWindows,
    visualProgress: buildVisualProgressSummary(data.visualProgressPhotos),
    evidenceMetrics: [
      {
        label: 'Promises Kept',
        value: String(promisesKept),
        note: 'Commitments completed with consistency.',
      },
      {
        label: 'Average Completion',
        value: `${averageCompletion}%`,
        note: 'Your overall follow-through rate.',
      },
      {
        label: 'Highest Forge Score',
        value: String(highestForgeScore),
        note: 'The strongest score you have earned so far.',
      },
      {
        label: 'Weekly Commitments Completed',
        value: String(weeklyCommitmentsCompleted),
        note: 'Weekly promises finished.',
      },
      {
        label: 'Monthly Commitments Completed',
        value: String(monthlyCommitmentsCompleted),
        note: 'Monthly promises finished.',
      },
      {
        label: 'Yearly Commitments Completed',
        value: String(yearlyCommitmentsCompleted),
        note: 'Yearly promises finished.',
      },
    ],
  };
}

export function applyScoreIncreaseSignal(
  previousData: ForgeLocalData,
  nextData: ForgeLocalData,
  date = new Date()
): ForgeLocalData {
  const previousScore = buildForgeEngineSummary(previousData, date).projectedForgeScore;
  const nextScore = buildForgeEngineSummary(nextData, date).projectedForgeScore;

  if (nextScore <= previousScore) {
    return nextData;
  }

  return {
    ...nextData,
    settings: {
      ...nextData.settings,
      latestScoreIncrease: {
        date: getLocalDateKey(date),
        previousProjectedScore: previousScore,
        nextProjectedScore: nextScore,
        message: 'Another promise kept.',
        createdDate: date.toISOString(),
      },
    },
  };
}
