'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Landmark, QrCode, ScanLine, Search, Wallet } from 'lucide-react';
import { checkerPaths, type CheckerResult, type Providers } from '@/contracts/checker-v1';
import { QrInput } from './qr-input';
import './checker.css';

const options = [
  { type: 'bank', label: 'Rekening', icon: Landmark },
  { type: 'wallet', label: 'Dompet digital', icon: Wallet },
  { type: 'qris', label: 'QRIS', icon: QrCode },
] as const;

export type CheckType = typeof options[number]['type'];
export const checkerResultKey = 'scamtracker:checker-result:v1';

export function CheckForm({ initialType = 'bank', onResult }: {
  initialType?: CheckType;
  onResult?: (result: CheckerResult) => void;
}) {
  const router = useRouter();
  const [type, setType] = useState<CheckType>(initialType);
  const [catalog, setCatalog] = useState<Providers>();
  const [catalogError, setCatalogError] = useState(false);
  const [catalogRequest, setCatalogRequest] = useState(0);
  const [provider, setProvider] = useState('');
  const [number, setNumber] = useState('');
  const [payload, setPayload] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    void fetch(checkerPaths.providers, { signal: abort.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const next: Providers = await response.json();
      setCatalog(next);
      setCatalogError(false);
    }).catch(() => {
      if (!abort.signal.aborted) setCatalogError(true);
    });
    return () => abort.abort();
  }, [catalogRequest]);

  function selectType(next: CheckType) {
    setType(next);
    setProvider('');
    setNumber('');
    setPayload('');
    setFeedback('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (type !== 'qris' && !catalog)) return;
    setPending(true);
    setFeedback('');
    const input = type === 'qris' ? { payload: payload.trim() }
      : type === 'bank' ? { bankCode: provider, accountNumber: number }
        : { providerCode: provider, accountNumber: number };
    if (type === 'qris' && !payload.trim()) {
      setFeedback('Pindai, unggah, atau tempel kode QRIS terlebih dahulu.');
      setPending(false);
      return;
    }

    try {
      const response = await fetch(checkerPaths[type], {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
      });
      const result: CheckerResult = await response.json();
      if (onResult) {
        onResult(result);
      } else {
        sessionStorage.setItem(checkerResultKey, JSON.stringify(result));
        router.push('/cek/hasil');
      }
    } catch {
      setFeedback('Pengecekan belum bisa dilakukan. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  const providers = type === 'bank' ? catalog?.banks : catalog?.wallets;
  return (
    <div className="checker-stage">
      <div className="checker-stage-grid" aria-hidden="true" />
      <div className="checker-preview" id="pratinjau" tabIndex={-1} data-lenis-prevent>
        <div className="checker-header">
          <span className="checker-header-icon"><ScanLine size={21} aria-hidden="true" /></span>
          <h2>Cek tujuan transaksi</h2>
        </div>
        <form className="checker-body" onSubmit={submit}>
          <fieldset className="checker-options" disabled={pending}>
            <legend className="sr-only">Jenis transaksi</legend>
            {options.map(({ type: option, label, icon: Icon }) => (
              <label key={option} className="checker-option">
                <input type="radio" name="check-type" checked={type === option} onChange={() => selectType(option)} />
                <span><Icon size={17} aria-hidden="true" />{label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset disabled={pending} className="checker-fields">
            <legend className="sr-only">Data yang diperiksa</legend>
            {type === 'qris' ? (
              <QrInput payload={payload} selectPayload={value => { setPayload(value); setFeedback(''); }} />
            ) : (
              <>
                <label htmlFor="checker-provider">{type === 'bank' ? 'Bank' : 'Penyedia dompet digital'}</label>
                <select id="checker-provider" value={provider} required disabled={!providers} onChange={event => setProvider(event.target.value)}>
                  <option value="">{providers ? 'Pilih penyedia' : 'Memuat penyedia…'}</option>
                  {providers?.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
                </select>
                {catalogError && (
                  <p role="status" className="checker-error">
                    Daftar penyedia belum tersedia.{' '}
                    <button className="checker-retry" type="button" onClick={() => { setCatalogError(false); setCatalogRequest(value => value + 1); }}>Coba lagi</button>
                  </p>
                )}
                <label htmlFor="checker-number">Nomor {type === 'bank' ? 'rekening' : 'dompet digital'}</label>
                <input id="checker-number" type="text" inputMode={type === 'bank' ? 'numeric' : 'tel'}
                  autoComplete="off" maxLength={32} required value={number} onChange={event => setNumber(event.target.value)} />
              </>
            )}
          </fieldset>
          {feedback && <p role="alert" className="checker-error">{feedback}</p>}
          <button className="landing-button checker-submit" type="submit" disabled={pending || (type !== 'qris' && !providers)}>
            <Search size={17} aria-hidden="true" />{pending ? 'Memeriksa…' : 'Cek tujuan'}
          </button>
        </form>
      </div>
    </div>
  );
}
