export type RiskLevel = 'high' | 'caution' | 'safe';

export type ScamStage = 'approach' | 'hook' | 'both' | 'none';

export type ScamCategory =
  | 'Digital Arrest'
  | 'Fake Police / CBI'
  | 'KYC & Bank Scam'
  | 'TRAI / SIM Block'
  | 'Courier & Parcel'
  | 'Job & Investment'
  | 'Cloned Relative Voice'
  | 'Fake Website / APK'
  | 'Urgency & Pressure'
  | 'Likely Legitimate';

export interface SignalMatch {
  id: string;
  stage: 'approach' | 'hook';
  category: ScamCategory;
  title: string;
  matchedText: string;
  explanation: string;
  weight: number;
}

export interface LocalSignalSummary {
  baselineScore: number;
  baselineRisk: RiskLevel;
  detectedCategories: ScamCategory[];
  stageDetected: ScamStage;
  signals: SignalMatch[];
  urlFindings: string[];
}

export interface RedFlagItem {
  title: string;
  evidence: string;
  explanation: string;
  stage: 'approach' | 'hook';
}

export interface AnalysisResult {
  riskLevel: RiskLevel;
  riskScore: number;
  scamCategory: ScamCategory;
  stageDetected: ScamStage;
  headline: string;
  plainEnglishVerdict: string;
  approachSummary: string;
  hookSummary: string;
  redFlags: RedFlagItem[];
  whatToDoNow: string[];
  safeReplyScript: string;
  familyAlertText: string;
  localSignals: LocalSignalSummary;
  analysisSource: 'ai_and_rules' | 'rules_only';
  aiWarning?: string;
}

export type CallerClaim =
  | 'police_cbi'
  | 'bank_rbi'
  | 'trai_telecom'
  | 'courier_customs'
  | 'relative_friend'
  | 'employer_recruiter'
  | 'unknown_other';

export type PressureTactic =
  | 'stay_on_call_secret'
  | 'arrest_warrant'
  | 'deadline_2_hours'
  | 'medical_accident'
  | 'guaranteed_profit'
  | 'none';

export type AskedForItem =
  | 'transfer_money_upi'
  | 'share_otp_pin'
  | 'install_screen_share'
  | 'video_call_aadhaar'
  | 'click_kyc_link'
  | 'nothing_yet';

export interface CallTriageInput {
  callerClaim: CallerClaim;
  pressureTactics: PressureTactic[];
  askedFor: AskedForItem[];
}

export interface CallTriageResult {
  riskLevel: RiskLevel;
  headline: string;
  truthCheck: string;
  immediateSteps: string[];
  sayThisOutLoud: string;
  reportChannel: string;
}

export interface CommunityReport {
  id: string;
  category: ScamCategory;
  stage: ScamStage;
  channel: 'Phone Call' | 'WhatsApp' | 'SMS' | 'Video Call' | 'Website / Ad' | 'Email';
  city: string;
  summary: string;
  hookUsed: string;
  seenCount: number;
  createdAt: string;
  verifiedPattern: boolean;
}

export interface PracticeScenario {
  id: string;
  title: string;
  channel: 'WhatsApp' | 'Phone Call' | 'SMS' | 'Video Call' | 'Voice Note';
  persona: string;
  promptContent: string;
  isScam: boolean;
  category: ScamCategory;
  stageFocus: ScamStage;
  correctReason: string;
  options: {
    id: string;
    label: string;
    isCorrect: boolean;
  }[];
  takeaway: string;
}
