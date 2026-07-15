import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { createEmptyForgeData } from '@/lib/forge/data';
import { buildForgeEngineSummary, type ForgeEngineSummary } from '@/lib/forge/engine';
import { loadForgeData } from '@/lib/forge/storage';

const PRIMARY_ORANGE = '#E85D04';
const HIGHLIGHT_ORANGE = '#FF7A1A';
const MIN_MATURE_SCORED_DAYS = 7;

export default function ProgressScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const isDark = colorScheme === 'dark';
  const cardColor = isDark ? '#211F1D' : '#FFFFFF';
  const borderColor = isDark ? '#393532' : '#EEE8E3';
  const mutedSurface = isDark ? '#2B2622' : '#FFF7F1';
  const statusValueColor = isDark ? '#FFB36B' : HIGHLIGHT_ORANGE;
  const quietTextColor = isDark ? '#BEB4AC' : '#71665E';
  const [summary, setSummary] = useState<ForgeEngineSummary>(() =>
    buildForgeEngineSummary(createEmptyForgeData())
  );
  const finalizedScoredDayCount = summary.scoreDiagnostics.finalizedScoredDayCount;

  useEffect(() => {
    let isMounted = true;

    loadForgeData()
      .then((data) => {
        if (isMounted) {
          setSummary(buildForgeEngineSummary(data));
        }
      })
      .catch(() => {
        if (isMounted) {
          setSummary(buildForgeEngineSummary(createEmptyForgeData()));
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!__DEV__) {
      return;
    }

    console.info('[Forge Score Diagnostics]', {
      finalizedScoredDayCount: summary.scoreDiagnostics.finalizedScoredDayCount,
      finalizedDailyPercentages: summary.scoreDiagnostics.finalizedDailyPercentages,
      officialForgeScore: summary.scoreDiagnostics.officialForgeScore,
      todayCompletion: summary.scoreDiagnostics.todayCompletion,
      projectedForgeScore: summary.scoreDiagnostics.projectedForgeScore,
    });
  }, [summary.scoreDiagnostics]);

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ThemedText style={styles.identityTitle}>{summary.identityTitle}</ThemedText>
          <ThemedText style={[styles.identityLine, { color: quietTextColor }]}>
            How you are doing right now.
          </ThemedText>
        </View>

        <View style={[styles.card, styles.heroCard, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.cardHeader}>
            <View>
              <ThemedText style={styles.eyebrow}>CURRENT STAGE</ThemedText>
              <ThemedText style={styles.cardTitle}>
                {summary.identityFoundation.currentStage.name}
              </ThemedText>
            </View>
            <View
              style={[
                styles.activeBadge,
                summary.journeyStatus === 'Paused' && styles.pausedBadge,
                summary.journeyStatus === 'Inactive' && styles.inactiveBadge,
              ]}>
              <ThemedText style={styles.activeBadgeText}>{summary.journeyStatus}</ThemedText>
            </View>
          </View>
          <ThemedText style={[styles.stageDescription, { color: quietTextColor }]}>
            {summary.identityFoundation.currentStage.shortDescription}
          </ThemedText>
        </View>

        <View style={styles.statusGrid}>
          <StatusItem
            backgroundColor={mutedSurface}
            label="Forge Score"
            labelColor={quietTextColor}
            value={String(summary.officialForgeScore)}
            valueColor={statusValueColor}
          />
          <StatusItem
            backgroundColor={mutedSurface}
            label="Projected"
            labelColor={quietTextColor}
            value={String(summary.projectedForgeScore)}
            valueColor={statusValueColor}
          />
          <StatusItem
            backgroundColor={mutedSurface}
            label="Today's Completion"
            labelColor={quietTextColor}
            value={formatOptionalPercentage(summary.todayCompletion)}
            valueColor={statusValueColor}
          />
          <StatusItem
            backgroundColor={mutedSurface}
            label="Current Streak"
            labelColor={quietTextColor}
            value={formatDays(summary.currentStreak)}
            valueColor={statusValueColor}
          />
          <StatusItem
            backgroundColor={mutedSurface}
            label="Longest Streak"
            labelColor={quietTextColor}
            value={formatDays(summary.longestStreak)}
            valueColor={statusValueColor}
          />
        </View>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.scoreNoteHeader}>
            <ThemedText style={styles.cardTitle}>Next Milestone</ThemedText>
            {finalizedScoredDayCount < MIN_MATURE_SCORED_DAYS && (
              <ThemedText style={styles.scoreNoteCount}>
                Building your Forge Score · {finalizedScoredDayCount} scored{' '}
                {finalizedScoredDayCount === 1 ? 'day' : 'days'}
              </ThemedText>
            )}
          </View>
          <ThemedText style={[styles.stageDescription, { color: quietTextColor }]}>
            {summary.identityFoundation.nextMilestone.requirement}
          </ThemedText>
          <ThemedText style={styles.nextMilestoneProgress}>
            {summary.identityFoundation.nextMilestone.progressLabel}
          </ThemedText>
          <StageProgressBar
            progress={summary.identityFoundation.nextMilestone.progressPercentage}
            trackColor={mutedSurface}
          />
          <ThemedText style={[styles.scoreNoteText, { color: quietTextColor }]}>
            Your Forge Score updates after each day is finalized. Projected shows where it may
            finish based on today.
          </ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Evidence Summary</ThemedText>
          <View style={styles.evidenceGrid}>
            {summary.evidenceMetrics.slice(0, 3).map((metric) => (
              <View
                key={metric.label}
                style={[styles.evidenceCard, { backgroundColor: cardColor, borderColor }]}>
                <ThemedText style={styles.metricValue}>{metric.value}</ThemedText>
                <ThemedText style={styles.metricLabel}>{metric.label}</ThemedText>
                <ThemedText style={[styles.metricNote, { color: quietTextColor }]}>
                  {metric.note}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.card, styles.pauseCard, { backgroundColor: cardColor, borderColor }]}>
          <View>
            <ThemedText style={styles.eyebrow}>FORGE PAUSE</ThemedText>
            <ThemedText style={styles.cardTitle}>Pause Summary</ThemedText>
          </View>
          <View style={styles.pauseGrid}>
            <StatusItem
              backgroundColor={mutedSurface}
              label="Journey Status"
              labelColor={quietTextColor}
              value={summary.journeyStatus}
              valueColor={statusValueColor}
            />
            <StatusItem
              backgroundColor={mutedSurface}
              label="Pause Remaining"
              labelColor={quietTextColor}
              value={formatDays(summary.pauseAllowance.remainingDays)}
              valueColor={statusValueColor}
            />
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

function formatDays(value: number) {
  return `${value} ${value === 1 ? 'day' : 'days'}`;
}

function formatOptionalPercentage(value: number | null) {
  return value === null ? 'No active commitments' : `${value}%`;
}

function StatusItem({
  backgroundColor,
  label,
  labelColor,
  value,
  valueColor,
}: {
  backgroundColor: string;
  label: string;
  labelColor: string;
  value: string;
  valueColor: string;
}) {
  return (
    <View style={[styles.statusItem, { backgroundColor }]}>
      <ThemedText style={[styles.statusValue, { color: valueColor }]}>{value}</ThemedText>
      <ThemedText style={[styles.statusLabel, { color: labelColor }]}>{label}</ThemedText>
    </View>
  );
}

function StageProgressBar({ progress, trackColor }: { progress: number; trackColor: string }) {
  return (
    <View style={[styles.stageProgressTrack, { backgroundColor: trackColor }]}>
      <View style={[styles.stageProgressFill, { width: `${Math.min(Math.max(progress, 0), 100)}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 28,
    gap: 14,
  },
  header: {
    gap: 8,
    paddingBottom: 2,
  },
  identityTitle: {
    fontSize: 31,
    fontWeight: '900',
    lineHeight: 36,
  },
  identityLine: {
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  heroCard: {
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  eyebrow: {
    color: PRIMARY_ORANGE,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 24,
    marginTop: 4,
  },
  stageDescription: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  activeBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: PRIMARY_ORANGE,
  },
  pausedBadge: {
    backgroundColor: '#6E8F5C',
  },
  inactiveBadge: {
    backgroundColor: '#8A7C72',
  },
  activeBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statusItem: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 74,
    justifyContent: 'center',
    borderRadius: 14,
    padding: 12,
  },
  statusValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 16,
    marginTop: 3,
  },
  scoreNoteHeader: {
    gap: 4,
  },
  scoreNoteCount: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 12,
    fontWeight: '900',
  },
  scoreNoteText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  nextMilestoneProgress: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 18,
    fontWeight: '900',
  },
  stageProgressTrack: {
    height: 10,
    overflow: 'hidden',
    borderRadius: 999,
  },
  stageProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: HIGHLIGHT_ORANGE,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  evidenceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  evidenceCard: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 116,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
  },
  metricValue: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 25,
    fontWeight: '900',
  },
  metricLabel: {
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 17,
    marginTop: 5,
  },
  metricNote: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 6,
  },
  pauseCard: {
    marginBottom: 4,
  },
  pauseGrid: {
    gap: 10,
  },
});
