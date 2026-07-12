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

type Milestone = {
  title: string;
  description: string;
  earnedDate: string;
  isActive: boolean;
};

const milestoneTemplates = [
  {
    title: 'Apprentice',
    description: 'You have begun shaping your commitments into identity.',
  },
  {
    title: 'Builder',
    description: 'You are showing up and creating proof through action.',
  },
  {
    title: 'Craftsman',
    description: 'Your consistency is becoming visible in your daily life.',
  },
  {
    title: 'Blacksmith',
    description: 'Pressure is becoming part of how you are forged.',
  },
  {
    title: 'Master Smith',
    description: 'You have built durable evidence of who you are becoming.',
  },
  {
    title: 'Grandmaster',
    description: 'Your commitments now reflect uncommon discipline.',
  },
  {
    title: 'Legend',
    description: 'Your identity has become a standard you live by.',
  },
];

export default function ProgressScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const isDark = colorScheme === 'dark';
  const cardColor = isDark ? '#211F1D' : '#FFFFFF';
  const borderColor = isDark ? '#393532' : '#EEE8E3';
  const mutedSurface = isDark ? '#2B2622' : '#FFF7F1';
  const quietTextColor = isDark ? '#BEB4AC' : '#71665E';
  const [summary, setSummary] = useState<ForgeEngineSummary>(() =>
    buildForgeEngineSummary(createEmptyForgeData())
  );
  const milestones = buildMilestones(summary);
  const finalizedScoredDayCount = summary.scoreDiagnostics.finalizedScoredDayCount;

  useEffect(() => {
    let isMounted = true;

    loadForgeData()
      .then((data) => {
        if (!isMounted) {
          return;
        }

        setSummary(buildForgeEngineSummary(data));
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }

        setSummary(buildForgeEngineSummary(createEmptyForgeData()));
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
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic">
        <View style={styles.header}>
          <ThemedText style={styles.identityTitle}>{summary.identityTitle}</ThemedText>
          <ThemedText style={[styles.identityLine, { color: quietTextColor }]}>
            Forge the person you are meant to become.
          </ThemedText>
          <View style={[styles.scorePill, { backgroundColor: mutedSurface }]}>
            <ThemedText style={styles.scorePillLabel}>Forge Score</ThemedText>
            <ThemedText style={styles.scorePillValue}>{summary.officialForgeScore}</ThemedText>
          </View>
          {summary.latestScoreIncrease && (
            <ThemedText style={styles.scoreSignal}>
              {summary.latestScoreIncrease.message}
            </ThemedText>
          )}
        </View>

        <View style={[styles.card, styles.statusCard, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.cardHeader}>
            <View>
              <ThemedText style={styles.eyebrow}>CURRENT STATUS</ThemedText>
              <ThemedText style={styles.cardTitle}>Who you are becoming today</ThemedText>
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

          <View style={styles.statusGrid}>
            <StatusItem label="Forge Score" value={String(summary.officialForgeScore)} />
            <StatusItem label="Projected" value={String(summary.projectedForgeScore)} />
            <StatusItem
              label="Today's Completion"
              value={formatOptionalPercentage(summary.todayCompletion)}
            />
            <StatusItem label="Status" value={summary.journeyStatus} />
            <StatusItem label="Current Streak" value={formatDays(summary.currentStreak)} />
            <StatusItem label="Longest Streak" value={formatDays(summary.longestStreak)} />
          </View>

          <View style={[styles.scoreNote, { backgroundColor: mutedSurface }]}>
            {finalizedScoredDayCount < MIN_MATURE_SCORED_DAYS && (
              <View style={styles.scoreNoteHeader}>
                <ThemedText style={styles.scoreNoteTitle}>Building your Forge Score</ThemedText>
                <ThemedText style={styles.scoreNoteCount}>
                  {finalizedScoredDayCount} scored {finalizedScoredDayCount === 1 ? 'day' : 'days'}
                </ThemedText>
              </View>
            )}
            <ThemedText style={[styles.scoreNoteText, { color: quietTextColor }]}>
              Your Forge Score updates after each day is finalized. Projected shows where it may
              finish based on today.
            </ThemedText>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Evidence You&apos;ve Built</ThemedText>
          <ThemedText style={[styles.sectionIntro, { color: quietTextColor }]}>
            Real local proof from the Forge Engine.
          </ThemedText>
          <View style={styles.evidenceGrid}>
            {summary.evidenceMetrics.map((metric) => (
              <View
                key={metric.label}
                style={[
                  styles.evidenceCard,
                  { backgroundColor: cardColor, borderColor },
                ]}>
                <ThemedText style={styles.metricValue}>{metric.value}</ThemedText>
                <ThemedText style={styles.metricLabel}>{metric.label}</ThemedText>
                <ThemedText style={[styles.metricNote, { color: quietTextColor }]}>
                  {metric.note}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>

        {summary.hasEarnedMilestone && (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.cardHeader}>
              <View>
                <ThemedText style={styles.eyebrow}>MILESTONES</ThemedText>
                <ThemedText style={styles.cardTitle}>Milestone history</ThemedText>
              </View>
            </View>

            <View style={styles.titleRow}>
              <TitleSummary label="Current Active Title" value={summary.currentActiveMilestone} />
              <TitleSummary label="Highest Title Earned" value={summary.highestMilestoneEarned} />
            </View>

            <View style={styles.milestoneList}>
              {milestones.map((milestone) => (
                <View
                  key={milestone.title}
                  style={[
                    styles.milestoneItem,
                    { borderColor: isDark ? '#38312C' : '#F0E5DC' },
                  ]}>
                  <View style={styles.milestoneTopRow}>
                    <ThemedText style={styles.milestoneTitle}>{milestone.title}</ThemedText>
                    <View
                      style={[
                        styles.milestoneBadge,
                        milestone.isActive ? styles.milestoneBadgeActive : styles.milestoneBadgeIdle,
                      ]}>
                      <ThemedText
                        style={[
                          styles.milestoneBadgeText,
                          !milestone.isActive && styles.milestoneBadgeTextIdle,
                        ]}>
                        {milestone.isActive ? 'Active' : 'Inactive'}
                      </ThemedText>
                    </View>
                  </View>
                  <ThemedText style={[styles.milestoneDescription, { color: quietTextColor }]}>
                    {milestone.description}
                  </ThemedText>
                  <ThemedText style={styles.earnedDate}>Earned: {milestone.earnedDate}</ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={[styles.card, styles.journeyCard, { backgroundColor: cardColor, borderColor }]}>
          <View>
            <ThemedText style={styles.eyebrow}>JOURNEY</ThemedText>
            <ThemedText style={styles.cardTitle}>Journey</ThemedText>
          </View>
          <ThemedText style={[styles.journeyDescription, { color: quietTextColor }]}>
            Your visual progress, transformation, and consistency story will appear here.
          </ThemedText>
          <View style={[styles.comingSoonPill, { backgroundColor: mutedSurface }]}>
            <ThemedText style={styles.comingSoonText}>Coming Soon</ThemedText>
          </View>
        </View>

        <View style={[styles.card, styles.pauseCard, { backgroundColor: cardColor, borderColor }]}>
          <View>
            <ThemedText style={styles.eyebrow}>FORGE PAUSE</ThemedText>
            <ThemedText style={styles.cardTitle}>Journey Status</ThemedText>
          </View>
          <View style={styles.pauseGrid}>
            <StatusItem label="Journey Status" value={summary.journeyStatus} />
            <StatusItem
              label="Forge Pause Remaining"
              value={formatDays(summary.pauseAllowance.remainingDays)}
            />
            <StatusItem
              label="Maximum Consecutive Pause"
              value={formatDays(summary.pauseAllowance.maximumConsecutiveDays)}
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

function buildMilestones(summary: ForgeEngineSummary): Milestone[] {
  const highestIndex = milestoneTemplates.findIndex(
    ({ title }) => title === summary.highestMilestoneEarned
  );

  return milestoneTemplates.map((milestone, index) => ({
    ...milestone,
    earnedDate: index <= highestIndex ? 'Earned locally' : 'Not earned yet',
    isActive: milestone.title === summary.currentActiveMilestone,
  }));
}

function StatusItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statusItem}>
      <ThemedText style={styles.statusValue}>{value}</ThemedText>
      <ThemedText style={styles.statusLabel}>{label}</ThemedText>
    </View>
  );
}

function TitleSummary({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.titleSummary}>
      <ThemedText style={styles.titleSummaryLabel}>{label}</ThemedText>
      <ThemedText style={styles.titleSummaryValue}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 28,
    gap: 16,
  },
  header: {
    gap: 10,
    paddingBottom: 4,
  },
  identityTitle: {
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 39,
  },
  identityLine: {
    fontSize: 15,
    lineHeight: 22,
  },
  scorePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  scorePillLabel: {
    color: PRIMARY_ORANGE,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  scorePillValue: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 18,
    fontWeight: '900',
  },
  scoreSignal: {
    color: PRIMARY_ORANGE,
    fontSize: 13,
    fontWeight: '800',
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '900',
  },
  sectionIntro: {
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 16,
  },
  statusCard: {
    gap: 18,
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
    backgroundColor: '#FFF7F1',
  },
  statusValue: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 22,
    fontWeight: '900',
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 16,
    opacity: 0.62,
    marginTop: 3,
  },
  scoreNote: {
    borderRadius: 14,
    gap: 8,
    padding: 12,
  },
  scoreNoteHeader: {
    gap: 2,
  },
  scoreNoteTitle: {
    color: PRIMARY_ORANGE,
    fontSize: 14,
    fontWeight: '900',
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
  evidenceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  evidenceCard: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 126,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
  },
  metricValue: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 27,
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
  titleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  titleSummary: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    backgroundColor: '#FFF7F1',
  },
  titleSummaryLabel: {
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 15,
    opacity: 0.62,
  },
  titleSummaryValue: {
    color: PRIMARY_ORANGE,
    fontSize: 18,
    fontWeight: '900',
    marginTop: 4,
  },
  milestoneList: {
    gap: 10,
  },
  milestoneItem: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 7,
  },
  milestoneTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  milestoneTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
  },
  milestoneBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  milestoneBadgeActive: {
    backgroundColor: PRIMARY_ORANGE,
  },
  milestoneBadgeIdle: {
    backgroundColor: '#F3ECE6',
  },
  milestoneBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  milestoneBadgeTextIdle: {
    color: '#8A7C72',
  },
  milestoneDescription: {
    fontSize: 12,
    lineHeight: 17,
  },
  earnedDate: {
    color: PRIMARY_ORANGE,
    fontSize: 11,
    fontWeight: '800',
  },
  journeyCard: {
    minHeight: 172,
  },
  journeyDescription: {
    fontSize: 14,
    lineHeight: 21,
  },
  comingSoonPill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  comingSoonText: {
    color: PRIMARY_ORANGE,
    fontSize: 12,
    fontWeight: '900',
  },
  pauseCard: {
    marginBottom: 4,
  },
  pauseGrid: {
    gap: 10,
  },
});
