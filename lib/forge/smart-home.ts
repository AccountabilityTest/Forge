import { forgeEngineConfig } from './engine-config';
import type { ForgeEngineSummary } from './engine';
import type {
  CommitmentPreferredTime,
  ForgeCommitment,
  ForgeLocalData,
} from './types';

export type SmartHomeTimeBlock = Exclude<CommitmentPreferredTime, 'anytime'>;
export type SmartHomeSectionId =
  | 'morning'
  | 'afternoon'
  | 'evening'
  | 'completedToday';

export type SmartHomeCommitment = {
  commitment: ForgeCommitment;
  sectionId: SmartHomeSectionId;
};

export type SmartHomeSection = {
  id: SmartHomeSectionId;
  title: string;
  commitments: SmartHomeCommitment[];
  completedCount: number;
  totalCount: number;
  completionPercentage: number;
  isComplete: boolean;
  nextIncompleteCommitment?: ForgeCommitment;
  isCurrentTimeBlock?: boolean;
  collapsedByDefault: boolean;
};

export type SmartHomeWidgetSummary = {
  focusNowCommitments: ForgeCommitment[];
  todayCompletion: number;
  nextCommitment?: ForgeCommitment;
  quickProgressTarget?: ForgeCommitment;
  forgeScore: number;
};

export type SmartHomeSummary = {
  currentTimeBlock: SmartHomeTimeBlock;
  sections: SmartHomeSection[];
  widgetSummary: SmartHomeWidgetSummary;
};

type SmartHomeInput = Pick<ForgeLocalData, 'commitments' | 'manualPriorityOrder'> & {
  todayCompletion: number;
  forgeScore: number;
};

function getCommitmentProgress(commitment: ForgeCommitment) {
  if (commitment.progressMode === 'check') {
    return commitment.isCompleted ? commitment.target : commitment.current;
  }

  return commitment.current;
}

function isCommitmentComplete(commitment: ForgeCommitment) {
  if (commitment.progressMode === 'check') {
    return commitment.isCompleted;
  }

  return commitment.isCompleted || getCommitmentProgress(commitment) >= commitment.target;
}

function getCommitmentCompletionPercentage(commitment: ForgeCommitment) {
  if (commitment.progressMode === 'check') {
    return commitment.isCompleted ? 100 : 0;
  }

  if (commitment.target <= 0) {
    return 0;
  }

  return Math.min(Math.max(Math.round((commitment.current / commitment.target) * 100), 0), 100);
}

function isExpectedToday(commitment: ForgeCommitment) {
  return commitment.timeline === 'Daily' || commitment.timeline === 'Once';
}

export function getSmartHomeCurrentTimeBlock(date = new Date()): SmartHomeTimeBlock {
  const hour = date.getHours();
  const { morning, afternoon } = forgeEngineConfig.smartHome.timeWindows;

  if (hour >= morning.startHour && hour <= morning.endHour) {
    return 'morning';
  }

  if (hour >= afternoon.startHour && hour <= afternoon.endHour) {
    return 'afternoon';
  }

  return 'evening';
}

function getPreferredTime(commitment: ForgeCommitment): CommitmentPreferredTime {
  return commitment.preferredTime ?? 'anytime';
}

function sortCommitments(commitments: ForgeCommitment[], manualPriorityOrder: string[]) {
  return [...commitments].sort((a, b) => {
    const aIndex = manualPriorityOrder.indexOf(a.id);
    const bIndex = manualPriorityOrder.indexOf(b.id);
    const safeAIndex = aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex;
    const safeBIndex = bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex;

    if (safeAIndex !== safeBIndex) {
      return safeAIndex - safeBIndex;
    }

    return a.createdDate.localeCompare(b.createdDate);
  });
}

function pushSection(
  sections: SmartHomeSection[],
  section: Omit<
    SmartHomeSection,
    | 'commitments'
    | 'completedCount'
    | 'totalCount'
    | 'completionPercentage'
    | 'isComplete'
    | 'nextIncompleteCommitment'
  >,
  commitments: ForgeCommitment[],
  options: { includeWhenEmpty?: boolean } = {}
) {
  if (commitments.length === 0 && options.includeWhenEmpty !== true) {
    return;
  }

  sections.push({
    ...section,
    completedCount: commitments.filter(isCommitmentComplete).length,
    totalCount: commitments.length,
    completionPercentage:
      commitments.length === 0
        ? 0
        : Math.round(
            commitments.reduce(
              (total, commitment) => total + getCommitmentCompletionPercentage(commitment),
              0
            ) / commitments.length
          ),
    isComplete: commitments.length > 0 && commitments.every(isCommitmentComplete),
    nextIncompleteCommitment: commitments.find((commitment) => !isCommitmentComplete(commitment)),
    commitments: commitments.map((commitment) => ({
      commitment,
      sectionId: section.id,
    })),
  });
}

export function buildSmartHomeSummary(
  input: SmartHomeInput,
  date = new Date()
): SmartHomeSummary {
  const currentTimeBlock = getSmartHomeCurrentTimeBlock(date);
  const ownedIds = new Set<string>();
  const takeOwned = (commitments: ForgeCommitment[]) =>
    commitments.filter((commitment) => {
      if (ownedIds.has(commitment.id)) {
        return false;
      }

      ownedIds.add(commitment.id);

      return true;
    });
  const completedToday = takeOwned(
    sortCommitments(
      input.commitments.filter(
        (commitment) => isExpectedToday(commitment) && isCommitmentComplete(commitment)
      ),
      input.manualPriorityOrder
    )
  );
  const isOwnedByTimeBlock = (
    commitment: ForgeCommitment,
    timeBlock: SmartHomeTimeBlock
  ) => {
    const preferredTime = getPreferredTime(commitment);

    return (
      preferredTime === timeBlock ||
      (preferredTime === 'anytime' && currentTimeBlock === timeBlock)
    );
  };
  const morning = takeOwned(
    sortCommitments(
      input.commitments.filter((commitment) => isOwnedByTimeBlock(commitment, 'morning')),
      input.manualPriorityOrder
    )
  );
  const afternoon = takeOwned(
    sortCommitments(
      input.commitments.filter((commitment) => isOwnedByTimeBlock(commitment, 'afternoon')),
      input.manualPriorityOrder
    )
  );
  const evening = takeOwned(
    sortCommitments(
      input.commitments.filter((commitment) => isOwnedByTimeBlock(commitment, 'evening')),
      input.manualPriorityOrder
    )
  );
  const sections: SmartHomeSection[] = [];

  pushSection(sections, {
    id: 'morning',
    title: 'Morning',
    isCurrentTimeBlock: currentTimeBlock === 'morning',
    collapsedByDefault: currentTimeBlock !== 'morning',
  }, morning, { includeWhenEmpty: true });
  pushSection(sections, {
    id: 'afternoon',
    title: 'Afternoon',
    isCurrentTimeBlock: currentTimeBlock === 'afternoon',
    collapsedByDefault: currentTimeBlock !== 'afternoon',
  }, afternoon, { includeWhenEmpty: true });
  pushSection(sections, {
    id: 'evening',
    title: 'Evening',
    isCurrentTimeBlock: currentTimeBlock === 'evening',
    collapsedByDefault: currentTimeBlock !== 'evening',
  }, evening, { includeWhenEmpty: true });
  pushSection(sections, {
    id: 'completedToday',
    title: 'Completed Today',
    collapsedByDefault: true,
  }, completedToday);

  return {
    currentTimeBlock,
    sections,
    widgetSummary: {
      focusNowCommitments: [],
      todayCompletion: input.todayCompletion,
      nextCommitment: morning[0] ?? afternoon[0] ?? evening[0],
      quickProgressTarget: [...morning, ...afternoon, ...evening].find(
        (commitment) => commitment.progressMode === 'quantity'
      ),
      forgeScore: input.forgeScore,
    },
  };
}

export function buildSmartHomeSummaryFromForgeData(
  data: ForgeLocalData,
  engineSummary: Pick<ForgeEngineSummary, 'todayCompletion' | 'officialForgeScore'>,
  date = new Date()
) {
  return buildSmartHomeSummary(
    {
      commitments: data.commitments,
      manualPriorityOrder: data.manualPriorityOrder,
      todayCompletion: engineSummary.todayCompletion ?? 0,
      forgeScore: engineSummary.officialForgeScore,
    },
    date
  );
}
