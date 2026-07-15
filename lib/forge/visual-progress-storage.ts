import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

export const visualProgressImageSettings = {
  maxWidth: 1400,
  compressionQuality: 0.82,
  outputFormat: ImageManipulator.SaveFormat.JPEG,
  directoryName: 'forge-visual-progress',
} as const;

function getVisualProgressDirectory() {
  if (!FileSystem.documentDirectory) {
    throw new Error('Forge private document storage is not available on this platform.');
  }

  return `${FileSystem.documentDirectory}${visualProgressImageSettings.directoryName}/`;
}

function sanitizeFilePart(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '-');
}

async function ensureVisualProgressDirectory() {
  const directoryUri = getVisualProgressDirectory();
  const info = await FileSystem.getInfoAsync(directoryUri);

  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(directoryUri, { intermediates: true });
  }

  return directoryUri;
}

export async function saveVisualProgressImageToPrivateStorage({
  photoId,
  sourceUri,
}: {
  photoId: string;
  sourceUri: string;
}) {
  const resizedImage = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: visualProgressImageSettings.maxWidth } }],
    {
      compress: visualProgressImageSettings.compressionQuality,
      format: visualProgressImageSettings.outputFormat,
    }
  );
  const directoryUri = await ensureVisualProgressDirectory();
  const fileName = `${sanitizeFilePart(photoId)}-${Date.now()}.jpg`;
  const destinationUri = `${directoryUri}${fileName}`;

  await FileSystem.copyAsync({
    from: resizedImage.uri,
    to: destinationUri,
  });

  return destinationUri;
}

export async function deleteVisualProgressImageFile(localFileUri: string) {
  const info = await FileSystem.getInfoAsync(localFileUri);

  if (!info.exists) {
    return;
  }

  await FileSystem.deleteAsync(localFileUri, { idempotent: true });
}
