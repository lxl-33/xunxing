export async function decodeTexture(url, straightAlpha = false) {
    const response = await fetch(url);
    if (!response.ok)
        throw Error(url);
    const blob = await response.blob();
    if (straightAlpha && typeof createImageBitmap === 'function') {
        try {
            return await createImageBitmap(blob, { premultiplyAlpha: 'none' });
        }
        catch { /* Older decoders may accept the format only via Image. */ }
    }
    // A short-lived blob URL avoids pinning decoded images in the URL cache.
    const image = new Image();
    const src = URL.createObjectURL(blob);
    try {
        image.src = src;
        await image.decode();
        return image;
    }
    finally {
        URL.revokeObjectURL(src);
    }
}
export function releaseTexture(image) {
    if (image instanceof HTMLImageElement)
        image.removeAttribute('src');
    else
        image.close();
}
