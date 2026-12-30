'use client';

import { useLanguage } from './i18n';

function Truck({ x, label, load }: { x: number; label: string; load: number }) {
  // The cargo is drawn as large as its share of the load.
  return (
    <g transform={`translate(${x} 214)`}>
      <rect x="0" y={34 - load} width="74" height={load} rx="3" fill="#8bb2ee" />
      <rect x="-3" y="34" width="82" height="7" rx="2" fill="#dde9fc" />
      <path d="M82 41V14h15l11 14v13z" fill="#fff" />
      <path d="M87 18h8l7 10H87z" fill="#081c41" />
      <circle cx="107" cy="36" r="2.5" fill="#fbbf24" />
      {[12, 30, 94].map((cx) => <g key={cx}><circle cx={cx} cy="44" r="8" fill="#051330" stroke="#bcd3f7" strokeWidth="2.5" /></g>)}
      <text x="50" y="72" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="600">{label}</text>
    </g>
  );
}

/** The idea of the app in one picture: a big load splits into parts, one for each transporter. */
export default function Hero() {
  const { t } = useLanguage();
  const parts = [{ w: 160, x: 24, truck: 34, tonnes: '3,00,000', color: '#4d88e0', load: 24 }, { w: 236, x: 188, truck: 252, tonnes: '4,50,000', color: '#8bb2ee', load: 34 }, { w: 78, x: 428, truck: 404, tonnes: '1,50,000', color: '#bcd3f7', load: 14 }];
  return (
    <div className="text-white">
      <h1 className="max-w-lg text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">{t('One big load. Many transporters.')}</h1>
      <p className="mt-4 max-w-md text-lg text-sky-100">{t('Post a load of any size. Each transporter books the tonnes they can carry, until nothing is left.')}</p>
      <svg viewBox="0 0 530 296" className="mt-6 w-full max-w-xl" role="img" aria-label={t('Example: a load of 9,00,000 tonnes shared by three transporters')}>
        <text x="24" y="22" fill="#bcd3f7" fontSize="15">{t('Example load')}</text>
        <text x="506" y="22" textAnchor="end" fill="#fff" fontSize="17" fontWeight="700">9,00,000 t</text>
        {parts.map((p, i) => (
          <g key={p.x}>
            <rect x={p.x} y="34" width={p.w} height="46" rx="8" fill={p.color} />
            <path d={`M${p.x + p.w / 2} 86 C ${p.x + p.w / 2} 146, ${p.truck + 37} 120, ${p.truck + 37} ${206 - (p.load - 30)}`} fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 9" className="bbw-flow" style={{ animationDelay: `${i * -0.4}s` }} />
            <Truck x={p.truck} label={`${p.tonnes} t`} load={p.load} />
          </g>
        ))}
        <path d="M0 268H530" stroke="#4d88e0" strokeWidth="0" />
      </svg>
      <style>{'@keyframes bbw-flow{to{stroke-dashoffset:-20}}@media (prefers-reduced-motion:no-preference){.bbw-flow{animation:bbw-flow 1.4s linear infinite}}'}</style>
    </div>
  );
}
