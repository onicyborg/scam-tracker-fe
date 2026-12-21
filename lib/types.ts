export type Persona = { publicId: string; alias: string; avatarSeed: string; avatarColor: string };
export type Level = 'GUEST' | 'MEMBER' | 'VERIFIED';
export type PrivateProfile = { fullName: string; birthDate: string; gender: 'MALE' | 'FEMALE'; city: string | null; occupation: string | null; about: string | null };

export type Me = {
  persona: Persona; alias: string; email: string; emailVerified: boolean;
  phone: { verified: boolean; masked: string | null }; profile: PrivateProfile | null; level: Exclude<Level, 'GUEST'>;
  twoFactorEnabled: boolean; recoveryRequired: false; staffRole: 'MODERATOR' | 'SUPER_ADMIN' | null; pendingStaffRole: string | null;
  suspended: { reason: string; until: string | null } | null; unreadNotifications: number;
  checklist: { email: boolean; phone: boolean; profile: boolean };
} | { alias: string; recoveryRequired: true; twoFactorEnabled: boolean; emailVerified: boolean };
export type SignedIn = Extract<Me, { recoveryRequired: false }>;

export type Option = { code: string; label: string };
export type Reference = {
  banks: Option[]; wallets: Option[]; socialPlatforms: Option[]; categories: Option[];
  intelKinds: (Option & { hint: string })[]; sourcePlatforms?: Option[]; agreementVersion: string;
};
export type District = { code: string; name: string; province: string };

export type ReportSummary = {
  code: string; title: string; category: string; categoryLabel: string; status: 'PUBLISHED' | 'HIDDEN' | 'WITHDRAWN';
  createdAt: string; district: { code: string; name: string } | null; author: Persona;
  counts: { intel: number; proposals: number; messages: number };
  targets: { kind: string; providerLabel: string | null; display: string }[];
};

export type IntelStatus = 'PROPOSED' | 'APPROVED' | 'REJECTED';
export type IntelItem = {
  id: string; parentId: string | null; kind: string; label: string; provider: string | null; providerLabel: string | null;
  district: District | null; relation: string | null; note: string | null; status: IntelStatus; author: Persona;
  createdAt: string; decidedAt: string | null; decisionNote: string | null; sourceMessageId: string | null; attachmentId: string | null;
  /** The linked file; null for guests on masked kinds (bank, e-wallet, QRIS, phone). */
  attachment: { id: string; name: string; mime: string; size: number } | null;
  point: { lat: number; lng: number } | null;
  /** Recipient name the reporter saw (initials only for guests), or the merchant name and city inside a QRIS. */
  details: { ownerName?: string; city?: string } | null;
  /** Other published reports with the same identifier, and the loss they declared. */
  seenIn: { reports: number; loss: number } | null;
  hidden: boolean; hiddenReason: string | null;
};

export type SitePreview = {
  url: string; finalUrl: string | null; reachable: boolean; status: number | null; secure: boolean | null; certificateValid: boolean | null;
  title: string | null; description: string | null; siteName: string | null; checkedAt: string;
};

export type ReportDetail = ReportSummary & {
  /** PUBLIC_SOURCE: the discussion and canvas room of a public-source case, not a report. Older API versions omit it. */
  kind?: 'REPORT' | 'PUBLIC_SOURCE';
  publicSource?: { caseId: string; source: PublicSource['source']; sourceLabel?: string; postedMonth: string; sourceUrl: string | null } | null;
  id: string; story: string; incidentDate: string | null; lossAmount: number | null; hiddenReason: string | null; agreementVersion: string; updatedAt: string;
  evidence: { id: string; name: string; mime: string; size: number; sha256: string | null }[];
  intel: IntelItem[];
  viewer: { signedIn: boolean; level: Level; isAuthor: boolean; staff: boolean; canChat: boolean; canPropose: boolean; canDecide: boolean; canExport: boolean };
};

export type Message = {
  id: string; createdAt: string; author: Persona; mine: boolean; hidden: boolean; hiddenReason: string | null; body: string;
  attachment: { id: string; name: string; mime: string; size: number } | null;
  replyTo: { id: string; alias: string; hidden: boolean; excerpt: string } | null;
};

export type CheckResult = {
  status: 'NO_REPORTS_FOUND' | 'REPORTED' | 'MENTIONED';
  display: { type: string; providerLabel: string | null; masked: string };
  reportCount: number; approvedReportCount: number; disclaimer: string;
  matches: { report: ReportSummary; match: { itemId: string; status: IntelStatus; relation: string | null; isPrimaryTarget: boolean } }[];
  /** Cases a Super Admin curated from public posts; shown apart from reports. Older API versions omit it. */
  publicSources?: PublicSource[];
};

export type SourcePlatform = 'FACEBOOK_GROUP' | 'X' | 'INSTAGRAM' | 'TIKTOK' | 'THREADS' | 'WEB';
export type PublicSource = { id: string; code?: string | null; source: SourcePlatform; sourceLabel?: string; postedMonth: string; modus: string };

export type Notification = { id: string; type: string; title: string; body: string; reportCode: string | null; read: boolean; createdAt: string };
