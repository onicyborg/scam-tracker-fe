let decoder: Promise<typeof import('zxing-wasm/reader')> | undefined;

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
