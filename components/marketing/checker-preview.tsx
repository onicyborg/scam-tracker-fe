'use client';

import { useState } from 'react';
import { CircleHelp, Landmark, QrCode, ScanLine, Search, Wallet } from 'lucide-react';

const examples = [
  { label: 'Rekening', icon: Landmark, field: 'Nomor rekening', value: '•••• •••• 0248', context: 'Bank contoh', description: 'Pilih bank, lalu masukkan nomor rekening tujuan.' },
  { label: 'Dompet digital', icon: Wallet, field: 'Nomor dompet digital', value: '08•• •••• 0248', context: 'Dompet contoh', description: 'Pilih penyedia, lalu masukkan nomor tujuan.' },
  { label: 'QRIS', icon: QrCode, field: 'Kode pembayaran', value: 'QRIS contoh', context: 'Merchant contoh', description: 'Pindai QRIS atau pilih gambar kode untuk diperiksa.' },
] as const;

export function CheckerPreview() {
  const [selected, setSelected] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const example = examples[selected];
  const ExampleIcon = example.icon;

  return (
    <div className="checker-stage">
      <div className="checker-stage-grid" aria-hidden="true" />
      <div className="checker-preview" id="pratinjau" tabIndex={-1} data-lenis-prevent>
        <div className="checker-header">
          <span className="checker-header-icon"><ScanLine size={21} aria-hidden="true" /></span>
          <h2>Cek tujuan transaksi</h2>
          <span className="checker-tag">Simulasi</span>
        </div>
        <div className="checker-body">
          <fieldset className="checker-options">
            <legend className="sr-only">Jenis transaksi dalam simulasi</legend>
            {examples.map(({ label, icon: Icon }, index) => (
              <label key={label} className="checker-option">
                <input type="radio" name="preview-type" checked={selected === index} onChange={() => {
                  setSelected(index);
                  setShowResult(false);
                }} />
                <span><Icon size={17} aria-hidden="true" />{label}</span>
              </label>
            ))}
          </fieldset>
          <div className="checker-example">
            <ExampleIcon size={21} aria-hidden="true" />
            <div><span>{example.field}</span><strong>{example.value}</strong></div>
            <span className="checker-context">{example.context}</span>
          </div>
          <button className="landing-button checker-submit" type="button" onClick={() => setShowResult(!showResult)}
            aria-expanded={showResult} aria-controls="preview-result">
            <Search size={17} aria-hidden="true" />
            {showResult ? 'Sembunyikan contoh hasil' : 'Lihat contoh hasil'}
          </button>
          <div className="checker-feedback" aria-live="polite">
            <div className="checker-feedback-panel" aria-hidden={showResult}>
              <p>{example.description}</p>
            </div>
            <div className="checker-feedback-panel" id="preview-result" aria-hidden={!showResult}>
              <div>
                <div className="checker-result">
                  <CircleHelp size={18} aria-hidden="true" />
                  <div><strong>Belum ada laporan yang dipublikasikan</strong><p>Contoh status. Selalu pastikan kembali identitas penerima.</p></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
