'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { agreement, categories, losses, relations, type ReportFields, type ReportView } from '@/contracts/reports-v1';
import type { Providers } from '@/contracts/checker-v1';
import { Button } from '@/components/ui/button';
import { ReportRequestError, reportError, reportLabels, reportRequest, writeReport } from './api';
import { EvidencePanel } from './evidence-panel';

type NextFields = Omit<ReportFields, 'target'> & {
  target?: { type: 'BANK' | 'WALLET'; provider: string; value: string } | { type: 'QRIS'; value: string } | null;
};
type Reference = { categories: { code: string; label: string }[]; agreement: { version: string; text: string } };

function formFields(form: HTMLFormElement, type: string): NextFields {
  const raw = new FormData(form);
  const rawValue = (key: string) => String(raw.get(key) ?? '').trim() || undefined;
  const value = rawValue('targetValue');
  const loss = rawValue('loss') as ReportFields['loss'];
  const target: NextFields['target'] = raw.get('removeTarget') ? null : value && type === 'QRIS' ? { type, value }
    : value && (type === 'BANK' || type === 'WALLET') ? { type, provider: rawValue('provider') ?? '', value } : undefined;
  return {
    target, category: rawValue('category'), chronology: rawValue('chronology'), occurredOn: rawValue('occurredOn'),
    relationship: rawValue('relationship') as ReportFields['relationship'], loss,
    amountMinor: loss === 'KNOWN_AMOUNT' ? rawValue('amountMinor') : undefined,
    currency: loss === 'KNOWN_AMOUNT' ? rawValue('currency') : undefined,
  };
}

export function ReportEditor({ id }: { id?: string }) {
  const router = useRouter();
  const [report, setReport] = useState<ReportView>();
  const [providers, setProviders] = useState<Providers>();
  const [reference, setReference] = useState<Reference>({ categories: [...categories], agreement });
  const [type, setType] = useState('');
  const [loss, setLoss] = useState<ReportFields['loss']>();
  const [accepted, setAccepted] = useState(false);
  const [response, setResponse] = useState('');
  const [reason, setReason] = useState('');
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  const refresh = useCallback(async () => {
    if (!id) return;
    const next = await reportRequest<ReportView>('/reports/' + id);
    setReport(next);
    return next;
  }, [id]);

  useEffect(() => {
    const abort = new AbortController();
    if (id) void reportRequest<ReportView>('/reports/' + id, { signal: abort.signal }).then(next => {
      setReport(next);
      setLoss(next.fields.loss);
    }).catch(cause => { if (!abort.signal.aborted) setLoadError(reportError(cause)); });
    void reportRequest<Providers>('/reference/providers', { signal: abort.signal }).then(setProviders).catch(() => {});
    void reportRequest<Reference>('/reference/report-categories', { signal: abort.signal }).then(setReference).catch(() => {});
    return () => abort.abort();
  }, [id]);

  function failed(cause: unknown) {
    setError(reportError(cause));
    setFieldErrors(cause instanceof ReportRequestError ? cause.data.fieldErrors ?? {} : {});
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = formFields(event.currentTarget, type);
    setPending(true); setError(''); setNotice(''); setFieldErrors({});
    try {
      if (report) {
        await reportRequest('/reports/' + report.id, writeReport('PATCH', { expectedVersion: report.version, fields }));
        await refresh();
        setDirty(false);
        setType('');
        setNotice('Perubahan tersimpan.');
      } else {
        const created = await reportRequest<ReportView>('/reports', writeReport('POST', fields));
        router.replace('/laporan/' + created.id);
      }
    } catch (cause) { failed(cause); }
    finally { setPending(false); }
  }

  async function submit() {
    if (!report || pending || dirty || !accepted) return;
    setPending(true); setError(''); setNotice(''); setFieldErrors({});
    const body = { expectedVersion: report.version, agreementVersion: reference.agreement.version, response: response.trim() || undefined };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    try {
      await reportRequest('/reports/' + report.id + '/submit', writeReport('POST', body, attempt.current.key));
      await refresh();
      setAccepted(false);
      setResponse('');
      setNotice('Laporan dikirim untuk ditinjau.');
    } catch (cause) { failed(cause); }
    finally { setPending(false); }
  }

  async function withdraw(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || pending || !reason.trim()) return;
    setPending(true); setError(''); setNotice('');
    try {
      await reportRequest('/reports/' + report.id + '/withdraw', writeReport('POST', { expectedVersion: report.version, reason }));
      await refresh();
      setReason('');
      setNotice('Laporan ditarik.');
    } catch (cause) { failed(cause); }
    finally { setPending(false); }
  }

  function issue(name: string) {
    return fieldErrors[name] ? <small className="!text-destructive">{fieldErrors[name]}</small> : null;
  }

  const editable = !report || ['DRAFT', 'NEEDS_EVIDENCE', 'APPROVED'].includes(report.state);
  const fields = report?.fields;
  const catalog = type === 'BANK' ? providers?.banks : providers?.wallets;
  return (
    <>
      <div className="report-intro">
        <h1>{id ? 'Detail laporan' : 'Buat laporan'}</h1>
        <p>{report ? reportLabels[report.state] : 'Simpan sebagai draft privat. Kamu bisa melengkapi bukti kemudian.'}</p>
      </div>
      {error && <p className="report-message mb-4" role="alert">{error}</p>}
      {notice && <p className="report-message mb-4" role="status">{notice}</p>}
      {loadError ? <p className="report-message" role="alert">{loadError} <Link href="/masuk" className="underline">Masuk</Link></p>
        : id && !report ? <p role="status">Memuat laporan…</p> : (
        <div className="report-grid">
          <section className="report-box">
            <form className="report-form" onSubmit={save} onChange={() => setDirty(true)}>
              <h2>Rincian kejadian</h2>
              <fieldset disabled={!editable || pending} className="report-form">
                <label>Kronologi<textarea name="chronology" rows={6} maxLength={8000} defaultValue={fields?.chronology} />{issue('chronology')}</label>
                <div className="report-inline">
                  <label>Kategori<select name="category" defaultValue={fields?.category ?? ''}>
                    <option value="">Pilih kategori</option>{reference.categories.map(category => <option key={category.code} value={category.code}>{category.label}</option>)}
                  </select>{issue('category')}</label>
                  <label>Tanggal kejadian<input type="date" name="occurredOn" defaultValue={fields?.occurredOn} /></label>
                </div>
                <label>Hubungan dengan kejadian<select name="relationship" defaultValue={fields?.relationship ?? ''}>
                  <option value="">Pilih hubungan</option>{Object.entries(relations).map(([code,label]) => <option key={code} value={code}>{label}</option>)}
                </select>{issue('relationship')}</label>
                <label>Kerugian<select name="loss" value={loss ?? ''} onChange={event => setLoss((event.target.value || undefined) as ReportFields['loss'])}>
                  <option value="">Pilih status kerugian</option>{Object.entries(losses).map(([code,label]) => <option key={code} value={code}>{label}</option>)}
                </select>{issue('loss')}</label>
                {loss === 'KNOWN_AMOUNT' && <div className="report-inline">
                  <label>Nominal<input name="amountMinor" inputMode="numeric" pattern="[0-9]{1,15}" maxLength={15} defaultValue={fields?.amountMinor} />{issue('amountMinor')}</label>
                  <label>Mata uang<select name="currency" defaultValue={fields?.currency ?? ''}>
                    <option value="">Pilih mata uang</option><option>IDR</option><option>USD</option><option>SGD</option><option>MYR</option>
                  </select>{issue('currency')}</label>
                </div>}
                <h2>Tujuan pembayaran</h2>
                {fields?.target && <p className="text-sm">Tersimpan: {fields.target.namespace} {fields.target.masked}</p>}
                <label>Jenis tujuan<select value={type} onChange={event => setType(event.target.value)}>
                  <option value="">{fields?.target ? 'Pertahankan tujuan tersimpan' : 'Pilih jenis tujuan'}</option>
                  <option value="BANK">Rekening</option><option value="WALLET">Dompet digital</option><option value="QRIS">QRIS</option>
                </select>{issue('target')}</label>
                {type && type !== 'QRIS' && <label>Penyedia<select name="provider" key={type}>
                  <option value="">Pilih penyedia</option>{catalog?.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
                </select></label>}
                {type && (type === 'QRIS' ? <label>Payload QRIS<textarea name="targetValue" maxLength={1024} rows={2} autoComplete="off" /></label>
                  : <label>Nomor tujuan<input name="targetValue" inputMode="tel" maxLength={32} autoComplete="off" /></label>)}
                {fields?.target && !type && <label className="report-accept"><input type="checkbox" name="removeTarget" />Hapus tujuan dari draft</label>}
              </fieldset>
              {editable && <div className="report-actions"><Button type="submit" disabled={pending}>{id ? 'Simpan perubahan' : 'Simpan draft'}</Button></div>}
            </form>
          </section>
          {report && <div className="grid gap-4">
            <EvidencePanel reportId={report.id} items={report.evidence ?? []}
              editable={editable || report.state === 'PENDING_REVIEW'} refresh={refresh} />
            {editable && <section className="report-box grid gap-3" aria-labelledby="report-submit-title">
              <h2 id="report-submit-title">Kirim untuk ditinjau</h2>
              {dirty && <p className="text-sm">Simpan perubahan sebelum mengirim.</p>}
              {issue('evidence')}
              {report.state === 'NEEDS_EVIDENCE' && <label className="report-form">Tanggapan
                <textarea rows={3} maxLength={4000} value={response} onChange={event => setResponse(event.target.value)} />
              </label>}
              <label className="report-accept"><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} />{reference.agreement.text}</label>
              <div className="report-actions"><Button type="button" disabled={pending || dirty || !accepted} onClick={() => void submit()}>Kirim laporan</Button></div>
            </section>}
            {report.state !== 'DRAFT' && report.state !== 'RETRACTED' && <form className="report-box report-form" onSubmit={withdraw}>
              <h2>Tarik laporan</h2>
              <label>Alasan penarikan<textarea rows={2} required maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} /></label>
              <div className="report-actions"><Button type="submit" variant="destructive" disabled={pending}>Tarik laporan</Button></div>
            </form>}
          </div>}
        </div>
      )}
    </>
  );
}
