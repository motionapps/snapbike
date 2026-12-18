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

/** Longest side of a saved photo, in pixels. */
const UPLOAD_MAX_SIDE = 2048;
const UPLOAD_QUALITY = 0.75;

/** Shrinks a photo for storage: WebP, or JPEG in browsers that can't write WebP (Safari). */
export async function shrinkForUpload(
  uri: string
): Promise<{ base64: string; format: 'webp' | 'jpeg' }> {
  let image = await ImageManipulator.manipulate(uri).renderAsync();
  if (Math.max(image.width, image.height) > UPLOAD_MAX_SIDE) {
    const size =
      image.width >= image.height ? { width: UPLOAD_MAX_SIDE } : { height: UPLOAD_MAX_SIDE };
    image = await ImageManipulator.manipulate(image).resize(size).renderAsync();
  }
  const encode = async (format: SaveFormat) => {
    const { base64 } = await image.saveAsync({ format, compress: UPLOAD_QUALITY, base64: true });
    if (!base64) throw new Error('No image data');
    return base64;
  };
  try {
    return { base64: await encode(SaveFormat.WEBP), format: 'webp' };
  } catch {
    return { base64: await encode(SaveFormat.JPEG), format: 'jpeg' };
  }
}
