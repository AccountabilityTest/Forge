export const FORGE_SCHEMA_VERSION = 1;

export type Timeline = 'Once' | 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
export type Status = 'Completed' | 'On Track' | 'Building' | 'Upcoming';
export type ProgressMode = 'check' | 'quantity';
export type TrackingMethod = 'Complete' | 'Quantity' | 'Time' | 'Nutrition';
export type CommitmentPreferredTime = 'anytime' | 'morning' | 'afternoon' | 'evening';
export type ForgeJourneyStatus = 'Active' | 'Paused' | 'Inactive';
export type ForgeScoreHistoryKind = 'daily' | 'inactivity-decay';
export type VisualProgressPhotoAngle = 'front' | 'side' | 'back' | 'custom';
export type VisualProgressPhotoSource = 'camera' | 'photoLibrary';

export type ForgeUser = {
  id: string;
  displayName?: string;
  createdDate: string;
  lastUpdatedDate: string;
};

export type ForgeCommitment = {
  id: string;
  name: string;
  trackingMethod: TrackingMethod;
  timeline: Timeline;
  progressMode: ProgressMode;
  current: number;
  target: number;
  unit: string;
  progressLabel: string;
  periodLabel: string;
  remainingTime: string;
  status: Status;
  currentPeriodKey: string;
  isCompleted: boolean;
  completedAt?: string;
  createdDate: string;
  lastUpdatedDate: string;
  supportProgressLabel?: string;
  supportProgressCurrent?: number;
  supportProgressTarget?: number;
  supportProgressUnit?: string;
  preferredTime?: CommitmentPreferredTime;
};

export type ForgeProgressHistoryRecord = {
  id: string;
  periodKey: string;
  date: string;
  commitmentId: string;
  timeline: Timeline;
  target: number;
  amountCompleted: number;
  completionPercentage: number;
  fullyCompleted: boolean;
  excludedByForgePause: boolean;
  createdDate: string;
};

export type ForgeGoal = {
  id: string;
  title: string;
  createdDate: string;
  lastUpdatedDate: string;
};

export type ForgeScoreHistoryRecord = {
  id: string;
  date: string;
  score: number;
  kind?: ForgeScoreHistoryKind;
  createdDate: string;
};

export type ForgeStreakHistoryRecord = {
  id: string;
  date: string;
  streakDays: number;
  longestStreakDays?: number;
  createdDate: string;
};

export type ForgeMilestone = {
  id: string;
  title: string;
  achievedDate?: string;
  createdDate: string;
};

export type ForgeAccountabilityPartner = {
  id: string;
  displayName: string;
  createdDate: string;
  lastUpdatedDate: string;
};

export type ForgePauseRecord = {
  id: string;
  startDate: string;
  endDate?: string;
  reason?: string;
  createdDate: string;
};

export type ForgePauseAllowance = {
  year: number;
  totalUsedDays: number;
  remainingDays: number;
  activePauseRemainingDays: number;
  maximumConsecutiveDays: number;
  maximumTotalDaysPerYear: number;
};

export type ForgeScoreIncreaseSignal = {
  date: string;
  previousProjectedScore: number;
  nextProjectedScore: number;
  message: string;
  createdDate: string;
};

export type VisualProgressPhoto = {
  id: string;
  localFileUri: string;
  capturedAt: string;
  angle: VisualProgressPhotoAngle;
  customAngleLabel?: string;
  note?: string;
  forgeScoreAtCapture: number;
  projectedForgeScoreAtCapture?: number;
  averageCompletionAtCapture: number;
  milestoneAtCapture: string;
  currentStreakAtCapture: number;
  promisesKeptAtCapture: number;
  source: VisualProgressPhotoSource;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type ForgeSettings = {
  lastOpenedDate: string;
  lastWelcomeDate?: string;
  noCommitmentSinceDate?: string;
  preparedInAppReminderDate?: string;
  preparedPushOfferDate?: string;
  pauseAllowance?: ForgePauseAllowance;
  latestScoreIncrease?: ForgeScoreIncreaseSignal;
};

export type ForgeLocalData = {
  schemaVersion: number;
  user?: ForgeUser;
  commitments: ForgeCommitment[];
  goals: ForgeGoal[];
  progressHistory: ForgeProgressHistoryRecord[];
  forgeScoreHistory: ForgeScoreHistoryRecord[];
  streakHistory: ForgeStreakHistoryRecord[];
  milestones: ForgeMilestone[];
  accountabilityPartners: ForgeAccountabilityPartner[];
  settings: ForgeSettings;
  forgePauseRecords: ForgePauseRecord[];
  manualPriorityOrder: string[];
  visualProgressPhotos: VisualProgressPhoto[];
  lastSyncedAt?: string;
};

export type ForgeLocalDataSnapshot = {
  commitments: ForgeCommitment[];
  progressHistory: ForgeProgressHistoryRecord[];
  manualPriorityOrder: string[];
  settings: ForgeSettings;
};
