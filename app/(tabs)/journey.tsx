import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { CameraView, type CameraCapturedPicture } from 'expo-camera';
import * as Camera from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { createEmptyForgeData } from '@/lib/forge/data';
import { forgeEngineConfig } from '@/lib/forge/engine-config';
import {
  buildForgeEngineSummary,
  type ForgeEngineSummary,
  type ForgeJourneyTimelineEvent,
} from '@/lib/forge/engine';
import { loadForgeData, saveForgeData } from '@/lib/forge/storage';
import type { ForgeLocalData, VisualProgressPhoto, VisualProgressPhotoAngle, VisualProgressPhotoSource } from '@/lib/forge/types';
import {
  buildManualCaptureDate,
  createVisualProgressPhotoId,
  getAngleLabel,
  getCapturedAtFromExif,
} from '@/lib/forge/visual-progress-capture';
import {
  createVisualProgressPhotoMetadata,
  deleteVisualProgressPhotoMetadata,
  findVisualProgressComparison,
  findVisualProgressGhostOverlayReference,
  updateVisualProgressPhotoMetadata,
  type VisualProgressComparisonWindow,
} from '@/lib/forge/visual-progress';
import {
  deleteVisualProgressImageFile,
  saveVisualProgressImageToPrivateStorage,
} from '@/lib/forge/visual-progress-storage';

const PRIMARY_ORANGE = '#E85D04';
const HIGHLIGHT_ORANGE = '#FF7A1A';
const visualProgressAngles: VisualProgressPhotoAngle[] = ['front', 'side', 'back', 'custom'];
const ghostOverlayConfig = forgeEngineConfig.visualProgressGhostOverlay;

type VisualFlowStep = 'closed' | 'source' | 'camera' | 'preview' | 'details';
type GalleryFilter = 'all' | VisualProgressPhotoAngle;

type PendingVisualPhoto = {
  uri: string;
  source: VisualProgressPhotoSource;
  capturedAt?: string;
  requiresManualDate: boolean;
};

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
  const [forgeData, setForgeData] = useState<ForgeLocalData>(() => createEmptyForgeData());
  const [visualFlowStep, setVisualFlowStep] = useState<VisualFlowStep>('closed');
  const [selectedAngle, setSelectedAngle] = useState<VisualProgressPhotoAngle>('front');
  const [customAngleLabel, setCustomAngleLabel] = useState('');
  const [photoNote, setPhotoNote] = useState('');
  const [manualCaptureDate, setManualCaptureDate] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<PendingVisualPhoto | null>(null);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | undefined>();
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');
  const [isVisualProgressDetailsOpen, setIsVisualProgressDetailsOpen] = useState(false);
  const [isPhotoActionOpen, setIsPhotoActionOpen] = useState(false);
  const [isPrivacyInfoOpen, setIsPrivacyInfoOpen] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [isTakingPhoto, setIsTakingPhoto] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState(false);
  const [isGhostOverlayEnabled, setIsGhostOverlayEnabled] = useState(true);
  const [ghostOverlayOpacity, setGhostOverlayOpacity] = useState<number>(
    ghostOverlayConfig.defaultOpacity
  );
  const [isGhostOverlayMirrored, setIsGhostOverlayMirrored] = useState(false);
  const [missingGhostOverlayPhotoId, setMissingGhostOverlayPhotoId] = useState<string>();
  const cameraRef = useRef<CameraView | null>(null);
  const milestones = summary.milestoneStages;
  const selectedPhoto = selectedPhotoId
    ? forgeData.visualProgressPhotos.find((photo) => photo.id === selectedPhotoId && !photo.deletedAt)
    : undefined;
  const filteredPhotos = useMemo(
    () =>
      summary.visualProgress.gallery.filters.includes(galleryFilter)
        ? forgeData.visualProgressPhotos
            .filter((photo) => !photo.deletedAt)
            .filter((photo) => galleryFilter === 'all' || photo.angle === galleryFilter)
            .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))
        : [],
    [forgeData.visualProgressPhotos, galleryFilter, summary.visualProgress.gallery.filters]
  );
  const filteredPhotoDiagnosticKey = filteredPhotos
    .map((photo) => `${photo.id}:${photo.localFileUri}`)
    .join('|');
  const activePhotos = forgeData.visualProgressPhotos
    .filter((photo) => !photo.deletedAt)
    .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  const latestPhoto = activePhotos[0];
  const compactPreviewPhotos = activePhotos.slice(0, 3);
  const documentedAngles = Array.from(
    new Set(activePhotos.map((photo) => getAngleLabel(photo.angle, photo.customAngleLabel)))
  );
  const ghostOverlayReference = findVisualProgressGhostOverlayReference({
    angle: selectedAngle,
    customAngleLabel,
    photos: forgeData.visualProgressPhotos,
  });
  const canShowGhostOverlay =
    isGhostOverlayEnabled &&
    ghostOverlayReference !== undefined &&
    ghostOverlayReference.photo.id !== missingGhostOverlayPhotoId;
  const isVisualFlowVisible =
    visualFlowStep === 'source' ||
    visualFlowStep === 'camera' ||
    (visualFlowStep === 'preview' && pendingPhoto !== null) ||
    (visualFlowStep === 'details' && selectedPhoto !== undefined);

  useEffect(() => {
    let isMounted = true;

    loadForgeData()
      .then((data) => {
        if (!isMounted) {
          return;
        }

        setForgeData(data);
        setSummary(buildForgeEngineSummary(data));
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }

        const emptyData = createEmptyForgeData();

        setForgeData(emptyData);
        setSummary(buildForgeEngineSummary(emptyData));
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

  useEffect(() => {
    if (!__DEV__) {
      return;
    }

    const seenPhotoIds = new Set<string>();
    const seenFileUris = new Set<string>();
    const duplicatePhotoIds: string[] = [];
    const duplicateFileUris: string[] = [];

    forgeData.visualProgressPhotos.forEach((photo) => {
      if (seenPhotoIds.has(photo.id)) {
        duplicatePhotoIds.push(photo.id);
      }

      if (seenFileUris.has(photo.localFileUri)) {
        duplicateFileUris.push(photo.localFileUri);
      }

      seenPhotoIds.add(photo.id);
      seenFileUris.add(photo.localFileUri);
    });

    console.info('[Visual Progress Diagnostics]', {
      event: 'photo uniqueness',
      photoCount: forgeData.visualProgressPhotos.length,
      activePhotoCount: forgeData.visualProgressPhotos.filter((photo) => !photo.deletedAt).length,
      duplicatePhotoIds,
      duplicateFileUris,
    });
  }, [forgeData.visualProgressPhotos]);

  async function persistForgeData(nextData: ForgeLocalData) {
    setForgeData(nextData);
    setSummary(buildForgeEngineSummary(nextData));
    await saveForgeData(nextData);
  }

  function resetVisualFlow() {
    Keyboard.dismiss();
    setVisualFlowStep('closed');
    setPendingPhoto(null);
    setPhotoNote('');
    setManualCaptureDate('');
    setCustomAngleLabel('');
    setIsTakingPhoto(false);
    setIsSavingPhoto(false);
    setIsDeletingPhoto(false);
  }

  function closeVisualProgressDetails() {
    setIsVisualProgressDetailsOpen(false);
    setIsPhotoActionOpen(false);
    setIsPrivacyInfoOpen(false);
    if (visualFlowStep === 'details') {
      resetVisualFlow();
    }
  }

  function closePhotoAction() {
    setIsPhotoActionOpen(false);
    setSelectedPhotoId(undefined);
  }

  function closePhotoEditor() {
    resetVisualFlow();
    if (selectedPhotoId) {
      setIsPhotoActionOpen(true);
    }
  }

  function logVisualProgressDiagnostic(
    event: string,
    details: Record<string, string | number | undefined>
  ) {
    if (!__DEV__) {
      return;
    }

    console.info('[Visual Progress Diagnostics]', {
      event,
      selectedPhotoId,
      selectedPhotoIdResolved: selectedPhoto?.id,
      ...details,
    });
  }

  function openVisualProgressFlow() {
    setVisualFlowStep('source');
  }

  function adjustGhostOverlayOpacity(direction: 'down' | 'up') {
    const step =
      direction === 'up' ? ghostOverlayConfig.opacityStep : -ghostOverlayConfig.opacityStep;

    setGhostOverlayOpacity((currentOpacity) =>
      Math.min(
        Math.max(currentOpacity + step, ghostOverlayConfig.minimumOpacity),
        ghostOverlayConfig.maximumOpacity
      )
    );
  }

  async function requestCameraAndOpen() {
    if (Platform.OS === 'web') {
      Alert.alert('Camera unavailable on web', 'Use Expo Go on iOS or Android to take a private progress photo.');
      return;
    }

    const permission = await Camera.Camera.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        'Camera access needed',
        'Forge only uses the camera when you choose to take a private progress photo.'
      );
      return;
    }

    setMissingGhostOverlayPhotoId(undefined);
    setVisualFlowStep('camera');
  }

  async function takePhoto() {
    if (!cameraRef.current || isTakingPhoto) {
      return;
    }

    setIsTakingPhoto(true);

    try {
      const capturedPhoto = await cameraRef.current.takePictureAsync({
        exif: true,
        quality: 1,
        skipProcessing: false,
      });

      if (!capturedPhoto) {
        return;
      }

      setPendingPhoto({
        uri: capturedPhoto.uri,
        source: 'camera',
        capturedAt: getCapturedAtFromExif((capturedPhoto as CameraCapturedPicture).exif) ?? new Date().toISOString(),
        requiresManualDate: false,
      });
      setVisualFlowStep('preview');
    } finally {
      setIsTakingPhoto(false);
    }
  }

  async function choosePhotoFromLibrary() {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Photo import is limited on web',
        'Use Expo Go on iOS or Android to save private local progress photos.'
      );
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync(false);

    if (!permission.granted) {
      Alert.alert(
        'Photo access needed',
        'Forge only reads the image you choose so it can store a private copy inside the app.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      allowsMultipleSelection: false,
      exif: true,
      quality: 1,
    });

    if (result.canceled || !result.assets[0]) {
      return;
    }

    const asset = result.assets[0];
    const capturedAt = getCapturedAtFromExif(asset.exif);

    setPendingPhoto({
      uri: asset.uri,
      source: 'photoLibrary',
      capturedAt,
      requiresManualDate: capturedAt === undefined,
    });
    setManualCaptureDate(capturedAt ? capturedAt.slice(0, 10) : '');
    setVisualFlowStep('preview');
  }

  async function savePendingPhoto() {
    if (!pendingPhoto || isSavingPhoto) {
      return;
    }

    const capturedAt =
      pendingPhoto.capturedAt ?? buildManualCaptureDate(manualCaptureDate) ?? undefined;

    if (!capturedAt) {
      Alert.alert('Capture date needed', 'Enter the original capture date as YYYY-MM-DD before saving.');
      return;
    }

    Keyboard.dismiss();
    setIsSavingPhoto(true);

    try {
      const photoId = createVisualProgressPhotoId(new Date(capturedAt));
      const localFileUri = await saveVisualProgressImageToPrivateStorage({
        photoId,
        sourceUri: pendingPhoto.uri,
      });
      const photoMetadata = createVisualProgressPhotoMetadata({
        id: photoId,
        localFileUri,
        capturedAt,
        angle: selectedAngle,
        customAngleLabel: selectedAngle === 'custom' ? customAngleLabel.trim() : undefined,
        note: photoNote.trim() || undefined,
        source: pendingPhoto.source,
        captureContext: {
          forgeScore: summary.officialForgeScore,
          projectedForgeScore: summary.projectedForgeScore,
          averageCompletion: summary.averageCompletion,
          milestone: summary.identityFoundation.currentStage.name,
          currentStreak: summary.currentStreak,
          promisesKept: summary.promisesKept,
        },
      });
      const nextData = {
        ...forgeData,
        visualProgressPhotos: [...forgeData.visualProgressPhotos, photoMetadata],
      };

      await persistForgeData(nextData);
      setSelectedPhotoId(photoMetadata.id);
      resetVisualFlow();
    } catch {
      Alert.alert('Photo not saved', 'Forge could not save this photo. Please try again.');
    } finally {
      setIsSavingPhoto(false);
    }
  }

  async function saveSelectedPhotoMetadata() {
    const photoIdToUpdate = selectedPhotoId;

    if (!photoIdToUpdate) {
      return;
    }

    Keyboard.dismiss();
    logVisualProgressDiagnostic('save metadata target', { saveTargetId: photoIdToUpdate });

    const nextData = {
      ...forgeData,
      visualProgressPhotos: updateVisualProgressPhotoMetadata(
        forgeData.visualProgressPhotos,
        photoIdToUpdate,
        {
          angle: selectedAngle,
          customAngleLabel: selectedAngle === 'custom' ? customAngleLabel.trim() : undefined,
          note: photoNote.trim() || undefined,
        }
      ),
    };

    await persistForgeData(nextData);
  }

  async function saveSelectedPhotoMetadataAndClose() {
    try {
      await saveSelectedPhotoMetadata();
      closePhotoEditor();
    } catch {
      Alert.alert('Photo not updated', 'Forge could not save these photo changes. Please try again.');
    }
  }

  function selectPhotoDetails(photoId: string) {
    logVisualProgressDiagnostic('thumbnail pressed', { pressedPhotoId: photoId });
    setSelectedPhotoId(photoId);
    setIsPhotoActionOpen(true);
  }

  function openPhotoEditor(photoId: string) {
    const photo = forgeData.visualProgressPhotos.find(
      (currentPhoto) => currentPhoto.id === photoId && !currentPhoto.deletedAt
    );

    if (!photo) {
      logVisualProgressDiagnostic('edit target missing', { editTargetId: photoId });
      setSelectedPhotoId(undefined);
      resetVisualFlow();
      return;
    }

    logVisualProgressDiagnostic('edit opened', { editTargetId: photo.id });
    setSelectedPhotoId(photo.id);
    setSelectedAngle(photo.angle);
    setCustomAngleLabel(photo.customAngleLabel ?? '');
    setPhotoNote(photo.note ?? '');
    setIsPhotoActionOpen(false);
    setVisualFlowStep('details');
  }

  function confirmDeleteSelectedPhoto() {
    const photoIdToDelete = selectedPhotoId;
    const photoToDelete = photoIdToDelete
      ? forgeData.visualProgressPhotos.find(
          (photo) => photo.id === photoIdToDelete && !photo.deletedAt
        )
      : undefined;

    if (!photoToDelete) {
      logVisualProgressDiagnostic('delete target missing', { deleteTargetId: photoIdToDelete });
      setSelectedPhotoId(undefined);
      return;
    }

    const photoIdToDeleteNow = photoToDelete.id;
    const fileUriToDelete = photoToDelete.localFileUri;

    logVisualProgressDiagnostic('delete confirmation target', {
      deleteTargetId: photoIdToDeleteNow,
      deleteTargetFileUri: fileUriToDelete,
    });

    Alert.alert(
      'Delete this photo?',
      'This permanently deletes the private image file from Forge. Your other photos and Forge history will remain.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Photo',
          style: 'destructive',
          onPress: async () => {
            setIsDeletingPhoto(true);
            try {
              await deleteVisualProgressImageFile(fileUriToDelete);
            } catch {
              // Missing or inaccessible files should not keep stale metadata in the gallery.
            }

            try {
              const nextData = {
                ...forgeData,
                visualProgressPhotos: deleteVisualProgressPhotoMetadata(
                  forgeData.visualProgressPhotos,
                  photoIdToDeleteNow
                ),
              };

              await persistForgeData(nextData);
              setSelectedPhotoId(undefined);
              setIsPhotoActionOpen(false);
              resetVisualFlow();
            } catch {
              Alert.alert('Photo not deleted', 'Forge could not update local photo metadata.');
            } finally {
              setIsDeletingPhoto(false);
            }
          },
        },
      ]
    );
  }

  useEffect(() => {
    if (!selectedPhotoId || selectedPhoto) {
      return;
    }

    setSelectedPhotoId(undefined);
    setIsPhotoActionOpen(false);
    setIsVisualProgressDetailsOpen(false);

    if (visualFlowStep === 'details') {
      resetVisualFlow();
    }
  }, [selectedPhoto, selectedPhotoId, visualFlowStep]);

  useEffect(() => {
    if (!__DEV__) {
      return;
    }

    console.info('[Visual Progress Diagnostics]', {
      event: 'rendered thumbnails',
      galleryFilter,
      selectedPhotoId,
      selectedPhotoIdResolved: selectedPhoto?.id,
      renderedThumbnailIds: filteredPhotos.map((photo) => photo.id),
      renderedThumbnailUris: filteredPhotos.map((photo) => photo.localFileUri),
    });
  }, [filteredPhotoDiagnosticKey, filteredPhotos, galleryFilter, selectedPhoto?.id, selectedPhotoId]);

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic">
        <View style={styles.header}>
          <ThemedText style={styles.identityTitle}>Journey</ThemedText>
          <ThemedText style={[styles.identityLine, { color: quietTextColor }]}>
            How far you&apos;ve come.
          </ThemedText>
          <ThemedText style={styles.consistencyLine}>
            Consistency built this.
          </ThemedText>
        </View>

        <View style={[styles.visualProgressCard, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.cardHeader}>
            <View>
              <ThemedText style={styles.eyebrow}>VISUAL PROGRESS</ThemedText>
              <ThemedText style={styles.cardTitle}>Visual Progress</ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsPrivacyInfoOpen(true)}
              style={styles.privacyLink}>
              <ThemedText style={styles.privacyLinkText}>Private on this device ⓘ</ThemedText>
            </Pressable>
          </View>

          <View style={styles.compactSummaryRow}>
            <CompactSummaryItem label="Photos" value={String(summary.visualProgress.photoCount)} />
            <CompactSummaryItem
              label="Latest"
              value={latestPhoto ? formatDate(latestPhoto.capturedAt) : 'None yet'}
            />
          </View>

          {documentedAngles.length > 0 && (
            <ThemedText style={[styles.compactMeta, { color: quietTextColor }]}>
              Angles: {documentedAngles.slice(0, 4).join(', ')}
              {documentedAngles.length > 4 ? ' +' : ''}
            </ThemedText>
          )}

          {compactPreviewPhotos.length > 0 && (
            <View style={styles.compactThumbnailRow}>
              {compactPreviewPhotos.map((photo) => (
                <Pressable
                  accessibilityRole="button"
                  key={photo.id}
                  onPress={() => selectPhotoDetails(photo.id)}
                  style={({ pressed }) => [
                    styles.compactThumbnailButton,
                    compactPreviewPhotos.length === 1 && styles.compactThumbnailButtonSingle,
                    compactPreviewPhotos.length === 2 && styles.compactThumbnailButtonDouble,
                    compactPreviewPhotos.length === 3 && styles.compactThumbnailButtonTriple,
                    { borderColor },
                    pressed && styles.pressed,
                  ]}>
                  <Image
                    contentFit="cover"
                    source={{ uri: photo.localFileUri }}
                    style={[
                      styles.compactThumbnail,
                      compactPreviewPhotos.length === 1 && styles.compactThumbnailSingle,
                    ]}
                  />
                </Pressable>
              ))}
            </View>
          )}

          {summary.visualProgress.photoCount === 0 && (
            <ThemedText style={[styles.emptyTimelineText, { color: quietTextColor }]}>
              No photos added yet. Camera coming next.
            </ThemedText>
          )}

          <View style={styles.compactActionRow}>
            <Pressable
              accessibilityRole="button"
              onPress={openVisualProgressFlow}
              style={({ pressed }) => [
                styles.primaryPhotoButton,
                styles.compactActionButton,
                pressed && styles.pressed,
              ]}>
              <ThemedText style={styles.primaryPhotoButtonText}>Add Progress Photo</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsVisualProgressDetailsOpen(true)}
              style={({ pressed }) => [
                styles.secondaryPhotoButton,
                styles.compactActionButton,
                pressed && styles.pressed,
              ]}>
              <ThemedText style={styles.secondaryPhotoButtonText}>View Photos</ThemedText>
            </Pressable>
          </View>
        </View>

        <View style={[styles.card, styles.journeyCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={styles.journeySectionTitle}>Evidence Timeline</ThemedText>
          {summary.journeyTimeline.length === 0 ? (
            <View style={[styles.emptyTimeline, { backgroundColor: mutedSurface }]}>
              <ThemedText style={[styles.emptyTimelineText, { color: quietTextColor }]}>
                Your journey is just beginning.
              </ThemedText>
            </View>
          ) : (
            <View style={styles.timelineList}>
              {summary.journeyTimeline.map((event) => (
                <TimelineEventItem
                  key={event.id}
                  borderColor={borderColor}
                  event={event}
                  quietTextColor={quietTextColor}
                />
              ))}
            </View>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.cardHeader}>
            <View>
              <ThemedText style={styles.eyebrow}>MILESTONES</ThemedText>
              <ThemedText style={styles.cardTitle}>Milestone history</ThemedText>
            </View>
          </View>

          {summary.hasEarnedMilestone ? (
            <>
              <View style={styles.titleRow}>
                <TitleSummary label="Highest Title Earned" value={summary.highestMilestoneEarned} />
              </View>

              <View style={styles.milestoneList}>
                {milestones.map((milestone) => (
                  <View
                    key={milestone.name}
                    style={[
                      styles.milestoneItem,
                      { borderColor: isDark ? '#38312C' : '#F0E5DC' },
                    ]}>
                    <View style={styles.milestoneTopRow}>
                      <ThemedText style={styles.milestoneTitle}>{milestone.name}</ThemedText>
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
                      {milestone.shortDescription}
                    </ThemedText>
                    <ThemedText style={styles.earnedDate}>
                      Earned: {milestone.isEarned ? 'Earned locally' : 'Not earned yet'}
                    </ThemedText>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <ThemedText style={[styles.journeyDescription, { color: quietTextColor }]}>
              No milestones earned yet. Your earned stages will appear here over time.
            </ThemedText>
          )}
        </View>

        <View style={[styles.playbackCard, { backgroundColor: cardColor, borderColor }]}>
          <View>
            <ThemedText style={styles.journeySectionTitle}>Journey Playback</ThemedText>
            <ThemedText style={[styles.journeyDescription, { color: quietTextColor }]}>
              Watch your progress unfold over time.
            </ThemedText>
          </View>
          <View style={[styles.comingSoonPill, { backgroundColor: mutedSurface }]}>
            <ThemedText style={styles.comingSoonText}>Coming Soon</ThemedText>
          </View>
        </View>

      </ScrollView>

      <Modal
        animationType="slide"
        transparent
        visible={isVisualProgressDetailsOpen && !isPhotoActionOpen && !isVisualFlowVisible}
        onRequestClose={closeVisualProgressDetails}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.visualModal, { backgroundColor: cardColor, borderColor }]}>
            <ScrollView
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeaderRow}>
                <View>
                  <ThemedText style={styles.cardTitle}>Visual Progress</ThemedText>
                  <ThemedText style={[styles.journeyDescription, { color: quietTextColor }]}>
                    Gallery, comparisons, and private photo details.
                  </ThemedText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={closeVisualProgressDetails}
                  style={styles.closeButton}>
                  <ThemedText style={styles.secondaryPhotoButtonText}>Close</ThemedText>
                </Pressable>
              </View>

              <View style={[styles.privacyCompactPanel, { backgroundColor: mutedSurface }]}>
                <ThemedText style={styles.privacyPromise}>Your photos belong to you.</ThemedText>
                <ThemedText style={[styles.emptyTimelineText, { color: quietTextColor }]}>
                  Stored privately on this device. Never shared, uploaded automatically, analyzed by AI,
                  or used for advertising.
                </ThemedText>
              </View>

              <View style={styles.journeySection}>
                <ThemedText style={styles.journeySectionTitle}>Gallery</ThemedText>
                <View style={styles.comparisonGrid}>
                  {summary.visualProgress.gallery.filters.map((filter) => (
                    <Pressable
                      accessibilityRole="button"
                      key={filter}
                      onPress={() => setGalleryFilter(filter)}
                      style={[
                        styles.disabledComparisonPill,
                        {
                          borderColor,
                          backgroundColor: galleryFilter === filter ? PRIMARY_ORANGE : mutedSurface,
                        },
                      ]}>
                      <ThemedText
                        style={[
                          styles.disabledComparisonText,
                          { color: galleryFilter === filter ? '#FFFFFF' : quietTextColor },
                        ]}>
                        {formatGalleryFilter(filter)}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
                {filteredPhotos.length === 0 ? (
                  <ThemedText style={[styles.emptyTimelineText, { color: quietTextColor }]}>
                    No photos in this filter yet.
                  </ThemedText>
                ) : (
                  <View style={styles.galleryGrid}>
                    {filteredPhotos.map((photo) => (
                        <Pressable
                          accessibilityRole="button"
                          key={photo.id}
                          onPress={() => selectPhotoDetails(photo.id)}
                          style={({ pressed }) => [
                            styles.galleryItem,
                            { borderColor },
                            pressed && styles.pressed,
                          ]}>
                          <Image source={{ uri: photo.localFileUri }} style={styles.galleryImage} />
                          <ThemedText style={styles.galleryDate}>{formatDate(photo.capturedAt)}</ThemedText>
                          <ThemedText style={[styles.galleryMeta, { color: quietTextColor }]}>
                            {getAngleLabel(photo.angle, photo.customAngleLabel)} · Score {photo.forgeScoreAtCapture}
                          </ThemedText>
                          {photo.note ? (
                            <ThemedText
                              numberOfLines={1}
                              style={[styles.galleryNotePreview, { color: quietTextColor }]}>
                              {photo.note}
                            </ThemedText>
                          ) : null}
                          <View style={styles.galleryCardFooter}>
                            <ThemedText style={styles.galleryViewText}>View</ThemedText>
                            <ThemedText style={styles.galleryViewText}>›</ThemedText>
                          </View>
                        </Pressable>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.journeySection}>
                <ThemedText style={styles.journeySectionTitle}>Comparison Controls</ThemedText>
                <View style={styles.comparisonGrid}>
                  {summary.visualProgress.comparisonWindows.map((window) => (
                    <ComparisonWindowPill
                      key={window}
                      borderColor={borderColor}
                      label={window}
                      photos={forgeData.visualProgressPhotos}
                      quietTextColor={quietTextColor}
                      surfaceColor={mutedSurface}
                    />
                  ))}
                </View>
              </View>

            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={isPhotoActionOpen && selectedPhoto !== undefined && !isVisualFlowVisible}
        onRequestClose={closePhotoAction}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.visualModal, { backgroundColor: cardColor, borderColor }]}>
            {selectedPhoto && (
              <ScrollView
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}>
                <ThemedText style={styles.cardTitle}>Photo Details</ThemedText>
                <Image source={{ uri: selectedPhoto.localFileUri }} style={styles.detailsImage} />
                <View style={styles.detailsActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openPhotoEditor(selectedPhoto.id)}
                    style={styles.secondaryPhotoButton}>
                    <ThemedText style={styles.secondaryPhotoButtonText}>Edit</ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isDeletingPhoto}
                    onPress={confirmDeleteSelectedPhoto}
                    style={[styles.deletePhotoButton, { borderColor: '#B3261E' }]}>
                    <ThemedText style={styles.deletePhotoButtonText}>
                      {isDeletingPhoto ? 'Deleting...' : 'Delete'}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={closePhotoAction}
                    style={styles.primaryPhotoButton}>
                    <ThemedText style={styles.primaryPhotoButtonText}>Close</ThemedText>
                  </Pressable>
                </View>
                <View style={styles.photoSummaryGrid}>
                  <PhotoSummaryItem label="Date" value={formatDate(selectedPhoto.capturedAt)} />
                  <PhotoSummaryItem
                    label="Angle"
                    value={getAngleLabel(selectedPhoto.angle, selectedPhoto.customAngleLabel)}
                  />
                  <PhotoSummaryItem
                    label="Forge Score"
                    value={String(selectedPhoto.forgeScoreAtCapture)}
                  />
                  <PhotoSummaryItem
                    label="Average Completion"
                    value={`${selectedPhoto.averageCompletionAtCapture}%`}
                  />
                  <PhotoSummaryItem label="Stage" value={selectedPhoto.milestoneAtCapture} />
                  <PhotoSummaryItem
                    label="Streak"
                    value={formatDays(selectedPhoto.currentStreakAtCapture)}
                  />
                  <PhotoSummaryItem
                    label="Promises Kept"
                    value={String(selectedPhoto.promisesKeptAtCapture)}
                  />
                </View>
                <ThemedText style={[styles.journeyDescription, { color: quietTextColor }]}>
                  {selectedPhoto.note || 'No note yet.'}
                </ThemedText>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        transparent
        visible={isPrivacyInfoOpen}
        onRequestClose={() => setIsPrivacyInfoOpen(false)}>
        <View style={styles.centeredBackdrop}>
          <View style={[styles.privacyModal, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.cardTitle}>Private on this device</ThemedText>
            <View style={styles.privacyList}>
              <PrivacyPoint text="Your photos belong to you." />
              <PrivacyPoint text="Stored privately on this device." />
              <PrivacyPoint text="Never shared with accountability partners." />
              <PrivacyPoint text="Never uploaded automatically." />
              <PrivacyPoint text="Never analyzed by AI." />
              <PrivacyPoint text="Future cloud backup requires explicit permission." />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsPrivacyInfoOpen(false)}
              style={styles.primaryPhotoButton}>
              <ThemedText style={styles.primaryPhotoButtonText}>Done</ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={isVisualFlowVisible}
        onRequestClose={visualFlowStep === 'details' ? closePhotoEditor : resetVisualFlow}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.visualModal, { backgroundColor: cardColor, borderColor }]}>
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
              style={styles.keyboardSheet}>
            {visualFlowStep === 'source' && (
              <View style={styles.modalContent}>
                <ThemedText style={styles.cardTitle}>Add Progress Photo</ThemedText>
                <ThemedText style={[styles.journeyDescription, { color: quietTextColor }]}>
                  Choose an angle first. Forge saves only a private compressed copy inside the app.
                </ThemedText>
                <AngleSelector
                  customAngleLabel={customAngleLabel}
                  onCustomAngleLabelChange={setCustomAngleLabel}
                  onSelectAngle={setSelectedAngle}
                  selectedAngle={selectedAngle}
                  textColor={quietTextColor}
                />
                <Pressable style={styles.primaryPhotoButton} onPress={requestCameraAndOpen}>
                  <ThemedText style={styles.primaryPhotoButtonText}>Take Photo</ThemedText>
                </Pressable>
                <Pressable style={styles.secondaryPhotoButton} onPress={choosePhotoFromLibrary}>
                  <ThemedText style={styles.secondaryPhotoButtonText}>Choose from Photos</ThemedText>
                </Pressable>
                <Pressable style={styles.cancelButton} onPress={resetVisualFlow}>
                  <ThemedText style={[styles.disabledComparisonText, { color: quietTextColor }]}>
                    Cancel
                  </ThemedText>
                </Pressable>
              </View>
            )}

            {visualFlowStep === 'camera' && (
              <View style={styles.cameraFlow}>
                <View style={styles.cameraPreviewFrame}>
                  <CameraView ref={cameraRef} facing="back" mode="picture" style={styles.cameraPreview} />
                  {canShowGhostOverlay && (
                    <Image
                      contentFit="contain"
                      onError={() =>
                        setMissingGhostOverlayPhotoId(ghostOverlayReference.photo.id)
                      }
                      source={{ uri: ghostOverlayReference.photo.localFileUri }}
                      style={[
                        styles.ghostOverlayImage,
                        {
                          opacity: ghostOverlayOpacity,
                          transform: [{ scaleX: isGhostOverlayMirrored ? -1 : 1 }],
                        },
                      ]}
                    />
                  )}
                  <View pointerEvents="none" style={styles.alignmentGuideLayer}>
                    <View style={styles.verticalGuideLine} />
                    <View style={[styles.horizontalGuideLine, styles.headGuideLine]} />
                    <View style={[styles.horizontalGuideLine, styles.centerGuideLine]} />
                    <View style={[styles.horizontalGuideLine, styles.feetGuideLine]} />
                    <View style={styles.bodyPositionFrame} />
                  </View>
                  {ghostOverlayReference && ghostOverlayReference.photo.id !== missingGhostOverlayPhotoId && (
                    <View style={styles.overlayReferenceBadge}>
                      <ThemedText style={styles.overlayReferenceText}>
                        Aligning with {formatDate(ghostOverlayReference.photo.capturedAt)} ·{' '}
                        {getAngleLabel(
                          ghostOverlayReference.photo.angle,
                          ghostOverlayReference.photo.customAngleLabel
                        )}{' '}
                        · {formatDays(ghostOverlayReference.daysSince)}
                      </ThemedText>
                    </View>
                  )}
                </View>
                <View style={styles.overlayControlPanel}>
                  <Pressable
                    accessibilityRole="switch"
                    accessibilityState={{ checked: isGhostOverlayEnabled }}
                    disabled={!ghostOverlayReference}
                    onPress={() => setIsGhostOverlayEnabled((isEnabled) => !isEnabled)}
                    style={[
                      styles.overlayControlButton,
                      !ghostOverlayReference && styles.overlayControlDisabled,
                    ]}>
                    <ThemedText style={styles.overlayControlText}>
                      Overlay {isGhostOverlayEnabled ? 'On' : 'Off'}
                    </ThemedText>
                  </Pressable>
                  <View style={styles.opacityControlGroup}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={!ghostOverlayReference}
                      onPress={() => adjustGhostOverlayOpacity('down')}
                      style={[
                        styles.opacityButton,
                        !ghostOverlayReference && styles.overlayControlDisabled,
                      ]}>
                      <ThemedText style={styles.overlayControlText}>-</ThemedText>
                    </Pressable>
                    <ThemedText style={styles.overlayControlText}>
                      {Math.round(ghostOverlayOpacity * 100)}%
                    </ThemedText>
                    <Pressable
                      accessibilityRole="button"
                      disabled={!ghostOverlayReference}
                      onPress={() => adjustGhostOverlayOpacity('up')}
                      style={[
                        styles.opacityButton,
                        !ghostOverlayReference && styles.overlayControlDisabled,
                      ]}>
                      <ThemedText style={styles.overlayControlText}>+</ThemedText>
                    </Pressable>
                  </View>
                  <Pressable
                    accessibilityRole="switch"
                    accessibilityState={{ checked: isGhostOverlayMirrored }}
                    disabled={!ghostOverlayReference}
                    onPress={() => setIsGhostOverlayMirrored((isMirrored) => !isMirrored)}
                    style={[
                      styles.overlayControlButton,
                      !ghostOverlayReference && styles.overlayControlDisabled,
                    ]}>
                    <ThemedText style={styles.overlayControlText}>
                      Mirror {isGhostOverlayMirrored ? 'On' : 'Off'}
                    </ThemedText>
                  </Pressable>
                </View>
                {!ghostOverlayReference && (
                  <ThemedText style={[styles.overlayHintText, { color: quietTextColor }]}>
                    No prior {getAngleLabel(selectedAngle, customAngleLabel)} photo yet. Guides are still on.
                  </ThemedText>
                )}
                <View style={styles.cameraControls}>
                  <Pressable style={styles.secondaryPhotoButton} onPress={() => setVisualFlowStep('source')}>
                    <ThemedText style={styles.secondaryPhotoButtonText}>Cancel</ThemedText>
                  </Pressable>
                  <Pressable style={styles.primaryPhotoButton} onPress={takePhoto}>
                    <ThemedText style={styles.primaryPhotoButtonText}>
                      {isTakingPhoto ? 'Taking...' : 'Capture'}
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            )}

            {visualFlowStep === 'preview' && pendingPhoto && (
              <ScrollView
                contentContainerStyle={styles.modalScrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <ThemedText style={styles.cardTitle}>Use this photo?</ThemedText>
                <Image source={{ uri: pendingPhoto.uri }} style={styles.previewImage} />
                <ThemedText style={[styles.journeyDescription, { color: quietTextColor }]}>
                  Angle: {getAngleLabel(selectedAngle, customAngleLabel)}
                </ThemedText>
                {pendingPhoto.requiresManualDate && (
                  <View style={styles.inputBlock}>
                    <ThemedText style={styles.identityLabel}>Original capture date</ThemedText>
                    <TextInput
                      autoCapitalize="none"
                      inputMode="numeric"
                      onChangeText={setManualCaptureDate}
                      onSubmitEditing={Keyboard.dismiss}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={quietTextColor}
                      returnKeyType="done"
                      style={[styles.textInput, { borderColor, color: isDark ? '#FFFFFF' : '#1F1A17' }]}
                      value={manualCaptureDate}
                    />
                  </View>
                )}
                <View style={styles.inputBlock}>
                  <ThemedText style={styles.identityLabel}>Note</ThemedText>
                  <TextInput
                    blurOnSubmit
                    multiline
                    onChangeText={setPhotoNote}
                    onSubmitEditing={Keyboard.dismiss}
                    placeholder="Optional note"
                    placeholderTextColor={quietTextColor}
                    returnKeyType="done"
                    style={[styles.textArea, { borderColor, color: isDark ? '#FFFFFF' : '#1F1A17' }]}
                    value={photoNote}
                  />
                </View>
                <Pressable style={styles.keyboardDoneButton} onPress={Keyboard.dismiss}>
                  <ThemedText style={styles.secondaryPhotoButtonText}>Done Editing</ThemedText>
                </Pressable>
                <View style={styles.detailsActions}>
                  <Pressable
                    style={styles.secondaryPhotoButton}
                    onPress={() =>
                      pendingPhoto.source === 'camera'
                        ? setVisualFlowStep('camera')
                        : setVisualFlowStep('source')
                    }>
                    <ThemedText style={styles.secondaryPhotoButtonText}>Retake</ThemedText>
                  </Pressable>
                  <Pressable style={styles.primaryPhotoButton} onPress={savePendingPhoto}>
                    <ThemedText style={styles.primaryPhotoButtonText}>
                      {isSavingPhoto ? 'Saving...' : 'Use Photo'}
                    </ThemedText>
                  </Pressable>
                </View>
              </ScrollView>
            )}

            {visualFlowStep === 'details' && selectedPhoto && (
              <ScrollView
                contentContainerStyle={styles.modalScrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <ThemedText style={styles.cardTitle}>Edit Photo Metadata</ThemedText>
                <AngleSelector
                  customAngleLabel={customAngleLabel}
                  onCustomAngleLabelChange={setCustomAngleLabel}
                  onSelectAngle={setSelectedAngle}
                  selectedAngle={selectedAngle}
                  textColor={quietTextColor}
                />
                <View style={styles.inputBlock}>
                  <ThemedText style={styles.identityLabel}>Note</ThemedText>
                  <TextInput
                    blurOnSubmit
                    multiline
                    onChangeText={setPhotoNote}
                    onSubmitEditing={Keyboard.dismiss}
                    placeholder="Optional note"
                    placeholderTextColor={quietTextColor}
                    returnKeyType="done"
                    style={[styles.textArea, { borderColor, color: isDark ? '#FFFFFF' : '#1F1A17' }]}
                    value={photoNote}
                  />
                </View>
                <Pressable style={styles.keyboardDoneButton} onPress={Keyboard.dismiss}>
                  <ThemedText style={styles.secondaryPhotoButtonText}>Done Editing</ThemedText>
                </Pressable>
                <View style={styles.detailsActions}>
                  <Pressable style={styles.secondaryPhotoButton} onPress={closePhotoEditor}>
                    <ThemedText style={styles.secondaryPhotoButtonText}>Cancel</ThemedText>
                  </Pressable>
                  <Pressable
                    style={styles.primaryPhotoButton}
                    onPress={saveSelectedPhotoMetadataAndClose}>
                    <ThemedText style={styles.primaryPhotoButtonText}>Save</ThemedText>
                  </Pressable>
                </View>
              </ScrollView>
            )}
            </KeyboardAvoidingView>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

function formatDays(value: number) {
  return `${value} ${value === 1 ? 'day' : 'days'}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function AngleSelector({
  customAngleLabel,
  onCustomAngleLabelChange,
  onSelectAngle,
  selectedAngle,
  textColor,
}: {
  customAngleLabel: string;
  onCustomAngleLabelChange: (value: string) => void;
  onSelectAngle: (value: VisualProgressPhotoAngle) => void;
  selectedAngle: VisualProgressPhotoAngle;
  textColor: string;
}) {
  return (
    <View style={styles.inputBlock}>
      <ThemedText style={styles.identityLabel}>Angle</ThemedText>
      <View style={styles.comparisonGrid}>
        {visualProgressAngles.map((angle) => (
          <Pressable
            accessibilityRole="button"
            key={angle}
            onPress={() => onSelectAngle(angle)}
            style={[
              styles.anglePill,
              selectedAngle === angle && styles.anglePillSelected,
            ]}>
            <ThemedText
              style={[
                styles.disabledComparisonText,
                { color: selectedAngle === angle ? '#FFFFFF' : textColor },
              ]}>
              {getAngleLabel(angle)}
            </ThemedText>
          </Pressable>
        ))}
      </View>
      {selectedAngle === 'custom' && (
        <TextInput
          onChangeText={onCustomAngleLabelChange}
          onSubmitEditing={Keyboard.dismiss}
          placeholder="Custom angle label"
          placeholderTextColor={textColor}
          returnKeyType="done"
          style={[styles.textInput, { borderColor: '#D8CEC5', color: textColor }]}
          value={customAngleLabel}
        />
      )}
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

function CompactSummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.compactSummaryItem}>
      <ThemedText style={styles.compactSummaryValue}>{value}</ThemedText>
      <ThemedText style={styles.compactSummaryLabel}>{label}</ThemedText>
    </View>
  );
}

function formatGalleryFilter(filter: string) {
  return filter === 'all' ? 'All' : `${filter.charAt(0).toUpperCase()}${filter.slice(1)}`;
}

function getComparisonWindowKey(label: string): VisualProgressComparisonWindow {
  switch (label) {
    case '30 Days':
      return '30-days';
    case '60 Days':
      return '60-days';
    case '90 Days':
      return '90-days';
    case '180 Days':
      return '180-days';
    case '1 Year':
      return '1-year';
    default:
      return 'custom';
  }
}

function PhotoSummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.photoSummaryItem}>
      <ThemedText style={styles.photoSummaryValue}>{value}</ThemedText>
      <ThemedText style={styles.photoSummaryLabel}>{label}</ThemedText>
    </View>
  );
}

function ComparisonWindowPill({
  borderColor,
  label,
  photos,
  quietTextColor,
  surfaceColor,
}: {
  borderColor: string;
  label: string;
  photos: VisualProgressPhoto[];
  quietTextColor: string;
  surfaceColor: string;
}) {
  const comparison = findVisualProgressComparison({
    photos,
    window: getComparisonWindowKey(label),
  });

  return (
    <View
      style={[
        styles.disabledComparisonPill,
        { borderColor, backgroundColor: comparison ? 'rgba(232, 93, 4, 0.12)' : surfaceColor },
      ]}>
      <ThemedText style={[styles.disabledComparisonText, { color: quietTextColor }]}>
        {label} {comparison ? 'Ready' : 'Unavailable'}
      </ThemedText>
    </View>
  );
}

function TimelineEventItem({
  borderColor,
  event,
  quietTextColor,
}: {
  borderColor: string;
  event: ForgeJourneyTimelineEvent;
  quietTextColor: string;
}) {
  return (
    <View style={[styles.timelineEvent, { borderColor }]}>
      <View style={styles.timelineDot} />
      <View style={styles.timelineEventBody}>
        <ThemedText style={styles.timelineDate}>{event.date}</ThemedText>
        <ThemedText style={styles.timelineTitle}>{event.title}</ThemedText>
        <ThemedText style={[styles.timelineDescription, { color: quietTextColor }]}>
          {event.description}
        </ThemedText>
      </View>
    </View>
  );
}

function PrivacyPoint({ text }: { text: string }) {
  return (
    <View style={styles.privacyPoint}>
      <View style={styles.privacyDot} />
      <ThemedText style={styles.privacyText}>{text}</ThemedText>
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
  identityCard: {
    gap: 18,
  },
  nextMilestoneCard: {
    gap: 14,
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
  identityStageBlock: {
    gap: 7,
  },
  identityLabel: {
    color: PRIMARY_ORANGE,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  identityStageName: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 34,
  },
  identityDescription: {
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 21,
  },
  identityMeaning: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  identityQuote: {
    color: PRIMARY_ORANGE,
    fontSize: 13,
    fontStyle: 'italic',
    fontWeight: '800',
    lineHeight: 19,
  },
  stageProgressBlock: {
    gap: 8,
  },
  stageProgressHeader: {
    gap: 4,
  },
  stageProgressCount: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 15,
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
  nextMilestoneBody: {
    gap: 12,
  },
  nextMilestoneText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
    marginTop: 4,
  },
  nextMilestoneProgress: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 18,
    fontWeight: '900',
    marginTop: 4,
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
    gap: 18,
  },
  journeyDescription: {
    fontSize: 14,
    lineHeight: 21,
  },
  journeyOverviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  journeyOverviewItem: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 76,
    justifyContent: 'center',
    borderRadius: 14,
    padding: 12,
  },
  journeyOverviewValue: {
    fontSize: 19,
    fontWeight: '900',
    lineHeight: 24,
  },
  consistencyLine: {
    color: PRIMARY_ORANGE,
    fontSize: 13,
    fontWeight: '900',
  },
  journeySection: {
    gap: 10,
  },
  journeySectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 21,
  },
  emptyTimeline: {
    borderRadius: 14,
    padding: 13,
  },
  emptyTimelineText: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 19,
  },
  timelineList: {
    gap: 9,
  },
  timelineEvent: {
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  timelineDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
    backgroundColor: HIGHLIGHT_ORANGE,
    marginTop: 5,
  },
  timelineEventBody: {
    flex: 1,
    gap: 3,
  },
  timelineDate: {
    color: PRIMARY_ORANGE,
    fontSize: 11,
    fontWeight: '900',
  },
  timelineTitle: {
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 19,
  },
  timelineDescription: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  visualProgressCard: {
    borderWidth: 1,
    borderRadius: 16,
    gap: 12,
    padding: 14,
  },
  compactSummaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  compactSummaryItem: {
    flex: 1,
    borderRadius: 14,
    padding: 11,
    backgroundColor: 'rgba(232, 93, 4, 0.08)',
  },
  compactSummaryValue: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 20,
  },
  compactSummaryLabel: {
    fontSize: 11,
    fontWeight: '900',
    lineHeight: 15,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  compactMeta: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
  },
  compactThumbnailRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  compactThumbnailButton: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 12,
  },
  compactThumbnailButtonSingle: {
    aspectRatio: 1.55,
  },
  compactThumbnailButtonDouble: {
    aspectRatio: 1,
  },
  compactThumbnailButtonTriple: {
    aspectRatio: 0.86,
  },
  compactThumbnail: {
    width: '100%',
    height: '100%',
    backgroundColor: '#2B2622',
  },
  compactThumbnailSingle: {
    aspectRatio: 1.55,
  },
  compactActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  compactActionButton: {
    flex: 1,
  },
  privacyLink: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: 'rgba(232, 93, 4, 0.1)',
  },
  privacyLinkText: {
    color: PRIMARY_ORANGE,
    fontSize: 11,
    fontWeight: '900',
  },
  visualProgressCount: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 13,
    fontWeight: '900',
    marginTop: 4,
  },
  privacyBlock: {
    gap: 5,
  },
  privacyPromise: {
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 19,
  },
  privacyList: {
    gap: 8,
  },
  privacyPoint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  privacyDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: PRIMARY_ORANGE,
  },
  privacyText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
  },
  emptyPhotoTitle: {
    color: PRIMARY_ORANGE,
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 19,
  },
  photoSummaryGrid: {
    gap: 8,
  },
  photoSummaryItem: {
    borderRadius: 12,
    padding: 11,
    backgroundColor: 'rgba(232, 93, 4, 0.08)',
  },
  photoSummaryValue: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 19,
  },
  photoSummaryLabel: {
    fontSize: 11,
    fontWeight: '900',
    lineHeight: 15,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  disabledPhotoButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderRadius: 14,
  },
  disabledPhotoButtonText: {
    fontSize: 13,
    fontWeight: '900',
  },
  primaryPhotoButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: PRIMARY_ORANGE,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryPhotoButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  secondaryPhotoButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(232, 93, 4, 0.12)',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryPhotoButtonText: {
    color: PRIMARY_ORANGE,
    fontSize: 13,
    fontWeight: '900',
  },
  cancelButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
  },
  deletePhotoButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  deletePhotoButtonText: {
    color: '#B3261E',
    fontSize: 13,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.72,
  },
  comparisonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  disabledComparisonPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  disabledComparisonText: {
    fontSize: 12,
    fontWeight: '900',
  },
  playbackCard: {
    borderWidth: 1,
    borderRadius: 16,
    gap: 12,
    padding: 14,
  },
  galleryGrid: {
    gap: 10,
  },
  galleryItem: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
    paddingBottom: 10,
    zIndex: 0,
  },
  galleryImage: {
    width: '100%',
    aspectRatio: 1.32,
    backgroundColor: '#2B2622',
  },
  galleryDate: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 12,
    fontWeight: '900',
    marginTop: 8,
    paddingHorizontal: 9,
  },
  galleryMeta: {
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 15,
    marginTop: 3,
    paddingHorizontal: 9,
  },
  galleryNotePreview: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15,
    marginTop: 4,
    paddingHorizontal: 9,
  },
  galleryCardFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 9,
  },
  galleryViewText: {
    color: HIGHLIGHT_ORANGE,
    fontSize: 12,
    fontWeight: '900',
  },
  detailsBody: {
    gap: 10,
  },
  detailsImage: {
    width: '100%',
    aspectRatio: 0.78,
    borderRadius: 14,
    backgroundColor: '#2B2622',
  },
  detailsActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  centeredBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.46)',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.46)',
  },
  visualModal: {
    maxHeight: '92%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 16,
  },
  keyboardSheet: {
    maxHeight: '100%',
  },
  modalContent: {
    gap: 14,
  },
  modalScrollContent: {
    gap: 14,
    paddingBottom: 18,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  closeButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(232, 93, 4, 0.12)',
  },
  privacyCompactPanel: {
    borderRadius: 14,
    gap: 6,
    padding: 12,
  },
  privacyModal: {
    borderWidth: 1,
    borderRadius: 18,
    gap: 16,
    padding: 18,
  },
  inputBlock: {
    gap: 8,
  },
  textInput: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '700',
  },
  textArea: {
    minHeight: 88,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    textAlignVertical: 'top',
  },
  keyboardDoneButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(232, 93, 4, 0.12)',
  },
  anglePill: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: 'rgba(232, 93, 4, 0.12)',
  },
  anglePillSelected: {
    backgroundColor: PRIMARY_ORANGE,
  },
  cameraFlow: {
    gap: 14,
  },
  cameraPreviewFrame: {
    width: '100%',
    aspectRatio: 0.75,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#2B2622',
  },
  cameraPreview: {
    width: '100%',
    height: '100%',
  },
  ghostOverlayImage: {
    ...StyleSheet.absoluteFillObject,
  },
  alignmentGuideLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  verticalGuideLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: ghostOverlayConfig.guideColor,
  },
  horizontalGuideLine: {
    position: 'absolute',
    left: '12%',
    right: '12%',
    height: 1,
    backgroundColor: ghostOverlayConfig.guideColor,
  },
  headGuideLine: {
    top: '16%',
  },
  centerGuideLine: {
    top: '50%',
    backgroundColor: ghostOverlayConfig.guideAccentColor,
  },
  feetGuideLine: {
    bottom: '12%',
  },
  bodyPositionFrame: {
    position: 'absolute',
    top: '12%',
    bottom: '10%',
    left: '24%',
    right: '24%',
    borderWidth: 1,
    borderRadius: 999,
    borderColor: ghostOverlayConfig.guideColor,
  },
  overlayReferenceBadge: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 10,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
  },
  overlayReferenceText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
  },
  overlayControlPanel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  overlayControlButton: {
    minHeight: 34,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 11,
    backgroundColor: 'rgba(232, 93, 4, 0.12)',
  },
  overlayControlDisabled: {
    opacity: 0.42,
  },
  opacityControlGroup: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(232, 93, 4, 0.12)',
  },
  opacityButton: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(232, 93, 4, 0.16)',
  },
  overlayControlText: {
    color: PRIMARY_ORANGE,
    fontSize: 12,
    fontWeight: '900',
  },
  overlayHintText: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
  },
  cameraControls: {
    flexDirection: 'row',
    gap: 10,
  },
  previewImage: {
    width: '100%',
    aspectRatio: 0.78,
    borderRadius: 16,
    backgroundColor: '#2B2622',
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
