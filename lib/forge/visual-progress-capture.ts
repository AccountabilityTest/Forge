import type { VisualProgressPhotoAngle } from './types';

export function createVisualProgressPhotoId(date = new Date()) {
  return `visual-${date.getTime()}-${Math.random().toString(36).slice(2, 9)}`;
}

function parseExifDateValue(value: unknown): Date | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return undefined;
  }

  if (typeof value === 'number') {
    const date = new Date(value > 10000000000 ? value : value * 1000);

    return Number.isFinite(date.getTime()) ? date : undefined;
  }

  const normalizedValue = value.includes(':')
    ? value.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')
    : value;
  const date = new Date(normalizedValue);

  return Number.isFinite(date.getTime()) ? date : undefined;
}

export function getCapturedAtFromExif(exif?: Record<string, unknown> | null) {
  if (!exif) {
    return undefined;
  }

  const possibleValues = [
    exif.DateTimeOriginal,
    exif.DateTimeDigitized,
    exif.DateTime,
    exif.OffsetTimeOriginal,
  ];

  for (const value of possibleValues) {
    const parsedDate = parseExifDateValue(value);

    if (parsedDate) {
      return parsedDate.toISOString();
    }
  }

  return undefined;
}

export function buildManualCaptureDate(dateText: string) {
  const trimmedDate = dateText.trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
    return undefined;
  }

  const date = new Date(`${trimmedDate}T12:00:00`);

  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export function getAngleLabel(angle: VisualProgressPhotoAngle, customLabel?: string) {
  if (angle === 'custom') {
    return customLabel?.trim() || 'Custom';
  }

  return `${angle.charAt(0).toUpperCase()}${angle.slice(1)}`;
}
