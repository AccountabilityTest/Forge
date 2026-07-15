import { forgeEngineConfig } from './engine-config';
import {
  FORGE_SCHEMA_VERSION,
  type VisualProgressPhoto,
  type VisualProgressPhotoAngle,
  type VisualProgressPhotoSource,
} from './types';

export type VisualProgressComparisonWindow = '30-days' | '60-days' | '90-days' | '180-days' | '1-year' | 'custom';
export type VisualProgressGalleryFilter = 'all' | VisualProgressPhotoAngle;

export type VisualProgressCaptureContext = {
  forgeScore: number;
  projectedForgeScore?: number;
  averageCompletion: number;
  milestone: string;
  currentStreak: number;
  promisesKept: number;
};

export type VisualProgressCreateMetadataInput = {
  id: string;
  localFileUri: string;
  capturedAt: string;
  angle: VisualProgressPhotoAngle;
  customAngleLabel?: string;
  note?: string;
  source: VisualProgressPhotoSource;
  captureContext: VisualProgressCaptureContext;
};

export type VisualProgressMetadataUpdate = {
  capturedAt?: string;
  angle?: VisualProgressPhotoAngle;
  customAngleLabel?: string;
  note?: string;
};

export type VisualProgressComparisonResult = {
  newerPhoto: VisualProgressPhoto;
  olderPhoto: VisualProgressPhoto;
  daysBetween: number;
  forgeScoreDifference: number;
  averageCompletionDifference: number;
  milestoneDifference: {
    newer: string;
    older: string;
    changed: boolean;
  };
  streakDifference: number;
};

export type VisualProgressGallerySummary = {
  photoCount: number;
  latestPhoto?: VisualProgressPhoto;
  availableAngles: VisualProgressPhotoAngle[];
  latestForgeScore: number | null;
  filters: VisualProgressGalleryFilter[];
};

export type VisualProgressPhotoDetails = {
  id: string;
  date: string;
  angle: string;
  note?: string;
  forgeScore: number;
  averageCompletion: number;
  milestone: string;
  streak: number;
  canDelete: boolean;
};

export type VisualProgressSummary = {
  photoCount: number;
  latestPhoto?: VisualProgressPhoto;
  availableAngles: VisualProgressPhotoAngle[];
  latestForgeScore: number | null;
  gallery: VisualProgressGallerySummary;
  selectedDetails?: VisualProgressPhotoDetails;
  playbackPhotos: VisualProgressPhoto[];
  comparisonWindows: typeof forgeEngineConfig.visualProgressComparisonWindows;
  privacyRules: typeof forgeEngineConfig.visualProgressPrivacyRules;
  integrationPoints: typeof forgeEngineConfig.visualProgressIntegrationPoints;
};

export type VisualProgressGhostOverlayReference = {
  photo: VisualProgressPhoto;
  daysSince: number;
};

function clampPercentage(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(Math.round(value), 0), 100);
}

function getTime(value: string) {
  const time = new Date(value).getTime();

  return Number.isFinite(time) ? time : 0;
}

function getDaysBetween(newerDate: string, olderDate: string) {
  return Math.max(Math.round((getTime(newerDate) - getTime(olderDate)) / 86400000), 0);
}

function formatAngle(photo: Pick<VisualProgressPhoto, 'angle' | 'customAngleLabel'>) {
  if (photo.angle === 'custom') {
    return photo.customAngleLabel?.trim() || 'Custom';
  }

  return `${photo.angle.charAt(0).toUpperCase()}${photo.angle.slice(1)}`;
}

function normalizeCustomAngleLabel(value?: string) {
  return value?.trim().toLowerCase().replace(/\s+/g, ' ') ?? '';
}

function getWindowDays(window: VisualProgressComparisonWindow, customDays?: number) {
  switch (window) {
    case '30-days':
      return 30;
    case '60-days':
      return 60;
    case '90-days':
      return 90;
    case '180-days':
      return 180;
    case '1-year':
      return 365;
    case 'custom':
      return customDays && customDays > 0 ? customDays : undefined;
  }
}

export function createVisualProgressPhotoMetadata(
  input: VisualProgressCreateMetadataInput,
  now = new Date()
): VisualProgressPhoto {
  const timestamp = now.toISOString();

  return {
    id: input.id,
    localFileUri: input.localFileUri,
    capturedAt: input.capturedAt,
    angle: input.angle,
    customAngleLabel: input.customAngleLabel,
    note: input.note,
    forgeScoreAtCapture: clampPercentage(input.captureContext.forgeScore),
    projectedForgeScoreAtCapture:
      input.captureContext.projectedForgeScore === undefined
        ? undefined
        : clampPercentage(input.captureContext.projectedForgeScore),
    averageCompletionAtCapture: clampPercentage(input.captureContext.averageCompletion),
    milestoneAtCapture: input.captureContext.milestone,
    currentStreakAtCapture: Math.max(input.captureContext.currentStreak, 0),
    promisesKeptAtCapture: Math.max(input.captureContext.promisesKept, 0),
    source: input.source,
    schemaVersion: FORGE_SCHEMA_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function updateVisualProgressPhotoMetadata(
  photos: VisualProgressPhoto[],
  photoId: string,
  updates: VisualProgressMetadataUpdate,
  now = new Date()
) {
  return photos.map((photo) =>
    photo.id === photoId
      ? {
          ...photo,
          ...updates,
          updatedAt: now.toISOString(),
        }
      : photo
  );
}

export function deleteVisualProgressPhotoMetadata(
  photos: VisualProgressPhoto[],
  photoId: string,
  now = new Date()
) {
  return photos.map((photo) =>
    photo.id === photoId
      ? {
          ...photo,
          deletedAt: now.toISOString(),
          updatedAt: now.toISOString(),
        }
      : photo
  );
}

export function getActiveVisualProgressPhotos(photos: VisualProgressPhoto[]) {
  return photos.filter((photo) => !photo.deletedAt);
}

export function sortVisualProgressPhotos(
  photos: VisualProgressPhoto[],
  direction: 'ascending' | 'descending' = 'descending'
) {
  return [...photos].sort((a, b) =>
    direction === 'ascending'
      ? getTime(a.capturedAt) - getTime(b.capturedAt)
      : getTime(b.capturedAt) - getTime(a.capturedAt)
  );
}

export function filterVisualProgressPhotosByAngle(
  photos: VisualProgressPhoto[],
  filter: VisualProgressGalleryFilter
) {
  return filter === 'all' ? photos : photos.filter((photo) => photo.angle === filter);
}

export function getLatestVisualProgressPhotoByAngle(
  photos: VisualProgressPhoto[],
  angle: VisualProgressPhotoAngle
) {
  return sortVisualProgressPhotos(
    getActiveVisualProgressPhotos(filterVisualProgressPhotosByAngle(photos, angle))
  )[0];
}

export function findVisualProgressGhostOverlayReference({
  angle,
  customAngleLabel,
  photos,
  now = new Date(),
}: {
  angle: VisualProgressPhotoAngle;
  customAngleLabel?: string;
  photos: VisualProgressPhoto[];
  now?: Date;
}): VisualProgressGhostOverlayReference | undefined {
  const normalizedCustomLabel = normalizeCustomAngleLabel(customAngleLabel);
  const matchingPhotos = sortVisualProgressPhotos(getActiveVisualProgressPhotos(photos)).filter(
    (photo) => {
      if (photo.angle !== angle) {
        return false;
      }

      if (angle !== 'custom') {
        return true;
      }

      return (
        normalizedCustomLabel.length === 0 ||
        normalizeCustomAngleLabel(photo.customAngleLabel) === normalizedCustomLabel
      );
    }
  );
  const referencePhoto = matchingPhotos[0];

  if (!referencePhoto) {
    return undefined;
  }

  return {
    photo: referencePhoto,
    daysSince: getDaysBetween(now.toISOString(), referencePhoto.capturedAt),
  };
}

export function getJourneyPlaybackPhotos(photos: VisualProgressPhoto[]) {
  return sortVisualProgressPhotos(getActiveVisualProgressPhotos(photos), 'ascending');
}

export function findVisualProgressComparison({
  angle,
  customDays,
  newerPhotoId,
  photos,
  window,
}: {
  angle?: VisualProgressPhotoAngle;
  customDays?: number;
  newerPhotoId?: string;
  photos: VisualProgressPhoto[];
  window: VisualProgressComparisonWindow;
}): VisualProgressComparisonResult | undefined {
  const targetDays = getWindowDays(window, customDays);

  if (!targetDays) {
    return undefined;
  }

  const activePhotos = sortVisualProgressPhotos(getActiveVisualProgressPhotos(photos));
  const scopedPhotos = angle
    ? activePhotos.filter((photo) => photo.angle === angle)
    : activePhotos;
  const newerPhoto =
    scopedPhotos.find((photo) => photo.id === newerPhotoId) ?? scopedPhotos[0];

  if (!newerPhoto) {
    return undefined;
  }

  const targetTime = getTime(newerPhoto.capturedAt) - targetDays * 86400000;
  const olderPhoto = scopedPhotos
    .filter((photo) => getTime(photo.capturedAt) < getTime(newerPhoto.capturedAt))
    .sort((a, b) => Math.abs(getTime(a.capturedAt) - targetTime) - Math.abs(getTime(b.capturedAt) - targetTime))[0];

  if (!olderPhoto) {
    return undefined;
  }

  return {
    newerPhoto,
    olderPhoto,
    daysBetween: getDaysBetween(newerPhoto.capturedAt, olderPhoto.capturedAt),
    forgeScoreDifference: newerPhoto.forgeScoreAtCapture - olderPhoto.forgeScoreAtCapture,
    averageCompletionDifference:
      newerPhoto.averageCompletionAtCapture - olderPhoto.averageCompletionAtCapture,
    milestoneDifference: {
      newer: newerPhoto.milestoneAtCapture,
      older: olderPhoto.milestoneAtCapture,
      changed: newerPhoto.milestoneAtCapture !== olderPhoto.milestoneAtCapture,
    },
    streakDifference: newerPhoto.currentStreakAtCapture - olderPhoto.currentStreakAtCapture,
  };
}

export function buildVisualProgressGallerySummary(
  photos: VisualProgressPhoto[]
): VisualProgressGallerySummary {
  const activePhotos = sortVisualProgressPhotos(getActiveVisualProgressPhotos(photos));
  const latestPhoto = activePhotos[0];
  const availableAngles = Array.from(new Set(activePhotos.map((photo) => photo.angle))).sort();

  return {
    photoCount: activePhotos.length,
    latestPhoto,
    availableAngles,
    latestForgeScore: latestPhoto?.forgeScoreAtCapture ?? null,
    filters: ['all', 'front', 'side', 'back', 'custom'],
  };
}

export function buildVisualProgressPhotoDetails(
  photo: VisualProgressPhoto | undefined
): VisualProgressPhotoDetails | undefined {
  if (!photo || photo.deletedAt) {
    return undefined;
  }

  return {
    id: photo.id,
    date: photo.capturedAt,
    angle: formatAngle(photo),
    note: photo.note,
    forgeScore: photo.forgeScoreAtCapture,
    averageCompletion: photo.averageCompletionAtCapture,
    milestone: photo.milestoneAtCapture,
    streak: photo.currentStreakAtCapture,
    canDelete: false,
  };
}

export function buildVisualProgressSummary(photos: VisualProgressPhoto[]): VisualProgressSummary {
  const gallery = buildVisualProgressGallerySummary(photos);

  return {
    photoCount: gallery.photoCount,
    latestPhoto: gallery.latestPhoto,
    availableAngles: gallery.availableAngles,
    latestForgeScore: gallery.latestForgeScore,
    gallery,
    selectedDetails: buildVisualProgressPhotoDetails(gallery.latestPhoto),
    playbackPhotos: getJourneyPlaybackPhotos(photos),
    comparisonWindows: forgeEngineConfig.visualProgressComparisonWindows,
    privacyRules: forgeEngineConfig.visualProgressPrivacyRules,
    integrationPoints: forgeEngineConfig.visualProgressIntegrationPoints,
  };
}
