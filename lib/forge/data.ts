import { getLocalDateKey, getPeriodKey, getPeriodLabel, getRemainingTime } from './calendar';
import {
  FORGE_SCHEMA_VERSION,
  type ForgeCommitment,
  type ForgeLocalData,
  type ForgePauseAllowance,
  type ForgeProgressHistoryRecord,
  type ForgeScoreHistoryRecord,
  type ForgeScoreIncreaseSignal,
  type ForgeStreakHistoryRecord,
  type CommitmentPreferredTime,
  type VisualProgressPhoto,
  type VisualProgressPhotoAngle,
  type VisualProgressPhotoSource,
  type ProgressMode,
  type Status,
  type Timeline,
  type TrackingMethod,
} from './types';

const timelines: Timeline[] = ['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly'];
const statuses: Status[] = ['Completed', 'On Track', 'Building', 'Upcoming'];
const progressModes: ProgressMode[] = ['check', 'quantity'];
const trackingMethods: TrackingMethod[] = ['Complete', 'Quantity', 'Time', 'Nutrition'];
const preferredTimes: CommitmentPreferredTime[] = ['anytime', 'morning', 'afternoon', 'evening'];
const visualProgressPhotoAngles: VisualProgressPhotoAngle[] = ['front', 'side', 'back', 'custom'];
const visualProgressPhotoSources: VisualProgressPhotoSource[] = ['camera', 'photoLibrary'];

export function createEmptyForgeData(date = new Date()): ForgeLocalData {
  const today = getLocalDateKey(date);

  return {
    schemaVersion: FORGE_SCHEMA_VERSION,
    commitments: [],
    goals: [],
    progressHistory: [],
    forgeScoreHistory: [],
    streakHistory: [],
    milestones: [],
    accountabilityPartners: [],
    settings: {
      lastOpenedDate: today,
    },
    forgePauseRecords: [],
    manualPriorityOrder: [],
    visualProgressPhotos: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function getString(value: unknown, fallback: string) {
  return typeof value === 'string' ? value : fallback;
}

function getOptionalString(value: unknown) {
  return typeof value === 'string' ? value : undefined;
}

function getNumber(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function getBoolean(value: unknown, fallback: boolean) {
  return typeof value === 'boolean' ? value : fallback;
}

function getEnumValue<T extends string>(value: unknown, allowedValues: T[], fallback: T) {
  return typeof value === 'string' && allowedValues.includes(value as T) ? (value as T) : fallback;
}

function normalizeCommitment(value: unknown, date: Date): ForgeCommitment | undefined {
  if (!isRecord(value) || typeof value.id !== 'string') {
    return undefined;
  }

  const timeline = getEnumValue(value.timeline, timelines, 'Daily');
  const trackingMethod = getEnumValue(value.trackingMethod, trackingMethods, 'Complete');
  const progressMode = getEnumValue(
    value.progressMode,
    progressModes,
    trackingMethod === 'Complete' ? 'check' : 'quantity'
  );
  const target = Math.max(getNumber(value.target, progressMode === 'check' ? 1 : 0), 1);
  const current = Math.min(Math.max(getNumber(value.current, 0), 0), target);
  const isCompleted = getBoolean(value.isCompleted, current >= target);

  return {
    id: value.id,
    name: getString(value.name, 'Untitled commitment'),
    trackingMethod,
    timeline,
    progressMode,
    current: progressMode === 'check' && isCompleted ? target : current,
    target,
    unit: getString(value.unit, progressMode === 'check' ? 'time' : ''),
    progressLabel: getString(
      value.progressLabel,
      progressMode === 'check' ? 'Today' : 'Current progress'
    ),
    periodLabel: getString(value.periodLabel, getPeriodLabel(timeline)),
    remainingTime: getString(value.remainingTime, getRemainingTime(timeline)),
    status: getEnumValue(value.status, statuses, 'Upcoming'),
    currentPeriodKey: getString(value.currentPeriodKey, getPeriodKey(timeline, date)),
    isCompleted,
    completedAt: getOptionalString(value.completedAt),
    createdDate: getString(value.createdDate, new Date().toISOString()),
    lastUpdatedDate: getString(value.lastUpdatedDate, new Date().toISOString()),
    supportProgressLabel: getOptionalString(value.supportProgressLabel),
    supportProgressCurrent:
      value.supportProgressCurrent === undefined
        ? undefined
        : Math.max(getNumber(value.supportProgressCurrent, 0), 0),
    supportProgressTarget:
      value.supportProgressTarget === undefined
        ? undefined
        : Math.max(getNumber(value.supportProgressTarget, 0), 0),
    supportProgressUnit: getOptionalString(value.supportProgressUnit),
    preferredTime: getEnumValue(value.preferredTime, preferredTimes, 'anytime'),
  };
}

function normalizeHistoryRecord(value: unknown): ForgeProgressHistoryRecord | undefined {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.commitmentId !== 'string') {
    return undefined;
  }

  return {
    id: value.id,
    periodKey: getString(value.periodKey, 'unknown'),
    date: getString(value.date, getLocalDateKey()),
    commitmentId: value.commitmentId,
    timeline: getEnumValue(value.timeline, timelines, 'Daily'),
    target: Math.max(getNumber(value.target, 1), 1),
    amountCompleted: Math.max(getNumber(value.amountCompleted, 0), 0),
    completionPercentage: Math.min(Math.max(getNumber(value.completionPercentage, 0), 0), 100),
    fullyCompleted: getBoolean(value.fullyCompleted, false),
    excludedByForgePause: getBoolean(value.excludedByForgePause, false),
    createdDate: getString(value.createdDate, new Date().toISOString()),
  };
}

function normalizeScoreHistoryRecord(value: unknown): ForgeScoreHistoryRecord | undefined {
  if (!isRecord(value) || typeof value.id !== 'string') {
    return undefined;
  }

  return {
    id: value.id,
    date: getString(value.date, getLocalDateKey()),
    score: Math.min(Math.max(getNumber(value.score, 0), 0), 100),
    kind: value.kind === 'daily' || value.kind === 'inactivity-decay' ? value.kind : 'daily',
    createdDate: getString(value.createdDate, new Date().toISOString()),
  };
}

function normalizeStreakHistoryRecord(value: unknown): ForgeStreakHistoryRecord | undefined {
  if (!isRecord(value) || typeof value.id !== 'string') {
    return undefined;
  }

  const streakDays = Math.max(getNumber(value.streakDays, 0), 0);

  return {
    id: value.id,
    date: getString(value.date, getLocalDateKey()),
    streakDays,
    longestStreakDays:
      value.longestStreakDays === undefined
        ? streakDays
        : Math.max(getNumber(value.longestStreakDays, streakDays), streakDays),
    createdDate: getString(value.createdDate, new Date().toISOString()),
  };
}

function normalizePauseAllowance(value: unknown): ForgePauseAllowance | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  return {
    year: Math.max(getNumber(value.year, new Date().getFullYear()), 0),
    totalUsedDays: Math.max(getNumber(value.totalUsedDays, 0), 0),
    remainingDays: Math.max(getNumber(value.remainingDays, 0), 0),
    activePauseRemainingDays: Math.max(getNumber(value.activePauseRemainingDays, 0), 0),
    maximumConsecutiveDays: Math.max(getNumber(value.maximumConsecutiveDays, 14), 0),
    maximumTotalDaysPerYear: Math.max(getNumber(value.maximumTotalDaysPerYear, 30), 0),
  };
}

function normalizeScoreIncreaseSignal(value: unknown): ForgeScoreIncreaseSignal | undefined {
  if (!isRecord(value) || typeof value.date !== 'string') {
    return undefined;
  }

  return {
    date: value.date,
    previousProjectedScore: Math.min(
      Math.max(getNumber(value.previousProjectedScore, 0), 0),
      100
    ),
    nextProjectedScore: Math.min(Math.max(getNumber(value.nextProjectedScore, 0), 0), 100),
    message: getString(value.message, 'Another promise kept.'),
    createdDate: getString(value.createdDate, new Date().toISOString()),
  };
}

function normalizeVisualProgressPhoto(value: unknown): VisualProgressPhoto | undefined {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.localFileUri !== 'string') {
    return undefined;
  }

  return {
    id: value.id,
    localFileUri: value.localFileUri,
    capturedAt: getString(value.capturedAt, new Date().toISOString()),
    angle: getEnumValue(value.angle, visualProgressPhotoAngles, 'custom'),
    customAngleLabel: getOptionalString(value.customAngleLabel),
    note: getOptionalString(value.note),
    forgeScoreAtCapture: Math.min(
      Math.max(getNumber(value.forgeScoreAtCapture, getNumber(value.linkedForgeScore, 0)), 0),
      100
    ),
    projectedForgeScoreAtCapture:
      value.projectedForgeScoreAtCapture === undefined
        ? undefined
        : Math.min(Math.max(getNumber(value.projectedForgeScoreAtCapture, 0), 0), 100),
    averageCompletionAtCapture: Math.min(
      Math.max(
        getNumber(value.averageCompletionAtCapture, getNumber(value.linkedCompletionAverage, 0)),
        0
      ),
      100
    ),
    milestoneAtCapture: getString(
      value.milestoneAtCapture,
      getString(value.linkedMilestone, 'Building Your Forge')
    ),
    currentStreakAtCapture: Math.max(getNumber(value.currentStreakAtCapture, 0), 0),
    promisesKeptAtCapture: Math.max(getNumber(value.promisesKeptAtCapture, 0), 0),
    source:
      value.source === 'photo-library'
        ? 'photoLibrary'
        : getEnumValue(value.source, visualProgressPhotoSources, 'camera'),
    schemaVersion: Math.max(getNumber(value.schemaVersion, FORGE_SCHEMA_VERSION), 1),
    createdAt: getString(value.createdAt, getString(value.createdDate, new Date().toISOString())),
    updatedAt: getString(value.updatedAt, getString(value.updatedDate, new Date().toISOString())),
    deletedAt: getOptionalString(value.deletedAt),
  };
}

export function normalizeForgeData(value: unknown, date = new Date()): ForgeLocalData {
  const fallback = createEmptyForgeData(date);

  if (!isRecord(value)) {
    return fallback;
  }

  const saved = value as Partial<ForgeLocalData>;
  const seenCommitmentIds = new Set<string>();
  const uniqueCommitments = (Array.isArray(saved.commitments) ? saved.commitments : []).flatMap(
    (commitment) => {
      const normalizedCommitment = normalizeCommitment(commitment, date);

      if (!normalizedCommitment || seenCommitmentIds.has(normalizedCommitment.id)) {
        return [];
      }

      seenCommitmentIds.add(normalizedCommitment.id);

      return [normalizedCommitment];
    }
  );
  const seenHistoryIds = new Set<string>();
  const progressHistory = (
    Array.isArray(saved.progressHistory) ? saved.progressHistory : []
  ).flatMap((record) => {
    const normalizedRecord = normalizeHistoryRecord(record);

    if (!normalizedRecord || seenHistoryIds.has(normalizedRecord.id)) {
      return [];
    }

    seenHistoryIds.add(normalizedRecord.id);

    return [normalizedRecord];
  });
  const seenScoreIds = new Set<string>();
  const forgeScoreHistory = (
    Array.isArray(saved.forgeScoreHistory) ? saved.forgeScoreHistory : []
  ).flatMap((record) => {
    const normalizedRecord = normalizeScoreHistoryRecord(record);

    if (!normalizedRecord || seenScoreIds.has(normalizedRecord.id)) {
      return [];
    }

    seenScoreIds.add(normalizedRecord.id);

    return [normalizedRecord];
  });
  const seenStreakIds = new Set<string>();
  const streakHistory = (
    Array.isArray(saved.streakHistory) ? saved.streakHistory : []
  ).flatMap((record) => {
    const normalizedRecord = normalizeStreakHistoryRecord(record);

    if (!normalizedRecord || seenStreakIds.has(normalizedRecord.id)) {
      return [];
    }

    seenStreakIds.add(normalizedRecord.id);

    return [normalizedRecord];
  });
  const manualPriorityOrder = Array.isArray(saved.manualPriorityOrder)
    ? saved.manualPriorityOrder.filter(
        (id): id is string =>
          typeof id === 'string' && uniqueCommitments.some((commitment) => commitment.id === id)
      )
    : [];
  const seenVisualPhotoIds = new Set<string>();
  const visualProgressPhotos = (
    Array.isArray(saved.visualProgressPhotos) ? saved.visualProgressPhotos : []
  ).flatMap((photo, index) => {
    const normalizedPhoto = normalizeVisualProgressPhoto(photo);

    if (!normalizedPhoto) {
      return [];
    }

    const uniquePhoto =
      seenVisualPhotoIds.has(normalizedPhoto.id)
        ? {
            ...normalizedPhoto,
            id: `${normalizedPhoto.id}-repaired-${index}`,
            updatedAt: new Date().toISOString(),
          }
        : normalizedPhoto;

    seenVisualPhotoIds.add(uniquePhoto.id);

    return [uniquePhoto];
  });

  return {
    ...fallback,
    ...saved,
    schemaVersion: FORGE_SCHEMA_VERSION,
    commitments: uniqueCommitments,
    goals: Array.isArray(saved.goals) ? saved.goals : fallback.goals,
    progressHistory,
    forgeScoreHistory,
    streakHistory,
    milestones: Array.isArray(saved.milestones) ? saved.milestones : fallback.milestones,
    accountabilityPartners: Array.isArray(saved.accountabilityPartners)
      ? saved.accountabilityPartners
      : fallback.accountabilityPartners,
    settings: {
      ...fallback.settings,
      ...(saved.settings ?? {}),
      pauseAllowance: normalizePauseAllowance(saved.settings?.pauseAllowance),
      latestScoreIncrease: normalizeScoreIncreaseSignal(saved.settings?.latestScoreIncrease),
    },
    forgePauseRecords: Array.isArray(saved.forgePauseRecords)
      ? saved.forgePauseRecords
      : fallback.forgePauseRecords,
    manualPriorityOrder,
    visualProgressPhotos,
  };
}
