let decoder: Promise<typeof import('zxing-wasm/reader')> | undefined;

export const qrImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export async function readQrImage(image: Blob) {
  if (!qrImageTypes.includes(image.type) || image.size > 8 * 1024 * 1024) {
    throw new Error('Pilih gambar JPG, PNG, atau WEBP dengan ukuran maksimal 8 MiB.');
  }
  const bitmap = await createImageBitmap(image).catch(() => {
    throw new Error('Gambar tidak dapat dibaca. Coba berkas lain.');
  });
  const pixels = bitmap.width * bitmap.height;
  bitmap.close();
  if (pixels > 16_000_000) throw new Error('Resolusi gambar terlalu besar. Pilih gambar yang lebih kecil.');
  return readQr(image).catch(() => {
    throw new Error('Gambar tidak dapat dibaca. Coba berkas lain.');
  });
}

export async function readQr(image: Blob | ImageData) {
  decoder ??= import('zxing-wasm/reader').then(module => {
    module.prepareZXingModule({ overrides: { locateFile: () => '/cek/decoder.wasm' } });
    return module;
  }).catch(error => {
    decoder = undefined;
    throw error;
  });
  const { readBarcodes } = await decoder;
  const results = await readBarcodes(image, { formats: ['QRCode'], maxNumberOfSymbols: 16, tryHarder: true });
  return [...new Set(results.map(result => result.text).filter(Boolean))];
}
