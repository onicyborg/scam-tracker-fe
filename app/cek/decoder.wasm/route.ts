import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const dynamic = 'force-static';

export async function GET() {
  const wasm = await readFile(join(process.cwd(), 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm'));
  return new Response(new Uint8Array(wasm), {
    headers: { 'Content-Type': 'application/wasm', 'Cache-Control': 'public, max-age=3600' },
  });
}
