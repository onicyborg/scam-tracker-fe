'use client';

/*
 * Base shapes adapted from Lucide (ISC License, Copyright (c) 2026 Lucide Icons and Contributors).
 * Extra details and motion are ScamTracker's own. Where these may be used: effect-ui section 6.1.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import './animated-icons.css';

const order = (i: number) => ({ '--i': i }) as CSSProperties;

/**
 * Plays once when its link, button or `data-icon-trigger` ancestor is hovered or gets keyboard focus.
 * It always runs to the end, so leaving early does not snap the icon back. Decorative: label the parent.
 */
function MotionIcon({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    const trigger = svg?.closest('a, button, [data-icon-trigger]');
    if (!svg || !trigger) return;
    // A data attribute, because React rewrites className when the active state changes mid-animation.
    const play = () => {
      if ('playing' in svg.dataset) return;
      svg.dataset.playing = '';
      void Promise.allSettled(svg.getAnimations({ subtree: true }).map(animation => animation.finished))
        .then(() => { delete svg.dataset.playing; });
    };
    const focus = () => { if (trigger.matches(':focus-visible')) play(); };
    trigger.addEventListener('pointerenter', play);
    trigger.addEventListener('focus', focus);
    return () => { trigger.removeEventListener('pointerenter', play); trigger.removeEventListener('focus', focus); };
  }, []);
  return (
    <svg ref={ref} className={cn('st-ic', className)} width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
  );
}

type IconProps = { className?: string; 'aria-hidden'?: 'true' };
export type AnimatedIcon = (props: IconProps) => ReactNode;
const icon = (shape: ReactNode): AnimatedIcon => function Icon({ className }) { return <MotionIcon className={className}>{shape}</MotionIcon>; };

const shield = 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z';

export const ScanIcon = icon(<>
  <path className="ic-scan-tl" d="M3 7V5a2 2 0 0 1 2-2h2" />
  <path className="ic-scan-tr" d="M17 3h2a2 2 0 0 1 2 2v2" />
  <path className="ic-scan-br" d="M21 17v2a2 2 0 0 1-2 2h-2" />
  <path className="ic-scan-bl" d="M7 21H5a2 2 0 0 1-2-2v-2" />
  <g className="ic-scan-lens"><circle cx="12" cy="12" r="3" /><path d="m16 16-1.9-1.9" /></g>
  <path className="ic-ghost ic-scan-line" d="M6 12h12" />
</>);

export const NetworkIcon = icon(<>
  <rect className="ic-net-top" x="9" y="2" width="6" height="6" rx="1" />
  <g className="ic-net-link"><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" /><path d="M12 12V8" /></g>
  <rect className="ic-net-left" x="2" y="16" width="6" height="6" rx="1" />
  <rect className="ic-net-right" x="16" y="16" width="6" height="6" rx="1" />
</>);

export const ChatIcon = icon(<>
  <g className="ic-chat-a">
    <path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    {[5.8, 9, 12.2].map((x, i) => <circle key={x} className="ic-chat-dot" style={order(i)} cx={x} cy="7" r="1.05" fill="currentColor" stroke="none" />)}
  </g>
  <path className="ic-chat-b" d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1" />
</>);

export const MaskIcon = icon(<g className="ic-mask ic-center">
  <path d="M4 6a2 2 0 0 0-2 2v4a5 5 0 0 0 5 5 8 8 0 0 1 5 2 8 8 0 0 1 5-2 5 5 0 0 0 5-5V8a2 2 0 0 0-2-2h-3a8 8 0 0 0-5 2 8 8 0 0 0-5-2z" />
  <g className="ic-mask-eyes ic-center"><path d="M18 11c-1.5 0-2.5.5-3 2" /><path d="M6 11c1.5 0 2.5.5 3 2" /></g>
</g>);

export const FileDownIcon = icon(<>
  <g className="ic-page">
    <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
    <path d="M14 2v5a1 1 0 0 0 1 1h5" />
  </g>
  <g className="ic-page-arrow"><path d="M12 18v-6" /><path d="m9 15 3 3 3-3" /></g>
</>);

export const MapIcon = icon(<>
  <g className="ic-map ic-center">
    <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" />
    <path d="M8 7.5v8.5" /><path d="M16 8.5v8.5" />
  </g>
  <circle className="ic-map-pin" cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
  <circle className="ic-ghost ic-map-ring ic-center" cx="12" cy="12" r="4" />
</>);

export const BellIcon = icon(<>
  <path className="ic-bell" d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
  <path className="ic-bell-clapper" d="M10.268 21a2 2 0 0 0 3.464 0" />
  <path className="ic-ghost ic-bell-wave" d="M4 2C2.8 3.7 2 5.7 2 8" />
  <path className="ic-ghost ic-bell-wave" d="M22 8c0-2.3-.8-4.3-2-6" />
</>);

export const ShieldCheckIcon = icon(<g className="ic-shield ic-center">
  <path d={shield} /><path className="ic-shield-check" d="m9 12 2 2 4-4" />
</g>);

export const ShieldAlertIcon = icon(<g className="ic-alert">
  <path d={shield} /><g className="ic-alert-mark"><path d="M12 8v4" /><path d="M12 16h.01" /></g>
</g>);

export const HouseIcon = icon(<g className="ic-house">
  <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  <path className="ic-house-door" d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
</g>);

export const SearchIcon = icon(<g className="ic-search">
  <circle cx="11" cy="11" r="8" /><path d="m21 21-4.34-4.34" />
  <path className="ic-search-glint" d="M7.5 11a3.5 3.5 0 0 1 3.5-3.5" />
</g>);

export const CompassIcon = icon(<>
  <circle cx="12" cy="12" r="10" />
  <path className="ic-needle ic-center" d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
</>);

export const FilesIcon = icon(<>
  <g className="ic-files-front">
    <path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8" />
    <path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z" />
    <path className="ic-files-line" d="M13 13h4" />
  </g>
  <path className="ic-files-back" d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1" />
</>);

export const FilePlusIcon = icon(<>
  <path d="M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35" />
  <path d="M14 2v5a1 1 0 0 0 1 1h5" />
  <g className="ic-plus"><path d="M14 19h6" /><path d="M17 16v6" /></g>
</>);

export const BankIcon = icon(<>
  <path className="ic-bank-roof" d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />
  {[6, 10, 14, 18].map((x, i) => <path key={x} className="ic-bank-pillar" style={order(i)} d={`M${x} 18v-7`} />)}
  <path d="M3 22h18" />
</>);

export const WalletIcon = icon(<>
  <circle className="ic-ghost ic-wallet-coin" cx="12" cy="0" r="2" />
  <g className="ic-wallet">
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
    <path className="ic-wallet-clasp" d="M21 12h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
  </g>
</>);

export const QrisIcon = icon(<>
  <rect className="ic-qr-a" style={order(0)} width="5" height="5" x="3" y="3" rx="1" />
  <rect className="ic-qr-b" style={order(1)} width="5" height="5" x="16" y="3" rx="1" />
  <rect className="ic-qr-c" style={order(2)} width="5" height="5" x="3" y="16" rx="1" />
  <path className="ic-qr-bits" d="M21 16h-3a2 2 0 0 0-2 2v3M21 21v.01M12 7v3a2 2 0 0 1-2 2H7M3 12h.01M12 3h.01M12 16v.01M16 12h1M21 12v.01M12 21v-1" />
  <path className="ic-ghost ic-qr-line" d="M2 12h20" />
</>);

export const PhoneIcon = icon(<>
  <path className="ic-phone ic-center" d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" />
  <path className="ic-ghost ic-phone-wave" style={order(0)} d="M13 6a5 5 0 0 1 5 5" />
  <path className="ic-ghost ic-phone-wave" style={order(1)} d="M13 2a9 9 0 0 1 9 9" />
</>);
