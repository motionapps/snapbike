import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Re-encodes a photo as JPEG. The browser's file picker returns any format
 * (AVIF, HEIC, ...), but the AI services only take a few.
 */
export async function toJpeg(
  uri: string,
  compress: number,
  width?: number
): Promise<{ uri: string; base64: string }> {
  try {
    const context = ImageManipulator.manipulate(uri);
    if (width) context.resize({ width });
    const image = await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (!result.base64) throw new Error('No image data');
    return { uri: result.uri, base64: result.base64 };
  } catch (err) {
    console.warn('Could not convert photo to JPEG:', err);
    throw new Error('Bilden kunde inte läsas. Formatet stöds inte eller så är filen skadad – prova en JPEG- eller PNG-bild.');
  }
}
