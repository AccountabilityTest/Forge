import { getLocalDateKey, getPeriodKey } from './calendar';
import type { ForgeCommitment, ForgeLocalData, ForgeProgressHistoryRecord } from './types';

function getCommitmentCompletionPercentage(commitment: ForgeCommitment) {
  if (commitment.target <= 0) {
    return 0;
  }

  return Math.round(Math.min(commitment.current / commitment.target, 1) * 100);
}

function buildHistoryRecord(
  commitment: ForgeCommitment,
  periodKey: string,
  date: string,
  createdDate: string
): ForgeProgressHistoryRecord {
  const amountCompleted =
    commitment.progressMode === 'check' && commitment.isCompleted
      ? commitment.target
      : commitment.current;

  return {
    id: `${commitment.id}-${periodKey}`,
    periodKey,
    date,
    commitmentId: commitment.id,
    timeline: commitment.timeline,
    target: commitment.target,
    amountCompleted,
    completionPercentage: getCommitmentCompletionPercentage({
      ...commitment,
      current: amountCompleted,
    }),
    fullyCompleted: commitment.isCompleted || amountCompleted >= commitment.target,
    excludedByForgePause: false,
    createdDate,
  };
}

function hasHistoryRecord(history: ForgeProgressHistoryRecord[], recordId: string) {
  return history.some(({ id }) => id === recordId);
}

function resetCommitmentForPeriod(
  commitment: ForgeCommitment,
  nextPeriodKey: string,
  lastUpdatedDate: string
) {
  return {
    ...commitment,
    current: 0,
    currentPeriodKey: nextPeriodKey,
    isCompleted: false,
    completedAt: undefined,
    lastUpdatedDate,
    supportProgressCurrent:
      commitment.supportProgressCurrent === undefined ? undefined : 0,
  };
}

export function applyRollover(data: ForgeLocalData, date = new Date()): ForgeLocalData {
  const today = getLocalDateKey(date);
  const now = date.toISOString();
  const nextHistory = [...data.progressHistory];
  const nextCommitments: ForgeCommitment[] = [];
  let changed = data.settings.lastOpenedDate !== today;

  data.commitments.forEach((commitment) => {
    if (commitment.timeline === 'Once' && commitment.isCompleted) {
      const completedDate = commitment.completedAt
        ? getLocalDateKey(new Date(commitment.completedAt))
        : today;

      if (completedDate >= today) {
        nextCommitments.push(commitment);
        return;
      }

      const record = buildHistoryRecord(
        commitment,
        commitment.currentPeriodKey || getPeriodKey(commitment.timeline, date),
        completedDate,
        now
      );

      if (!hasHistoryRecord(nextHistory, record.id)) {
        nextHistory.push(record);
      }

      changed = true;
      return;
    }

    const nextPeriodKey = getPeriodKey(commitment.timeline, date);
    const currentPeriodKey = commitment.currentPeriodKey || nextPeriodKey;

    if (currentPeriodKey !== nextPeriodKey) {
      const record = buildHistoryRecord(commitment, currentPeriodKey, today, now);

      if (!hasHistoryRecord(nextHistory, record.id)) {
        nextHistory.push(record);
      }

      nextCommitments.push(resetCommitmentForPeriod(commitment, nextPeriodKey, now));
      changed = true;
      return;
    }

    nextCommitments.push(commitment);
  });

  const nextManualPriorityOrder = data.manualPriorityOrder.filter((id) =>
    nextCommitments.some((commitment) => commitment.id === id)
  );

  if (
    !changed &&
    nextCommitments.length === data.commitments.length &&
    nextHistory.length === data.progressHistory.length &&
    nextManualPriorityOrder.length === data.manualPriorityOrder.length
  ) {
    return data;
  }

  return {
    ...data,
    commitments: nextCommitments,
    progressHistory: nextHistory,
    manualPriorityOrder: nextManualPriorityOrder,
    settings: {
      ...data.settings,
      lastOpenedDate: today,
    },
  };
}
