import type {
  CallTriageInput,
  CallTriageResult,
  LocalSignalSummary,
  RiskLevel,
  ScamCategory,
  ScamStage,
  SignalMatch,
} from './types.ts';

interface RuleDefinition {
  id: string;
  stage: 'approach' | 'hook';
  category: ScamCategory;
  title: string;
  pattern: RegExp;
  explanation: string;
  weight: number;
}

const TEXT_RULES: RuleDefinition[] = [
  {
    id: 'digital-arrest-explicit',
    stage: 'hook',
    category: 'Digital Arrest',
    title: 'Fake "Digital Arrest" or Video Interrogation Claim',
    pattern: /\b(digital arrest|under arrest|virtual custody|skype interrogation|whatsapp video statement|stay on video|do not disconnect|camera must stay on)\b/i,
    explanation: 'Indian police, CBI, and courts never conduct "digital arrests" or ask citizens to stay on video calls.',
    weight: 45,
  },
  {
    id: 'authority-impersonation',
    stage: 'approach',
    category: 'Fake Police / CBI',
    title: 'Law Enforcement or Government Impersonation',
    pattern: /\b(cbi|enforcement directorate|ed officer|narcotics|ncb|crime branch|mumbai police|delhi police|cyber cell|customs officer|supreme court|rbi governor|income tax raid|arrest warrant)\b/i,
    explanation: 'Fraudsters use official agency names to trigger fear before you have time to verify.',
    weight: 30,
  },
  {
    id: 'trai-sim-disconnect',
    stage: 'approach',
    category: 'TRAI / SIM Block',
    title: 'Fake TRAI / Telecom Disconnection Threat',
    pattern: /\b(trai|telecom department|sim will be blocked|number disconnected|illegal calls registered|press 9|press 1 to speak|dot compliance)\b/i,
    explanation: 'TRAI never calls individuals to threaten SIM disconnection in two hours or ask you to press a key.',
    weight: 35,
  },
  {
    id: 'courier-contraband',
    stage: 'approach',
    category: 'Courier & Parcel',
    title: 'Suspicious Parcel / Contraband Allegation',
    pattern: /\b(fedex|dhl|bluedart|india post|parcel seized|illegal parcel|mdma|expired passports|drugs in parcel|customs clearance fee)\b/i,
    explanation: 'The "seized parcel with illegal items" script is a classic opening hook leading to fake police extortion.',
    weight: 35,
  },
  {
    id: 'kyc-bank-suspension',
    stage: 'approach',
    category: 'KYC & Bank Scam',
    title: 'Urgent Bank KYC / Account Block Warning',
    pattern: /\b(kyc (expired|update|pending|suspended)|pan card update|account (will be )?(blocked|frozen|suspended)|netbanking blocked|sbi yono|hdfc kyc|icici kyc|electricity will be disconnected)\b/i,
    explanation: 'Banks never ask you to update KYC via an SMS link or threaten instant account closure tonight.',
    weight: 32,
  },
  {
    id: 'otp-pin-request',
    stage: 'hook',
    category: 'KYC & Bank Scam',
    title: 'Request for OTP, PIN, CVV, or Verification Transfer',
    pattern: /\b(share (the )?otp|tell me (the )?otp|upi pin|cvv|card number|verification account|safe custody account|refundable security deposit|rbi verification transfer)\b/i,
    explanation: 'No police officer, bank employee, or buyer ever needs your OTP or a "verification money transfer."',
    weight: 45,
  },
  {
    id: 'remote-screen-share',
    stage: 'hook',
    category: 'Fake Website / APK',
    title: 'Remote Screen-Sharing or APK App Request',
    pattern: /\b(anydesk|teamviewer|quicksupport|rustdesk|airdroid|screen share|download \.apk|install apk|support app)\b/i,
    explanation: 'Screen-sharing apps and APK files let scammers read your OTPs and drain your bank account silently.',
    weight: 45,
  },
  {
    id: 'secrecy-isolation',
    stage: 'hook',
    category: 'Urgency & Pressure',
    title: 'Secrecy & Isolation Pressure ("Tell Nobody")',
    pattern: /\b(do not tell anyone|don't tell (anyone|your family|mom|dad|wife|husband)|keep (this )?(strictly )?confidential|national security|don't hang up|do not disconnect|stay on the line)\b/i,
    explanation: 'Scammers isolate you from family because one phone call to a loved one exposes the lie immediately.',
    weight: 35,
  },
  {
    id: 'artificial-deadline',
    stage: 'hook',
    category: 'Urgency & Pressure',
    title: 'Artificial Panic Countdown',
    pattern: /\b(within (1|2|two|24|one) hour|today by|before 5 pm|immediately or|last warning|final notice|warrant issued)\b/i,
    explanation: 'Extreme deadlines are engineered to force you into acting before you think or double-check.',
    weight: 22,
  },
  {
    id: 'job-task-scam',
    stage: 'approach',
    category: 'Job & Investment',
    title: 'Too-Good-To-Be-True Task / Investment Offer',
    pattern: /\b(telegram task|like youtube videos|google maps review job|daily income|earn ₹?\s?\d{3,5} per day|part[- ]time wfh|guaranteed returns|double your money|prepaid task|vip merchant task)\b/i,
    explanation: 'Task and Telegram investment scams pay small rewards early, then trap victims with large "prepaid deposit" tasks.',
    weight: 35,
  },
  {
    id: 'cloned-voice-emergency',
    stage: 'hook',
    category: 'Cloned Relative Voice',
    title: 'Urgent Family Emergency + New Number / No Callback',
    pattern: /\b(my phone broke|new number|met with an accident|in hospital|stuck at airport|police station|don't call (me )?back|send money fast|friend's upi|hospital bill urgent)\b/i,
    explanation: 'AI voice clones mimic a relative’s voice for 10 seconds, then demand urgent UPI money to a stranger’s account.',
    weight: 35,
  },
];

const OFFICIAL_SAFE_DOMAINS = [
  'sbi.co.in',
  'onlinesbi.sbi',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'kotak.com',
  'rbi.org.in',
  'gov.in',
  'nic.in',
  'cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'uidai.gov.in',
  'incometax.gov.in',
  'npci.org.in',
  'indiapost.gov.in',
  'fedex.com',
  'dhl.com',
];

const BRAND_SPOOF_KEYWORDS = [
  'sbi',
  'hdfc',
  'icici',
  'axis',
  'kotak',
  'rbi',
  'kyc',
  'aadhaar',
  'uidai',
  'trai',
  'fedex',
  'dhl',
  'bluedart',
  'epfo',
  'parivahan',
  'challan',
  'pmkisan',
  'indiapost',
  'paytm',
  'phonepe',
  'gpay',
];

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'is.gd',
  'ow.ly',
  'tiny.cc',
]);

const SUSPICIOUS_TLDS = ['.top', '.xyz', '.buzz', '.click', '.icu', '.vip', '.cfd', '.shop', '.live', '.tk', '.ml'];

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi) ?? [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;!?)]+$/, ''))));
}

export function analyzeUrlStructure(rawUrl: string): { findings: string[]; weight: number; isOfficial: boolean } {
  const findings: string[] = [];
  let weight = 0;
  let isOfficial = false;

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { findings, weight, isOfficial };
  }

  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    findings.push('The web address format looks malformed or obfuscated.');
    return { findings, weight: 25, isOfficial: false };
  }

  const hostname = parsed.hostname.toLowerCase();
  const fullLower = parsed.href.toLowerCase();

  isOfficial = OFFICIAL_SAFE_DOMAINS.some(
    (official) => hostname === official || hostname.endsWith(`.${official}`)
  );

  if (parsed.protocol === 'http:' && /^http:\/\//i.test(trimmed)) {
    findings.push('Link uses unencrypted HTTP instead of HTTPS.');
    weight += 15;
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    findings.push(`Link points directly to a raw IP address (${hostname}) instead of an official domain.`);
    weight += 35;
  }

  if (hostname.includes('xn--')) {
    findings.push('Domain uses punycode (xn--) characters that can disguise fake letters.');
    weight += 30;
  }

  if (SHORTENER_HOSTS.has(hostname)) {
    findings.push(`Link hides the real destination behind URL shortener "${hostname}".`);
    weight += 22;
  }

  if (fullLower.endsWith('.apk') || fullLower.includes('.apk?')) {
    findings.push('Link triggers a direct Android APK app download outside the Play Store.');
    weight += 45;
  }

  if (SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld))) {
    findings.push(`Domain ends with a high-risk extension (${hostname.slice(hostname.lastIndexOf('.'))}) rarely used by banks or government offices.`);
    weight += 25;
  }

  if (!isOfficial) {
    const spoofedBrand = BRAND_SPOOF_KEYWORDS.find((kw) => hostname.includes(kw));
    if (spoofedBrand) {
      findings.push(`Domain mentions "${spoofedBrand.toUpperCase()}" (${hostname}) but is NOT an official bank or government domain.`);
      weight += 40;
    }
  }

  if (parsed.username || trimmed.includes('@')) {
    findings.push('URL contains an "@" symbol, a trick used to hide the true destination website.');
    weight += 30;
  }

  return { findings, weight, isOfficial };
}

export function analyzeLocalSignals(params: {
  text?: string;
  url?: string;
  phoneOrUpi?: string;
}): LocalSignalSummary {
  const combinedText = [params.text ?? '', params.phoneOrUpi ?? ''].join(' ').trim();
  const signals: SignalMatch[] = [];
  const urlFindings: string[] = [];

  for (const rule of TEXT_RULES) {
    const match = combinedText.match(rule.pattern);
    if (match) {
      signals.push({
        id: rule.id,
        stage: rule.stage,
        category: rule.category,
        title: rule.title,
        matchedText: match[0],
        explanation: rule.explanation,
        weight: rule.weight,
      });
    }
  }

  // Inspect explicit URL and any embedded URLs inside pasted text
  const candidateUrls = new Set<string>();
  if (params.url?.trim()) {
    candidateUrls.add(params.url.trim());
  }
  for (const u of extractUrlsFromText(combinedText)) {
    candidateUrls.add(u);
  }

  let urlWeight = 0;
  for (const candidate of candidateUrls) {
    const res = analyzeUrlStructure(candidate);
    urlWeight += res.weight;
    for (const f of res.findings) {
      if (!urlFindings.includes(f)) {
        urlFindings.push(f);
      }
    }
  }

  if (urlFindings.length > 0) {
    signals.push({
      id: 'suspicious-url-structure',
      stage: 'approach',
      category: 'Fake Website / APK',
      title: 'Suspicious Link or Spoofed Domain',
      matchedText: Array.from(candidateUrls)[0] ?? '',
      explanation: urlFindings.join(' '),
      weight: Math.min(urlWeight, 50),
    });
  }

  // Phone / UPI heuristics
  const phoneUpi = (params.phoneOrUpi ?? '').trim();
  if (phoneUpi) {
    if (/^\+(?!91)\d{6,}/.test(phoneUpi) || /^00\d+/.test(phoneUpi)) {
      signals.push({
        id: 'international-prefix-claim',
        stage: 'approach',
        category: 'Fake Police / CBI',
        title: 'International / VoIP Country Code',
        matchedText: phoneUpi,
        explanation: 'Indian government agencies, banks, and police never call from international numbers like +44, +92, or +855.',
        weight: 28,
      });
    }
    if (phoneUpi.includes('@') && /(help|kyc|refund|care|support|police|rbi|custom)/i.test(phoneUpi)) {
      signals.push({
        id: 'impersonated-upi-handle',
        stage: 'hook',
        category: 'KYC & Bank Scam',
        title: 'Suspicious Impersonation UPI Handle',
        matchedText: phoneUpi,
        explanation: 'Official support teams and government departments never ask you to send money to a personal or lookalike UPI ID.',
        weight: 38,
      });
    }
  }

  const totalWeight = signals.reduce((acc, s) => acc + s.weight, 0);
  const baselineScore = Math.min(100, totalWeight);

  let baselineRisk: RiskLevel = 'safe';
  if (baselineScore >= 45) {
    baselineRisk = 'high';
  } else if (baselineScore >= 18) {
    baselineRisk = 'caution';
  }

  const detectedCategories = Array.from(new Set(signals.map((s) => s.category)));
  const hasApproach = signals.some((s) => s.stage === 'approach');
  const hasHook = signals.some((s) => s.stage === 'hook');

  let stageDetected: ScamStage = 'none';
  if (hasApproach && hasHook) {
    stageDetected = 'both';
  } else if (hasApproach) {
    stageDetected = 'approach';
  } else if (hasHook) {
    stageDetected = 'hook';
  }

  return {
    baselineScore,
    baselineRisk,
    detectedCategories: detectedCategories.length > 0 ? detectedCategories : ['Likely Legitimate'],
    stageDetected,
    signals,
    urlFindings,
  };
}

export function evaluateCallTriage(input: CallTriageInput): CallTriageResult {
  const highRiskClaims = new Set([
    'police_cbi',
    'trai_telecom',
    'courier_customs',
  ]);

  const criticalAsks = new Set([
    'transfer_money_upi',
    'share_otp_pin',
    'install_screen_share',
    'video_call_aadhaar',
    'click_kyc_link',
  ]);

  const highRiskTactics = new Set([
    'stay_on_call_secret',
    'arrest_warrant',
    'deadline_2_hours',
    'medical_accident',
    'guaranteed_profit',
  ]);

  const hasCriticalAsk = input.askedFor.some((a) => criticalAsks.has(a));
  const hasHighTactic = input.pressureTactics.some((t) => highRiskTactics.has(t));
  const isImpersonationClaim = highRiskClaims.has(input.callerClaim);

  if (hasCriticalAsk || isImpersonationClaim || hasHighTactic) {
    const claimMessages: Record<CallTriageInput['callerClaim'], { headline: string; truthCheck: string; script: string }> = {
      police_cbi: {
        headline: 'Hang up immediately — This is a "Digital Arrest" scam.',
        truthCheck:
          'Indian Police, CBI, ED, and Courts NEVER conduct arrests, interrogations, or bail checks over phone or video calls, and never ask you to keep calls secret or transfer "verification" money.',
        script: '"I am disconnecting this call now. If there is a real notice, send a physical summons to my address."',
      },
      trai_telecom: {
        headline: 'Hang up immediately — TRAI does not call to block SIM cards.',
        truthCheck:
          'TRAI never threatens to disconnect your mobile number in 2 hours or transfers calls to "Cyber Police." This is a scripted two-stage scam.',
        script: '"I will check my SIM status directly at my telecom store or sancharsaathi.gov.in. Goodbye."',
      },
      courier_customs: {
        headline: 'Hang up immediately — This is the fake parcel & customs scam.',
        truthCheck:
          'FedEx, DHL, and Customs never threaten arrest over phone calls or transfer you to a police officer on WhatsApp or Skype.',
        script: '"I did not send any parcel and I am disconnecting to call my family and local police station directly."',
      },
      bank_rbi: {
        headline: 'Stop right now — Real banks and RBI never ask for OTP, PIN, or urgent transfers.',
        truthCheck:
          'Neither RBI nor your bank will ever ask you to install AnyDesk, share an OTP, click a WhatsApp KYC link, or move funds to a "safe account."',
        script: '"I never complete KYC or account verification over a call. I will visit my bank branch in person."',
      },
      relative_friend: {
        headline: 'Do NOT send money yet — Verify with a callback to their saved number.',
        truthCheck:
          'AI voice cloning can copy a loved one’s voice from a 5-second social media clip. Always hang up and call their original saved number—or call another family member—before sending a single rupee.',
        script: '"Hold on, I am calling you right back on your saved number and checking with family first."',
      },
      employer_recruiter: {
        headline: 'Stop — Genuine employers never charge deposits or ask for prepaid tasks.',
        truthCheck:
          'Real recruiters do not ask for security deposits, registration fees, or Telegram "prepaid merchant tasks" before paying your salary.',
        script: '"I do not pay fees or deposits for any job or task. Please do not contact me again."',
      },
      unknown_other: {
        headline: 'High Risk — Pressure and secrecy are classic scam hooks.',
        truthCheck:
          'Anyone demanding urgency, secrecy, OTPs, screen-sharing, or immediate payment is trying to stop you from thinking clearly.',
        script: '"I am ending this call now to verify independently with my family and bank."',
      },
    };

    const selected = claimMessages[input.callerClaim];

    return {
      riskLevel: 'high',
      headline: selected.headline,
      truthCheck: selected.truthCheck,
      immediateSteps: [
        'Disconnect the call or close the video chat immediately — do not worry about sounding rude.',
        'Do NOT share any OTP, Aadhaar photo, bank balance, or install AnyDesk / TeamViewer.',
        'Call a trusted family member right away and tell them everything the caller said.',
        'If you already shared banking details or sent money, dial 1930 immediately and freeze your card/UPI.',
      ],
      sayThisOutLoud: selected.script,
      reportChannel: 'Call 1930 or report at cybercrime.gov.in and Chakshu (sancharsaathi.gov.in).',
    };
  }

  return {
    riskLevel: 'caution',
    headline: 'Stay alert — Verify independently before sharing any detail.',
    truthCheck:
      'Even if they have not asked for money or secrecy yet, unsolicited calls from banks or employers should always be verified using the official number on the back of your debit card or official website.',
    immediateSteps: [
      'Do not share personal information, Aadhaar, PAN, or OTPs on an incoming call.',
      'Hang up and dial the official helpline saved on your bank card or official app.',
      'If they call back aggressively or warn you not to tell anyone, block the number immediately.',
    ],
    sayThisOutLoud: '"Thank you, I will check directly through my official bank app or branch."',
    reportChannel: 'Report suspicious numbers on Chakshu at sancharsaathi.gov.in.',
  };
}

export function maskSensitiveDigits(input: string): string {
  // Mask 10-12 digit phone/Aadhaar numbers for public radar privacy while keeping context
  return input.replace(/\b(\d{2})\d{6}(\d{2,4})\b/g, '$1XXXXXX$2');
}
