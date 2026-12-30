'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage, type AdminCorrection } from '@/lib/api';
import { useLanguage } from './i18n';
import { Answer, CorrectionText, Problems } from './Passes';
import { card, ErrorText, useAction } from './shared';

const REFRESH_MS = 10_000;
/** For administrators: manual changes to trips that wait for approval. */
export function Approvals() {
  const { t } = useLanguage();
  const [items, setItems] = useState<AdminCorrection[] | null>(null);
  const [failed, setFailed] = useState('');
  const load = useCallback(() => api.getCorrections().then((all) => { setItems(all); setFailed(''); }, (e) => setFailed(errorMessage(e))), []);
  const { busy, error, run } = useAction(load);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);
  return (
    <section className={`${card} mx-auto mb-5 max-w-2xl`}>
      <h2 className="text-xl font-bold text-slate-900">{t('Manual changes to approve')}</h2>
      {items?.length === 0 && <p className="mt-2 text-sm text-slate-600">{t('Nothing is waiting.')}</p>}
      <ul className="divide-y divide-slate-200">
        {items?.map((c) => (
          <li key={c.id} className="space-y-2 py-4 text-sm text-slate-700">
            <p className="text-base font-bold text-slate-900">{c.truck_number} · {c.code}</p>
            <p>{c.shipper_name} · {c.carrier_name}<br />{c.pickup} → {c.dropoff}</p>
            <p>{t('Loaded {loaded} t, delivered {delivered}', { loaded: c.loaded_tonnes ?? 0, delivered: c.weighed_tonnes === null ? '-' : t('{tonnes} t', { tonnes: c.weighed_tonnes }) })}</p>
            {c.problems.length > 0 && <Problems problems={c.problems} />}
            <CorrectionText correction={c} t={t} />
            {c.can_answer ? <Answer busy={busy} onAnswer={(answer) => run(() => api.answerCorrectionAsAdmin(c.id, answer))} /> : <p>{t('You approved this. Waiting for the other company.')}</p>}
          </li>
        ))}
      </ul>
      <ErrorText>{error || failed}</ErrorText>
    </section>
  );
}
