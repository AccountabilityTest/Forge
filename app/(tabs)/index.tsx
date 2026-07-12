import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getLocalDateKey, getPeriodKey, getPeriodLabel, getRemainingTime } from '@/lib/forge/calendar';
import { createEmptyForgeData } from '@/lib/forge/data';
import { applyScoreIncreaseSignal, buildForgeEngineSummary } from '@/lib/forge/engine';
import { loadForgeData, saveForgeData } from '@/lib/forge/storage';
import type {
  ForgeCommitment as Commitment,
  ForgeLocalData,
  Timeline,
  TrackingMethod,
} from '@/lib/forge/types';

const PRIMARY_ORANGE = '#E85D04';
const HIGHLIGHT_ORANGE = '#FF7A1A';
const hasPartner = false;

type HomeSection = 'focus' | 'needsAttention' | 'onTrack' | 'completedToday';

type Shortcut = {
  name: string;
  trackingMethod: TrackingMethod;
  unit: string;
};

const commitmentShortcuts: Shortcut[] = [
  { name: 'Workout', trackingMethod: 'Complete', unit: '' },
  { name: 'Read', trackingMethod: 'Quantity', unit: 'pages' },
  { name: 'Drink Water', trackingMethod: 'Quantity', unit: 'oz' },
  { name: 'Walk', trackingMethod: 'Quantity', unit: 'steps' },
  { name: 'Journal', trackingMethod: 'Complete', unit: '' },
  { name: 'Meditate', trackingMethod: 'Time', unit: 'minutes' },
  { name: 'Pray', trackingMethod: 'Complete', unit: '' },
  { name: 'Study', trackingMethod: 'Time', unit: 'minutes' },
  { name: 'Sleep', trackingMethod: 'Time', unit: 'hours' },
  { name: 'Nutrition', trackingMethod: 'Nutrition', unit: 'grams' },
  { name: 'Create Your Own', trackingMethod: 'Complete', unit: '' },
];

const trackingMethods: TrackingMethod[] = ['Complete', 'Quantity', 'Time', 'Nutrition'];
const timelines: Timeline[] = ['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly'];
const commonUnits = [
  'pages',
  'books',
  'oz',
  'glasses',
  'miles',
  'steps',
  'dollars',
  'workouts',
  'minutes',
  'hours',
  'grams',
];

export default function HomeScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const isDark = colorScheme === 'dark';
  const [forgeData, setForgeData] = useState<ForgeLocalData>(() => createEmptyForgeData());
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [isOnTrackOpen, setIsOnTrackOpen] = useState(false);
  const [isCompletedOpen, setIsCompletedOpen] = useState(false);
  const [progressModalCommitmentId, setProgressModalCommitmentId] = useState<string | null>(null);
  const [progressInput, setProgressInput] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCommitmentId, setEditingCommitmentId] = useState<string | null>(null);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [expandedCommitmentIds, setExpandedCommitmentIds] = useState<string[]>([]);
  const [draftName, setDraftName] = useState('');
  const [draftTrackingMethod, setDraftTrackingMethod] = useState<TrackingMethod>('Complete');
  const [draftTimeline, setDraftTimeline] = useState<Timeline>('Daily');
  const [draftTarget, setDraftTarget] = useState('');
  const [draftUnit, setDraftUnit] = useState('');

  const cardColor = isDark ? '#211F1D' : '#FFFFFF';
  const borderColor = isDark ? '#393532' : '#EEE8E3';
  const quietTrackColor = isDark ? '#403A36' : '#F1EAE5';
  const commitments = forgeData.commitments;
  const focusOrder = forgeData.manualPriorityOrder;
  const engineSummary = buildForgeEngineSummary(forgeData);

  function getCommitmentProgress(commitment: Commitment) {
    if (commitment.progressMode === 'check') {
      return commitment.isCompleted ? commitment.target : commitment.current;
    }

    return commitment.current;
  }

  function getCommitmentPercent(commitment: Commitment) {
    return Math.min(getCommitmentProgress(commitment) / commitment.target, 1) * 100;
  }

  function isCommitmentComplete(commitment: Commitment) {
    if (commitment.progressMode === 'check') {
      return commitment.isCompleted;
    }

    return commitment.isCompleted || getCommitmentProgress(commitment) >= commitment.target;
  }

  function isExpectedToday(commitment: Commitment) {
    return commitment.timeline === 'Daily' || commitment.timeline === 'Once';
  }

  function getDaysRemainingInWeek() {
    const day = new Date().getDay();

    return Math.max(7 - day, 1);
  }

  function isBehindExpectedPace(commitment: Commitment) {
    if (isCommitmentComplete(commitment)) {
      return false;
    }

    const progress = getCommitmentProgress(commitment);

    if (commitment.timeline === 'Weekly') {
      return commitment.target - progress > getDaysRemainingInWeek();
    }

    if (commitment.timeline === 'Monthly') {
      const today = new Date();
      const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      const expectedProgress = commitment.target * (today.getDate() / daysInMonth);

      return expectedProgress - progress > commitment.target * 0.15;
    }

    if (commitment.timeline === 'Yearly') {
      const today = new Date();
      const startOfYear = new Date(today.getFullYear(), 0, 1);
      const endOfYear = new Date(today.getFullYear() + 1, 0, 1);
      const elapsed = today.getTime() - startOfYear.getTime();
      const duration = endOfYear.getTime() - startOfYear.getTime();
      const expectedProgress = commitment.target * (elapsed / duration);

      return expectedProgress - progress > commitment.target * 0.12;
    }

    return false;
  }

  function getCommitmentSection(commitment: Commitment): HomeSection {
    if (isExpectedToday(commitment) && isCommitmentComplete(commitment)) {
      return 'completedToday';
    }

    if (isExpectedToday(commitment) || focusOrder.includes(commitment.id)) {
      return 'focus';
    }

    if (isBehindExpectedPace(commitment)) {
      return 'needsAttention';
    }

    return 'onTrack';
  }

  function sortByFocusOrder(sectionCommitments: Commitment[]) {
    return [...sectionCommitments].sort((a, b) => {
      const aIndex = focusOrder.indexOf(a.id);
      const bIndex = focusOrder.indexOf(b.id);
      const safeAIndex = aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex;
      const safeBIndex = bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex;

      return safeAIndex - safeBIndex;
    });
  }

  const todayTrackedCommitments = commitments.filter(({ timeline }) =>
    timeline === 'Daily' || timeline === 'Once'
  );
  const focusCommitments = sortByFocusOrder(
    commitments.filter((commitment) => getCommitmentSection(commitment) === 'focus')
  );
  const needsAttentionCommitments = commitments.filter(
    (commitment) => getCommitmentSection(commitment) === 'needsAttention'
  );
  const onTrackCommitments = commitments.filter(
    (commitment) => getCommitmentSection(commitment) === 'onTrack'
  );
  const completedTodayCommitments = commitments.filter(
    (commitment) => getCommitmentSection(commitment) === 'completedToday'
  );
  const todayProgress = engineSummary.todayCompletion ?? 0;
  const isDayComplete =
    todayTrackedCommitments.length > 0 &&
    completedTodayCommitments.length === todayTrackedCommitments.length;
  const progressModalCommitment = progressModalCommitmentId
    ? commitments.find(({ id }) => id === progressModalCommitmentId)
    : undefined;
  const isEditingCommitment = editingCommitmentId !== null;
  const welcomeCommitments = [
    ...needsAttentionCommitments,
    ...focusCommitments.filter((commitment) => !isCommitmentComplete(commitment)),
  ].slice(0, 3);

  useEffect(() => {
    let isMounted = true;

    loadForgeData()
      .then((savedData) => {
        if (!isMounted) {
          return;
        }

        setForgeData(savedData);
        setIsWelcomeOpen(savedData.settings.lastWelcomeDate !== getLocalDateKey());
        setIsDataLoaded(true);
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }

        setIsWelcomeOpen(true);
        setIsDataLoaded(true);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isDataLoaded) {
      return;
    }

    saveForgeData(forgeData).catch(() => {
      Alert.alert('Forge could not save your latest changes locally.');
    });
  }, [forgeData, isDataLoaded]);

  function getWelcomeGreeting() {
    const hour = new Date().getHours();

    if (hour < 12) {
      return 'Good morning.';
    }

    if (hour < 17) {
      return 'Good afternoon.';
    }

    return 'Good evening.';
  }

  function formatDays(value: number) {
    return `${value} ${value === 1 ? 'day' : 'days'}`;
  }

  function closeWelcome() {
    setForgeData((currentData) => ({
      ...currentData,
      settings: {
        ...currentData.settings,
        lastWelcomeDate: getLocalDateKey(),
      },
    }));
    setIsWelcomeOpen(false);
  }

  function updateCommitment(commitmentId: string, updater: (commitment: Commitment) => Commitment) {
    setForgeData((currentData) => {
      const nextData = {
        ...currentData,
        commitments: currentData.commitments.map((commitment) =>
          commitment.id === commitmentId ? updater(commitment) : commitment
        ),
      };

      return applyScoreIncreaseSignal(currentData, nextData);
    });
  }

  function toggleDailyCommitment(commitmentId: string) {
    updateCommitment(commitmentId, (commitment) => {
      const isNowComplete = !commitment.isCompleted;

      return {
        ...commitment,
        current: isNowComplete ? commitment.target : 0,
        isCompleted: isNowComplete,
        completedAt: isNowComplete ? new Date().toISOString() : undefined,
        lastUpdatedDate: new Date().toISOString(),
      };
    });
  }

  function openProgressModal(commitmentId: string) {
    setProgressModalCommitmentId(commitmentId);
    setProgressInput('');
  }

  function toggleCommitmentExpanded(commitmentId: string) {
    setExpandedCommitmentIds((currentIds) =>
      currentIds.includes(commitmentId)
        ? currentIds.filter((id) => id !== commitmentId)
        : [...currentIds, commitmentId]
    );
  }

  function moveFocusCommitment(commitmentId: string, direction: 'up' | 'down') {
    setForgeData((currentData) => {
      const currentOrder = currentData.manualPriorityOrder;
      const orderedIds = focusCommitments.map(({ id }) => id);
      const currentIndex = orderedIds.indexOf(commitmentId);

      if (currentIndex === -1) {
        return currentData;
      }

      const nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

      if (nextIndex < 0 || nextIndex >= orderedIds.length) {
        return currentData;
      }

      const nextOrderedIds = [...orderedIds];
      const movedId = nextOrderedIds[currentIndex];
      nextOrderedIds[currentIndex] = nextOrderedIds[nextIndex];
      nextOrderedIds[nextIndex] = movedId;
      const nonFocusIds = currentOrder.filter((id) => !nextOrderedIds.includes(id));

      return {
        ...currentData,
        manualPriorityOrder: [...nextOrderedIds, ...nonFocusIds],
      };
    });
  }

  function closeProgressModal() {
    setProgressModalCommitmentId(null);
    setProgressInput('');
  }

  function submitProgressAmount() {
    if (!progressModalCommitment) {
      return;
    }

    const amount = Number(progressInput);

    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Enter a progress amount to add.');
      return;
    }

    increaseCommitmentProgress(progressModalCommitment.id, amount);
    closeProgressModal();
  }

  function increaseCommitmentProgress(commitmentId: string, amount: number) {
    const commitment = commitments.find(({ id }) => id === commitmentId);

    if (!commitment) {
      return;
    }

    if (
      commitment.supportProgressTarget !== undefined &&
      commitment.supportProgressLabel !== undefined &&
      commitment.supportProgressUnit !== undefined
    ) {
      const supportProgressTarget = commitment.supportProgressTarget;
      const currentSubProgress = commitment.supportProgressCurrent ?? 0;
      const nextSubProgress = currentSubProgress + amount;
      const completedUnits = Math.floor(nextSubProgress / supportProgressTarget);
      const rolledOverSubProgress = nextSubProgress % supportProgressTarget;

      updateCommitment(commitmentId, (currentCommitment) => {
        const nextMainProgress =
          completedUnits > 0
            ? Math.min(
                currentCommitment.current + completedUnits * supportProgressTarget,
                currentCommitment.target
              )
            : currentCommitment.current;
        const nextSupportProgress =
          completedUnits > 0 && currentCommitment.current < currentCommitment.target
            ? rolledOverSubProgress
            : Math.min(nextSubProgress, supportProgressTarget);

        return {
          ...currentCommitment,
          current: nextMainProgress,
          supportProgressCurrent: nextSupportProgress,
          isCompleted: nextMainProgress >= currentCommitment.target,
          completedAt:
            nextMainProgress >= currentCommitment.target
              ? new Date().toISOString()
              : currentCommitment.completedAt,
          lastUpdatedDate: new Date().toISOString(),
        };
      });

      return;
    }

    updateCommitment(commitmentId, (currentCommitment) => {
      const nextProgress = Math.min(currentCommitment.current + amount, currentCommitment.target);

      return {
        ...currentCommitment,
        current: nextProgress,
        isCompleted: nextProgress >= currentCommitment.target,
        completedAt:
          nextProgress >= currentCommitment.target
            ? new Date().toISOString()
            : currentCommitment.completedAt,
        lastUpdatedDate: new Date().toISOString(),
      };
    });
  }

  function resetCreateForm() {
    setDraftName('');
    setDraftTrackingMethod('Complete');
    setDraftTimeline('Daily');
    setDraftTarget('');
    setDraftUnit('');
  }

  function openCreateModal() {
    resetCreateForm();
    setEditingCommitmentId(null);
    setIsCreateOpen(true);
  }

  function closeCreateModal() {
    setIsCreateOpen(false);
    setEditingCommitmentId(null);
    resetCreateForm();
  }

  function getTrackingMethod(commitment: Commitment): TrackingMethod {
    if (commitment.trackingMethod) {
      return commitment.trackingMethod;
    }

    if (commitment.progressMode === 'check') {
      return 'Complete';
    }

    if (commitment.progressLabel === 'Time progress') {
      return 'Time';
    }

    if (commitment.progressLabel === 'Nutrition progress') {
      return 'Nutrition';
    }

    return 'Quantity';
  }

  function openEditModal(commitment: Commitment) {
    setEditingCommitmentId(commitment.id);
    setDraftName(commitment.name);
    setDraftTrackingMethod(getTrackingMethod(commitment));
    setDraftTimeline(commitment.timeline);
    setDraftTarget(commitment.progressMode === 'quantity' ? String(commitment.target) : '');
    setDraftUnit(commitment.progressMode === 'quantity' ? commitment.unit : '');
    setIsCreateOpen(true);
  }

  function selectShortcut(shortcut: Shortcut) {
    setDraftName(shortcut.name === 'Create Your Own' ? '' : shortcut.name);
    setDraftTrackingMethod(shortcut.trackingMethod);
    setDraftTarget(shortcut.trackingMethod === 'Complete' ? '' : '');
    setDraftUnit(shortcut.unit);
  }

  function selectTrackingMethod(method: TrackingMethod) {
    setDraftTrackingMethod(method);

    if (method === 'Complete') {
      setDraftTarget('');
      setDraftUnit('');
    }
  }

  function getProgressLabel(method: TrackingMethod) {
    switch (method) {
      case 'Time':
        return 'Time progress';
      case 'Nutrition':
        return 'Nutrition progress';
      case 'Quantity':
        return 'Current progress';
      case 'Complete':
        return 'Today';
    }
  }

  function saveCommitment() {
    const name = draftName.trim();
    const unit = draftUnit.trim();
    const target = Number(draftTarget);
    const requiresTarget = draftTrackingMethod !== 'Complete';

    if (!name) {
      Alert.alert('Add a commitment name.');
      return;
    }

    if (requiresTarget && (!Number.isFinite(target) || target <= 0 || !unit)) {
      Alert.alert('Add a target number and unit.');
      return;
    }

    if (editingCommitmentId) {
      const existingCommitment = commitments.find(({ id }) => id === editingCommitmentId);

      if (!existingCommitment) {
        closeCreateModal();
        return;
      }

      const updatedCommitment: Commitment = {
        ...existingCommitment,
        name,
        trackingMethod: draftTrackingMethod,
        timeline: draftTimeline,
        progressMode: draftTrackingMethod === 'Complete' ? 'check' : 'quantity',
        target: requiresTarget ? target : 1,
        unit: requiresTarget ? unit : 'time',
        progressLabel: getProgressLabel(draftTrackingMethod),
        periodLabel: getPeriodLabel(draftTimeline),
        remainingTime: getRemainingTime(draftTimeline),
        currentPeriodKey: getPeriodKey(draftTimeline),
        lastUpdatedDate: new Date().toISOString(),
      };
      const progressIsCompatible =
        existingCommitment.progressMode === updatedCommitment.progressMode &&
        (updatedCommitment.progressMode === 'check' ||
          (existingCommitment.target === updatedCommitment.target &&
            existingCommitment.unit === updatedCommitment.unit));
      const existingProgress =
        existingCommitment.progressMode === 'check'
          ? existingCommitment.isCompleted
            ? existingCommitment.target
            : 0
          : getCommitmentProgress(existingCommitment);
      const existingSupportProgress = existingCommitment.supportProgressCurrent ?? 0;
      const hasProgressToReset = existingProgress > 0 || existingSupportProgress > 0;

      if (!progressIsCompatible && hasProgressToReset) {
        Alert.alert(
          'Reset progress?',
          'This edit changes how progress is tracked. Save and reset this commitment’s progress?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Save and Reset',
              style: 'destructive',
              onPress: () => applyCommitmentUpdate(updatedCommitment, true),
            },
          ]
        );
        return;
      }

      applyCommitmentUpdate(updatedCommitment, !progressIsCompatible);
      return;
    }

    const newCommitment: Commitment = {
      id: `custom-${Date.now()}`,
      name,
      trackingMethod: draftTrackingMethod,
      timeline: draftTimeline,
      progressMode: draftTrackingMethod === 'Complete' ? 'check' : 'quantity',
      current: 0,
      target: requiresTarget ? target : 1,
      unit: requiresTarget ? unit : 'time',
      progressLabel: getProgressLabel(draftTrackingMethod),
      periodLabel: getPeriodLabel(draftTimeline),
      remainingTime: getRemainingTime(draftTimeline),
      status: 'Upcoming',
      currentPeriodKey: getPeriodKey(draftTimeline),
      isCompleted: false,
      createdDate: new Date().toISOString(),
      lastUpdatedDate: new Date().toISOString(),
    };

    setForgeData((currentData) => ({
      ...currentData,
      commitments: [...currentData.commitments, newCommitment],
      manualPriorityOrder:
        newCommitment.timeline === 'Daily' || newCommitment.timeline === 'Once'
          ? [...currentData.manualPriorityOrder, newCommitment.id]
          : currentData.manualPriorityOrder,
    }));
    closeCreateModal();
  }

  function applyCommitmentUpdate(updatedCommitment: Commitment, shouldResetProgress: boolean) {
    setForgeData((currentData) => {
      const isExpected = updatedCommitment.timeline === 'Daily' || updatedCommitment.timeline === 'Once';
      const nextCommitments = currentData.commitments.map((commitment) =>
        commitment.id === updatedCommitment.id
          ? {
              ...updatedCommitment,
              current: shouldResetProgress
                ? 0
                : updatedCommitment.progressMode === 'check'
                  ? commitment.current
                  : Math.min(commitment.current, updatedCommitment.target),
              isCompleted: shouldResetProgress ? false : commitment.isCompleted,
              completedAt: shouldResetProgress ? undefined : commitment.completedAt,
              supportProgressCurrent: shouldResetProgress
                ? undefined
                : updatedCommitment.supportProgressCurrent,
            }
          : commitment
      );

      if (isExpected && !currentData.manualPriorityOrder.includes(updatedCommitment.id)) {
        return {
          ...currentData,
          commitments: nextCommitments,
          manualPriorityOrder: [...currentData.manualPriorityOrder, updatedCommitment.id],
        };
      }

      if (!isExpected) {
        return {
          ...currentData,
          commitments: nextCommitments,
          manualPriorityOrder: currentData.manualPriorityOrder.filter(
            (id) => id !== updatedCommitment.id
          ),
        };
      }

      return {
        ...currentData,
        commitments: nextCommitments,
      };
    });
    closeCreateModal();
  }

  function getProgressInputUnit(commitment: Commitment) {
    return commitment.supportProgressUnit ?? commitment.unit;
  }

  function formatAmount(value: number, unit: string) {
    if (unit.toLowerCase().includes('dollar')) {
      return `$${value.toLocaleString()}`;
    }

    return `${value.toLocaleString()} ${getDisplayUnit(unit, value)}`;
  }

  function getDisplayUnit(unit: string, value: number) {
    const trimmedUnit = unit.trim();
    const lowerUnit = trimmedUnit.toLowerCase();

    if (lowerUnit === 'oz') {
      return trimmedUnit;
    }

    const singularUnits: Record<string, string> = {
      pages: 'page',
      books: 'book',
      glasses: 'glass',
      miles: 'mile',
      steps: 'step',
      dollars: 'dollar',
      workouts: 'workout',
      minutes: 'minute',
      hours: 'hour',
      grams: 'gram',
      sessions: 'session',
      reflections: 'reflection',
    };

    if (Math.abs(value) === 1 && singularUnits[lowerUnit]) {
      return singularUnits[lowerUnit];
    }

    return trimmedUnit;
  }

  function formatRemaining(value: number, unit: string) {
    if (unit.toLowerCase().includes('dollar')) {
      return `$${value.toLocaleString()} left`;
    }

    return `${value.toLocaleString()} ${getDisplayUnit(unit, value)} left`;
  }

  function getProgressDisplay(commitment: Commitment, currentProgress: number) {
    const remaining = Math.max(commitment.target - currentProgress, 0);
    const visibleProgress = Math.min(currentProgress, commitment.target);
    const progressText = `${formatAmount(visibleProgress, commitment.unit)} / ${formatAmount(
      commitment.target,
      commitment.unit
    )} • ${formatRemaining(remaining, commitment.unit)}`;

    return remaining === 0 ? `${progressText} • Completed` : progressText;
  }

  function getSupportingProgressDisplay(commitment: Commitment, supportingProgress?: number) {
    if (
      supportingProgress === undefined ||
      commitment.supportProgressTarget === undefined ||
      commitment.supportProgressUnit === undefined
    ) {
      return undefined;
    }

    return `${formatAmount(supportingProgress, commitment.supportProgressUnit)} of ${formatAmount(
      commitment.supportProgressTarget,
      commitment.supportProgressUnit
    )}`;
  }

  function renderCommitmentCard(commitment: Commitment, section: HomeSection, index = 0) {
    const currentProgress = getCommitmentProgress(commitment);
    const isComplete = isCommitmentComplete(commitment);
    const supportingProgress =
      commitment.supportProgressCurrent !== undefined
        ? commitment.supportProgressCurrent
        : undefined;

    return (
      <CommitmentCard
        key={`${section}-${commitment.id}`}
        commitment={commitment}
        currentProgress={currentProgress}
        homeSection={section}
        isComplete={isComplete}
        isExpanded={expandedCommitmentIds.includes(commitment.id)}
        progressPercent={getCommitmentPercent(commitment)}
        progressDisplay={getProgressDisplay(commitment, currentProgress)}
        supportingProgress={supportingProgress}
        supportingProgressDisplay={getSupportingProgressDisplay(commitment, supportingProgress)}
        cardColor={cardColor}
        borderColor={borderColor}
        canMoveDown={section === 'focus' && index < focusCommitments.length - 1}
        canMoveUp={section === 'focus' && index > 0}
        trackColor={quietTrackColor}
        onAddProgress={() => openProgressModal(commitment.id)}
        onEdit={() => openEditModal(commitment)}
        onMoveDown={() => moveFocusCommitment(commitment.id, 'down')}
        onMoveUp={() => moveFocusCommitment(commitment.id, 'up')}
        onToggleDaily={() => toggleDailyCommitment(commitment.id)}
        onToggleExpanded={() => toggleCommitmentExpanded(commitment.id)}
      />
    );
  }

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic">
        <View style={styles.header}>
          <ThemedText style={styles.subheading}>
            <ThemedText style={styles.brand}>FORGE</ThemedText>
            {' the person you are meant to become.'}
          </ThemedText>
        </View>

        <View style={[styles.progressCard, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.progressHeading}>
            <View>
              <ThemedText style={styles.progressEyebrow}>YOUR PROGRESS</ThemedText>
              <ThemedText style={styles.progressTitle}>
                {isDayComplete ? 'Steady and complete' : 'Building Momentum'}
              </ThemedText>
            </View>
            <ThemedText style={styles.progressPercent}>{todayProgress}%</ThemedText>
          </View>
          <ProgressBar progress={todayProgress} trackColor={quietTrackColor} />
          <View style={styles.statsRow}>
            <ProgressStat label="Today’s Progress" value={`${todayProgress}%`} />
            <ProgressStat
              label="Official Forge Score"
              value={String(engineSummary.officialForgeScore)}
            />
            <ProgressStat label="Current Streak" value={formatDays(engineSummary.currentStreak)} />
          </View>
        </View>

        {isDayComplete && (
          <View
            style={[
              styles.completionCard,
              { backgroundColor: isDark ? '#30241D' : '#FFF1E8' },
            ]}>
            <View style={styles.completionMark}>
              <ThemedText style={styles.completionCheck}>✓</ThemedText>
            </View>
            <ThemedText style={styles.completionTitle}>
              Today&apos;s Commitments Complete
            </ThemedText>
            <ThemedText style={styles.completionMessage}>
              You&apos;re becoming someone you can rely on.
            </ThemedText>
          </View>
        )}

        {focusCommitments.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText style={styles.sectionTitle}>Today&apos;s Focus</ThemedText>
              <ThemedText style={styles.sectionCount}>{focusCommitments.length} active</ThemedText>
            </View>
            <View style={styles.commitmentList}>
              {focusCommitments.map((commitment, index) =>
                renderCommitmentCard(commitment, 'focus', index)
              )}
            </View>
          </View>
        )}

        {needsAttentionCommitments.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText style={styles.sectionTitle}>Needs Attention</ThemedText>
              <ThemedText style={[styles.sectionCount, styles.attentionText]}>
                Gentle nudge
              </ThemedText>
            </View>
            <View style={styles.commitmentList}>
              {needsAttentionCommitments.map((commitment) =>
                renderCommitmentCard(commitment, 'needsAttention')
              )}
            </View>
          </View>
        )}

        {onTrackCommitments.length > 0 && (
          <View style={styles.section}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOnTrackOpen }}
              onPress={() => setIsOnTrackOpen((isOpen) => !isOpen)}
              style={({ pressed }) => [styles.sectionHeader, pressed && styles.pressed]}>
              <ThemedText style={styles.sectionTitle}>On Track</ThemedText>
              <ThemedText style={styles.chevron}>{isOnTrackOpen ? '⌃' : '⌄'}</ThemedText>
            </Pressable>
            {isOnTrackOpen && (
              <View style={styles.commitmentList}>
                {onTrackCommitments.map((commitment) => renderCommitmentCard(commitment, 'onTrack'))}
              </View>
            )}
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add Commitment"
          onPress={openCreateModal}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
          <ThemedText style={styles.addButtonText}>+ Add Commitment</ThemedText>
        </Pressable>

        {completedTodayCommitments.length > 0 && (
          <View style={styles.section}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isCompletedOpen }}
              onPress={() => setIsCompletedOpen((isOpen) => !isOpen)}
              style={({ pressed }) => [styles.completedHeader, pressed && styles.pressed]}>
              <ThemedText style={styles.completedTitle}>
                Completed Today ({completedTodayCommitments.length})
              </ThemedText>
              <ThemedText style={styles.chevron}>{isCompletedOpen ? '⌃' : '⌄'}</ThemedText>
            </Pressable>

            {isCompletedOpen && (
              <View style={styles.commitmentList}>
                {completedTodayCommitments.map((commitment) =>
                  renderCommitmentCard(commitment, 'completedToday')
                )}
              </View>
            )}
          </View>
        )}

        {hasPartner && (
          <View style={[styles.partnerCard, { backgroundColor: cardColor, borderColor }]}>
            <View>
              <ThemedText style={styles.progressEyebrow}>PARTNER PROGRESS</ThemedText>
              <ThemedText style={styles.partnerName}>Alex</ThemedText>
            </View>
            <View style={styles.partnerStats}>
              <View style={styles.partnerStat}>
                <ThemedText style={styles.partnerValue}>60%</ThemedText>
                <ThemedText style={styles.statLabel}>Completion</ThemedText>
              </View>
              <View style={styles.partnerStat}>
                <ThemedText style={styles.partnerValue}>0</ThemedText>
                <ThemedText style={styles.statLabel}>Forge Score placeholder</ThemedText>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {isWelcomeOpen && (
        <Modal
          animationType="fade"
          transparent
          visible
          onRequestClose={closeWelcome}>
          <View style={styles.modalOverlay}>
            <View style={[styles.welcomeCard, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.welcomeTitle}>{getWelcomeGreeting()}</ThemedText>
              <ThemedText style={styles.welcomeMessage}>
                {welcomeCommitments.length > 0
                  ? `${welcomeCommitments.length} commitment${
                      welcomeCommitments.length === 1 ? '' : 's'
                    } deserve your attention today.`
                  : 'Your commitments are organized and ready.'}
              </ThemedText>
              {welcomeCommitments.length > 0 && (
                <View style={styles.welcomeList}>
                  {welcomeCommitments.map((commitment) => (
                    <ThemedText key={commitment.id} style={styles.welcomeItem}>
                      • {commitment.name}
                    </ThemedText>
                  ))}
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={closeWelcome}
                style={({ pressed }) => [styles.welcomeButton, pressed && styles.pressed]}>
                <ThemedText style={styles.welcomeButtonText}>Continue</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}

      {progressModalCommitment && (
        <Modal
          animationType="fade"
          transparent
          visible
          onRequestClose={closeProgressModal}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.modalTitle}>How much progress did you make?</ThemedText>
              <ThemedText style={styles.modalSubtitle}>
                Enter an amount in {getProgressInputUnit(progressModalCommitment)}.
              </ThemedText>
              <TextInput
                accessibilityLabel="Progress amount"
                keyboardType="numeric"
                onChangeText={setProgressInput}
                placeholder="Amount"
                placeholderTextColor={isDark ? '#8C8178' : '#A1968D'}
                style={[
                  styles.progressInput,
                  {
                    borderColor,
                    color: isDark ? '#FFFFFF' : '#1D1A17',
                    backgroundColor: isDark ? '#211F1D' : '#FFFFFF',
                  },
                ]}
                value={progressInput}
              />
              <View style={styles.modalActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={closeProgressModal}
                  style={({ pressed }) => [styles.modalCancelButton, pressed && styles.pressed]}>
                  <ThemedText style={styles.modalCancelText}>Cancel</ThemedText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={submitProgressAmount}
                  style={({ pressed }) => [styles.modalSaveButton, pressed && styles.pressed]}>
                  <ThemedText style={styles.modalSaveText}>Add</ThemedText>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {isCreateOpen && (
        <Modal
          animationType="slide"
          transparent
          visible
          onRequestClose={closeCreateModal}>
          <View style={styles.modalOverlay}>
            <View style={[styles.createPanel, { backgroundColor: cardColor, borderColor }]}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.createHeader}>
                  <ThemedText style={styles.modalTitle}>
                    {isEditingCommitment ? 'Edit Commitment' : 'Create Commitment'}
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    onPress={closeCreateModal}
                    style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
                    <ThemedText style={styles.closeButtonText}>Cancel</ThemedText>
                  </Pressable>
                </View>

                <ThemedText style={styles.createQuestion}>Popular shortcuts</ThemedText>
                <View style={styles.optionWrap}>
                  {commitmentShortcuts.map((shortcut) => (
                    <Pressable
                      accessibilityRole="button"
                      key={shortcut.name}
                      onPress={() => selectShortcut(shortcut)}
                      style={({ pressed }) => [
                        styles.optionChip,
                        draftName === shortcut.name && styles.optionChipSelected,
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText
                        style={[
                          styles.optionChipText,
                          draftName === shortcut.name && styles.optionChipTextSelected,
                        ]}>
                        {shortcut.name}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>

                <ThemedText style={styles.createQuestion}>What&apos;s your commitment?</ThemedText>
                <TextInput
                  accessibilityLabel="Commitment name"
                  onChangeText={setDraftName}
                  placeholder="Example: Read 20 pages"
                  placeholderTextColor={isDark ? '#8C8178' : '#A1968D'}
                  style={[
                    styles.createInput,
                    {
                      borderColor,
                      color: isDark ? '#FFFFFF' : '#1D1A17',
                      backgroundColor: isDark ? '#211F1D' : '#FFFFFF',
                    },
                  ]}
                  value={draftName}
                />
                <ThemedText style={styles.tipText}>
                  Tip: Make commitments specific and measurable. &apos;Read 20 pages&apos; is easier
                  to follow than &apos;Read more.&apos;
                </ThemedText>

                <ThemedText style={styles.createQuestion}>
                  How would you like to track this?
                </ThemedText>
                <View style={styles.segmentRow}>
                  {trackingMethods.map((method) => (
                    <Pressable
                      accessibilityRole="button"
                      key={method}
                      onPress={() => selectTrackingMethod(method)}
                      style={({ pressed }) => [
                        styles.segmentButton,
                        draftTrackingMethod === method && styles.segmentButtonSelected,
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText
                        style={[
                          styles.segmentText,
                          draftTrackingMethod === method && styles.segmentTextSelected,
                        ]}>
                        {method}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>

                <ThemedText style={styles.createQuestion}>
                  What timeline does this commitment follow?
                </ThemedText>
                <View style={styles.segmentRow}>
                  {timelines.map((timeline) => (
                    <Pressable
                      accessibilityRole="button"
                      key={timeline}
                      onPress={() => setDraftTimeline(timeline)}
                      style={({ pressed }) => [
                        styles.segmentButton,
                        draftTimeline === timeline && styles.segmentButtonSelected,
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText
                        style={[
                          styles.segmentText,
                          draftTimeline === timeline && styles.segmentTextSelected,
                        ]}>
                        {timeline}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>

                {draftTrackingMethod !== 'Complete' && (
                  <>
                    <View style={styles.inputRow}>
                      <View style={styles.inputColumn}>
                        <ThemedText style={styles.createQuestion}>Target number</ThemedText>
                        <TextInput
                          accessibilityLabel="Target number"
                          keyboardType="numeric"
                          onChangeText={setDraftTarget}
                          placeholder="100"
                          placeholderTextColor={isDark ? '#8C8178' : '#A1968D'}
                          style={[
                            styles.createInput,
                            {
                              borderColor,
                              color: isDark ? '#FFFFFF' : '#1D1A17',
                              backgroundColor: isDark ? '#211F1D' : '#FFFFFF',
                            },
                          ]}
                          value={draftTarget}
                        />
                      </View>
                      <View style={styles.inputColumn}>
                        <ThemedText style={styles.createQuestion}>Unit</ThemedText>
                        <TextInput
                          accessibilityLabel="Unit"
                          onChangeText={setDraftUnit}
                          placeholder="pages"
                          placeholderTextColor={isDark ? '#8C8178' : '#A1968D'}
                          style={[
                            styles.createInput,
                            {
                              borderColor,
                              color: isDark ? '#FFFFFF' : '#1D1A17',
                              backgroundColor: isDark ? '#211F1D' : '#FFFFFF',
                            },
                          ]}
                          value={draftUnit}
                        />
                      </View>
                    </View>

                    <View style={styles.optionWrap}>
                      {commonUnits.map((unit) => (
                        <Pressable
                          accessibilityRole="button"
                          key={unit}
                          onPress={() => setDraftUnit(unit)}
                          style={({ pressed }) => [
                            styles.unitChip,
                            draftUnit === unit && styles.optionChipSelected,
                            pressed && styles.pressed,
                          ]}>
                          <ThemedText
                            style={[
                              styles.optionChipText,
                              draftUnit === unit && styles.optionChipTextSelected,
                            ]}>
                            {unit}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </View>
                  </>
                )}

                <Pressable
                  accessibilityRole="button"
                  onPress={saveCommitment}
                  style={({ pressed }) => [styles.createButton, pressed && styles.pressed]}>
                  <ThemedText style={styles.createButtonText}>
                    {isEditingCommitment ? 'Save Changes' : 'Create Commitment'}
                  </ThemedText>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </ThemedView>
  );
}

type CommitmentCardProps = {
  commitment: Commitment;
  currentProgress: number;
  homeSection: HomeSection;
  isComplete: boolean;
  isExpanded: boolean;
  progressPercent: number;
  progressDisplay: string;
  supportingProgress?: number;
  supportingProgressDisplay?: string;
  cardColor: string;
  borderColor: string;
  canMoveDown: boolean;
  canMoveUp: boolean;
  trackColor: string;
  onEdit: () => void;
  onMoveDown: () => void;
  onMoveUp: () => void;
  onToggleDaily: () => void;
  onAddProgress: () => void;
  onToggleExpanded: () => void;
};

function CommitmentCard({
  commitment,
  currentProgress,
  homeSection,
  isComplete,
  isExpanded,
  progressPercent,
  progressDisplay,
  supportingProgress,
  supportingProgressDisplay,
  cardColor,
  borderColor,
  canMoveDown,
  canMoveUp,
  trackColor,
  onEdit,
  onMoveDown,
  onMoveUp,
  onToggleDaily,
  onAddProgress,
  onToggleExpanded,
}: CommitmentCardProps) {
  const status = isComplete ? 'Completed' : commitment.status;
  const supportProgressLabel = commitment.supportProgressLabel;
  const supportProgressTarget = commitment.supportProgressTarget;
  const supportProgressUnit = commitment.supportProgressUnit;
  const hasSupportingProgress =
    supportProgressLabel !== undefined &&
    supportProgressTarget !== undefined &&
    supportProgressUnit !== undefined &&
    supportingProgress !== undefined;
  const usesQuantityProgress = commitment.progressMode === 'quantity';
  const sectionAccent =
    homeSection === 'needsAttention'
      ? HIGHLIGHT_ORANGE
      : homeSection === 'onTrack'
        ? '#6E8F5C'
        : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: isExpanded }}
      onPress={onToggleExpanded}
      style={[
        styles.commitmentCard,
        { backgroundColor: cardColor, borderColor },
        sectionAccent && { borderLeftColor: sectionAccent, borderLeftWidth: 3 },
        isComplete && styles.commitmentCardComplete,
      ]}>
      <View style={styles.commitmentTopRow}>
        {commitment.progressMode === 'check' && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isComplete }}
            accessibilityLabel={`Mark ${commitment.name} as ${
              isComplete ? 'incomplete' : 'complete'
            }`}
            onPress={onToggleDaily}
            style={({ pressed }) => [
              styles.checkbox,
              isComplete && styles.checkboxComplete,
              pressed && styles.pressed,
            ]}>
            {isComplete && <ThemedText style={styles.checkmark}>✓</ThemedText>}
          </Pressable>
        )}

        <View style={styles.commitmentCopy}>
          <View style={styles.nameRow}>
            <ThemedText style={[styles.commitmentName, isComplete && styles.completedName]}>
              {commitment.name}
            </ThemedText>
            <ThemedText style={styles.timelinePill}>{commitment.timeline}</ThemedText>
          </View>
        </View>
      </View>

      {usesQuantityProgress && (
        <View style={styles.cardProgressArea}>
          <View style={styles.progressTextRow}>
            <ThemedText style={styles.progressLabel}>{progressDisplay}</ThemedText>
            {!isComplete && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add progress to ${commitment.name}`}
                onPress={onAddProgress}
                style={({ pressed }) => [styles.addProgressButton, pressed && styles.pressed]}>
                <ThemedText style={styles.addProgressButtonText}>Add Progress</ThemedText>
              </Pressable>
            )}
          </View>
          <ProgressBar progress={progressPercent} trackColor={trackColor} compact />
        </View>
      )}

      {isExpanded && (
        <View style={styles.expandedArea}>
          <ThemedText style={styles.expandedText}>Status: {status}</ThemedText>
          <ThemedText style={styles.expandedText}>
            Timeline: {commitment.timeline} • {commitment.remainingTime}
          </ThemedText>
          {usesQuantityProgress && (
            <ThemedText style={styles.expandedText}>
              Full progress: {commitment.progressLabel} • {progressDisplay}
            </ThemedText>
          )}
          {hasSupportingProgress && (
            <ThemedText style={styles.expandedText}>
              {supportProgressLabel}: {supportingProgressDisplay}
            </ThemedText>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${commitment.name}`}
            onPress={onEdit}
            style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
            <ThemedText style={styles.editButtonText}>Edit</ThemedText>
          </Pressable>
          {homeSection === 'focus' && (
            <View style={styles.reorderRow}>
              <Pressable
                accessibilityRole="button"
                disabled={!canMoveUp}
                onPress={onMoveUp}
                style={({ pressed }) => [
                  styles.reorderButton,
                  !canMoveUp && styles.reorderButtonDisabled,
                  pressed && canMoveUp && styles.pressed,
                ]}>
                <ThemedText style={styles.reorderButtonText}>Move Up</ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!canMoveDown}
                onPress={onMoveDown}
                style={({ pressed }) => [
                  styles.reorderButton,
                  !canMoveDown && styles.reorderButtonDisabled,
                  pressed && canMoveDown && styles.pressed,
                ]}>
                <ThemedText style={styles.reorderButtonText}>Move Down</ThemedText>
              </Pressable>
            </View>
          )}
          <ThemedText style={styles.expandedText}>Notes and history will live here.</ThemedText>
        </View>
      )}
    </Pressable>
  );
}

function ProgressBar({
  progress,
  trackColor,
  compact,
}: {
  progress: number;
  trackColor: string;
  compact?: boolean;
}) {
  return (
    <View
      style={[
        styles.progressTrack,
        compact && styles.progressTrackCompact,
        { backgroundColor: trackColor },
      ]}>
      <View style={[styles.progressFill, { width: `${progress}%` }]} />
    </View>
  );
}

function ProgressStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText style={styles.statLabel}>{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 22, paddingBottom: 22 },
  header: { marginBottom: 8 },
  brand: {
    color: PRIMARY_ORANGE,
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 2,
  },
  subheading: { fontSize: 15, lineHeight: 21, opacity: 0.62 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  section: { marginTop: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  sectionCount: { fontSize: 13, opacity: 0.55 },
  attentionText: { color: HIGHLIGHT_ORANGE, opacity: 1 },
  commitmentList: { gap: 4 },
  commitmentCard: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 3,
  },
  commitmentCardComplete: { opacity: 0.78 },
  commitmentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  commitmentCopy: { flex: 1 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  commitmentName: { flex: 1, fontSize: 14, fontWeight: '800', lineHeight: 17 },
  completedName: { textDecorationLine: 'line-through' },
  timelinePill: {
    color: PRIMARY_ORANGE,
    fontSize: 9,
    fontWeight: '800',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
    backgroundColor: '#FFF1E8',
    overflow: 'hidden',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: PRIMARY_ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxComplete: { backgroundColor: PRIMARY_ORANGE },
  checkmark: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', lineHeight: 15 },
  cardProgressArea: { gap: 3 },
  progressTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressLabel: { flex: 1, fontSize: 10, lineHeight: 13, opacity: 0.68 },
  addProgressButton: {
    alignSelf: 'flex-start',
    minHeight: 22,
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 8,
    backgroundColor: '#FFF1E8',
  },
  addProgressButtonText: { color: PRIMARY_ORANGE, fontSize: 10, fontWeight: '800' },
  addButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: HIGHLIGHT_ORANGE,
  },
  addButtonText: { color: PRIMARY_ORANGE, fontSize: 16, fontWeight: '700' },
  completedSection: { marginTop: 18 },
  completedHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  completedTitle: { fontSize: 17, fontWeight: '700' },
  chevron: { color: PRIMARY_ORANGE, fontSize: 22, fontWeight: '700' },
  progressCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 11,
    marginBottom: 13,
  },
  progressHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  progressEyebrow: {
    color: PRIMARY_ORANGE,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginBottom: 5,
  },
  progressTitle: { fontSize: 15, fontWeight: '800' },
  progressPercent: { color: HIGHLIGHT_ORANGE, fontSize: 22, fontWeight: '900' },
  progressTrack: { height: 6, borderRadius: 4, marginVertical: 8, overflow: 'hidden' },
  progressTrackCompact: { height: 3, marginVertical: 0 },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: HIGHLIGHT_ORANGE },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  stat: { flex: 1 },
  statValue: { fontSize: 14, fontWeight: '800', marginBottom: 1 },
  statLabel: { fontSize: 9, lineHeight: 12, opacity: 0.5 },
  partnerCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 18,
  },
  partnerName: { fontSize: 19, fontWeight: '800' },
  partnerStats: { flexDirection: 'row', gap: 22 },
  partnerStat: { alignItems: 'flex-end' },
  partnerValue: { color: HIGHLIGHT_ORANGE, fontSize: 20, fontWeight: '900', marginBottom: 2 },
  completionCard: {
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    marginBottom: 10,
  },
  completionMark: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY_ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  completionCheck: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  completionTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  completionMessage: { fontSize: 13, lineHeight: 19, textAlign: 'center', opacity: 0.65, marginTop: 5 },
  expandedArea: {
    borderTopWidth: 1,
    borderTopColor: '#F1EAE5',
    gap: 3,
    marginTop: 4,
    paddingTop: 6,
  },
  expandedText: { fontSize: 11, lineHeight: 15, opacity: 0.62 },
  editButton: {
    alignSelf: 'flex-start',
    minHeight: 28,
    justifyContent: 'center',
    borderRadius: 9,
    paddingHorizontal: 10,
    backgroundColor: '#FFF1E8',
  },
  editButtonText: { color: PRIMARY_ORANGE, fontSize: 11, fontWeight: '800' },
  reorderRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 3,
  },
  reorderButton: {
    minHeight: 28,
    justifyContent: 'center',
    borderRadius: 9,
    paddingHorizontal: 10,
    backgroundColor: '#FFF1E8',
  },
  reorderButtonDisabled: { opacity: 0.38 },
  reorderButtonText: { color: PRIMARY_ORANGE, fontSize: 11, fontWeight: '800' },
  welcomeCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
  },
  welcomeTitle: { fontSize: 24, fontWeight: '900' },
  welcomeMessage: { fontSize: 15, lineHeight: 21, opacity: 0.68, marginTop: 8 },
  welcomeList: { gap: 6, marginTop: 14 },
  welcomeItem: { fontSize: 14, fontWeight: '700', lineHeight: 19 },
  welcomeButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    marginTop: 18,
    backgroundColor: PRIMARY_ORANGE,
  },
  welcomeButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
  },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  modalSubtitle: { fontSize: 13, lineHeight: 18, opacity: 0.62, marginTop: 5 },
  progressInput: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginTop: 16,
    fontSize: 17,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalCancelButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  modalCancelText: { fontSize: 15, fontWeight: '700', opacity: 0.62 },
  modalSaveButton: {
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 18,
    backgroundColor: PRIMARY_ORANGE,
  },
  modalSaveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  createPanel: {
    maxHeight: '88%',
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
  },
  createHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  closeButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  closeButtonText: { color: PRIMARY_ORANGE, fontSize: 14, fontWeight: '800' },
  createQuestion: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 8,
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    minHeight: 34,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
    backgroundColor: '#FFF1E8',
  },
  unitChip: {
    minHeight: 30,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    backgroundColor: '#FFF1E8',
  },
  optionChipSelected: {
    backgroundColor: PRIMARY_ORANGE,
  },
  optionChipText: {
    color: PRIMARY_ORANGE,
    fontSize: 12,
    fontWeight: '800',
  },
  optionChipTextSelected: {
    color: '#FFFFFF',
  },
  createInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '700',
  },
  tipText: {
    fontSize: 12,
    lineHeight: 17,
    opacity: 0.58,
    marginTop: 7,
  },
  segmentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  segmentButton: {
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1C4A7',
    paddingHorizontal: 12,
  },
  segmentButtonSelected: {
    borderColor: PRIMARY_ORANGE,
    backgroundColor: '#FFF1E8',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '800',
    opacity: 0.66,
  },
  segmentTextSelected: {
    color: PRIMARY_ORANGE,
    opacity: 1,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputColumn: {
    flex: 1,
  },
  createButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    marginTop: 18,
    backgroundColor: PRIMARY_ORANGE,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  pressed: { opacity: 0.68 },
});
