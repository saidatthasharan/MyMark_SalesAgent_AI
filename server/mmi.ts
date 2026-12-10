import {
  CommunicationStyle,
  ExtractedLeadFields,
  InputModality,
  LanguageCode,
  LanguageIntelligence,
  LanguagePreference,
  ScriptType,
} from '../src/types/domain';
import {
  InteractionLanguageSummary,
  SpeakerRole,
  TranscriptSegment,
} from '../src/types/ci';
import { redactSensitiveData, scanAndIsolateUntrustedText } from './security';

export interface MmiInputEnvelope {
  originalText: string;
  modality?: InputModality;
  transcriptConfidence?: number;
  explicitPreference?: LanguagePreference;
  previousLanguage?: LanguageCode;
  previousStyle?: CommunicationStyle;
}

const SCRIPT_RANGES: { lang: Exclude<LanguageCode, 'en'>; regex: RegExp }[] = [
  { lang: 'hi', regex: /[\u0900-\u097F]/g },
  { lang: 'te', regex: /[\u0C00-\u0C7F]/g },
  { lang: 'ta', regex: /[\u0B80-\u0BFF]/g },
  { lang: 'kn', regex: /[\u0C80-\u0CFF]/g },
  { lang: 'ml', regex: /[\u0D00-\u0D7F]/g },
];

const ROMANISED_LEXICONS: Record<Exclude<LanguageCode, 'en'>, string[]> = {
  hi: [
    'mujhe', 'mujhko', 'chahiye', 'chaahiye', 'kitna', 'kitni', 'kya', 'hai', 'hain', 'nahi',
    'nahin', 'batao', 'bataiye', 'samjhao', 'paisa', 'paise', 'rupaye', 'mahine', 'mahina',
    'karna', 'karne', 'lena', 'milega', 'milta', 'baat', 'karo', 'kijiye', 'mera', 'meri',
    'naam', 'namaste', 'shukriya', 'dhanyavad', 'abhi', 'kal', 'aaj', 'bhi', 'mein', 'ke liye',
    'hoga', 'hogi', 'band', 'mat', 'mat karo', 'kripaya', 'kyunki', 'zaroorat', 'chahie',
    'bheja', 'bhej', 'diya', 'tak', 'aaya', 'din', 'ho gaye', 'abhi tak', 'kab', 'milegi',
  ],
  te: [
    'naku', 'naaku', 'kavali', 'kaavali', 'entha', 'yentha', 'avutundi', 'avuthundi', 'avtundi',
    'cheppandi', 'cheppu', 'vaddu', 'oddu', 'vaddandi', 'ledu', 'undi', 'unnadi', 'nenu',
    'naa', 'peru', 'namaskaram', 'dabbu', 'lakshalu', 'velu', 'nelaku', 'roju', 'ippudu',
    'matladali', 'matladandi', 'kavalsindi', 'gurinchi', 'elo', 'ela', 'emiti', 'enti',
    'chestunna', 'pani', 'udhyogam', 'udyogam', 'salari', 'konchem', 'dayachesi', 'telugu',
    'chesanu', 'chesaanu', 'inka', 'inkaa', 'raledu', 'raaledu', 'rojulu', 'rojulaindhi',
    'ayyindi', 'iyyindi', 'pampinchanu', 'teliyaledu', 'chudandi', 'kotha', 'kadu', 'kaadu',
    'epudu', 'eppudu', 'avtundhi', 'ivvaledu', 'garu', 'andi', 'nenu already',
  ],
  ta: [
    'enakku', 'enaku', 'venum', 'vendum', 'vendam', 'venaam', 'evvalavu', 'evlo', 'evalo',
    'sollunga', 'sollu', 'irukku', 'iruku', 'illai', 'illa', 'naan', 'en', 'peyar',
    'vanakkam', 'panam', 'latcham', 'aayiram', 'masam', 'maasam', 'ippo', 'ippothu',
    'pesanum', 'pesunga', 'thevai', 'epdi', 'eppadi', 'enna', 'velai', 'sambalam',
    'thayavu', 'seidhu', 'kidaikkuma', 'kidaikuma', 'varum', 'aagum', 'tamil',
    'anuppinen', 'varala', 'innum', 'naal', 'aachu', 'theriyala', 'pannen',
  ],
  kn: [
    'nanage', 'nange', 'beku', 'bekagide', 'beda', 'byada', 'eshtu', 'yestu', 'agutte',
    'aagutte', 'heli', 'heliri', 'ide', 'illa', 'naanu', 'nanu', 'nanna', 'hesaru',
    'namaskara', 'hana', 'laksha', 'saavira', 'tingalu', 'eega', 'maatadabeku', 'maatadi',
    'hege', 'yenu', 'enu', 'kelasa', 'sambala', 'dayavittu', 'sigutta', 'sigutte', 'kannada',
    'kalisi', 'kaliside', 'innu', 'barilla', 'bandilla', 'dina', 'aytu', 'madide',
  ],
  ml: [
    'enikku', 'eniku', 'venam', 'vendam', 'venda', 'ethra', 'etra', 'aakum', 'aavum',
    'parayu', 'parayoo', 'undu', 'illa', 'njan', 'ente', 'peru', 'namaskaram',
    'panam', 'laksham', 'aayiram', 'masam', 'ippol', 'samsarikkanam', 'samsarikku',
    'engane', 'enthu', 'enthaanu', 'joli', 'shambalam', 'dayavayi', 'kittumo', 'malayalam',
    'ayachu', 'vannilla', 'ithuvare', 'divasam', 'aayi', 'cheythu', 'ariyilla',
  ],
};

const CODE_MIX_STYLE_BY_LANG: Record<Exclude<LanguageCode, 'en'>, CommunicationStyle> = {
  hi: 'hinglish',
  te: 'tenglish',
  ta: 'tanglish',
  kn: 'kanglish',
  ml: 'manglish',
};

const ENGLISH_BUSINESS_TERMS = new Set([
  'loan', 'personal', 'eligibility', 'eligible', 'interest', 'rate', 'apr', 'emi',
  'documentation', 'documents', 'application', 'status', 'appointment', 'salary',
  'salaried', 'business', 'income', 'budget', 'amount', 'lakh', 'lakhs', 'lac',
  'credit', 'card', 'debt', 'consolidation', 'home', 'medical', 'education',
  'month', 'months', 'days', 'week', 'weeks', 'email', 'phone', 'call', 'whatsapp',
  'human', 'agent', 'advisor', 'specialist', 'help', 'please', 'thanks', 'thank',
  'stop', 'opt', 'out', 'unsubscribe', 'english', 'hindi', 'telugu', 'tamil',
  'kannada', 'malayalam', 'otp', 'password', 'pin', 'bank', 'approve', 'approved',
]);

const EXPLICIT_SWITCH_PATTERNS: { lang: LanguageCode; regex: RegExp }[] = [
  { lang: 'en', regex: /\b(in english|speak english|english please|switch to english|english lo|english mein|english la|english alli|english il)\b/i },
  { lang: 'hi', regex: /\b(in hindi|speak hindi|hindi mein|hindi me|हिन्दी में|हिंदी में)\b/i },
  { lang: 'te', regex: /\b(in telugu|speak telugu|telugu lo|తెలుగులో)\b/i },
  { lang: 'ta', regex: /\b(in tamil|speak tamil|tamil la|tamil il|தமிழில்)\b/i },
  { lang: 'kn', regex: /\b(in kannada|speak kannada|kannada alli|kannadadalli|ಕನ್ನಡದಲ್ಲಿ)\b/i },
  { lang: 'ml', regex: /\b(in malayalam|speak malayalam|malayalam il|മലയാളത്തിൽ)\b/i },
];

export function detectExplicitLanguageRequest(text: string): LanguageCode | null {
  for (const { lang, regex } of EXPLICIT_SWITCH_PATTERNS) {
    if (regex.test(text)) return lang;
  }
  return null;
}

export function analyzeLanguageInput(envelope: MmiInputEnvelope): LanguageIntelligence {
  const text = (envelope.originalText || '').trim();
  const explicitOverride =
    envelope.explicitPreference && envelope.explicitPreference !== 'auto'
      ? envelope.explicitPreference
      : null;

  const requestedSwitch = detectExplicitLanguageRequest(text);

  // 1. Count native Indian script characters
  const scriptCounts: Partial<Record<Exclude<LanguageCode, 'en'>, number>> = {};
  let totalNativeChars = 0;
  for (const { lang, regex } of SCRIPT_RANGES) {
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      scriptCounts[lang] = matches.length;
      totalNativeChars += matches.length;
    }
  }

  const latinLetters = (text.match(/[a-zA-Z]/g) || []).length;
  const normalizedWords = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  // 2. Score Romanised regional lexicons
  const romanisedScores: Record<Exclude<LanguageCode, 'en'>, number> = {
    hi: 0,
    te: 0,
    ta: 0,
    kn: 0,
    ml: 0,
  };

  for (const lang of Object.keys(ROMANISED_LEXICONS) as Exclude<LanguageCode, 'en'>[]) {
    const lexicon = ROMANISED_LEXICONS[lang];
    for (const token of lexicon) {
      if (token.includes(' ')) {
        if (text.toLowerCase().includes(token)) romanisedScores[lang] += 2;
      } else if (normalizedWords.includes(token)) {
        romanisedScores[lang] += 1;
      }
    }
  }

  // Disambiguate shared Romanised words using distinctive markers
  if (normalizedWords.includes('namaskaram') && romanisedScores.te === romanisedScores.ml) {
    if (text.toLowerCase().includes('naku') || text.toLowerCase().includes('kavali')) {
      romanisedScores.te += 2;
    }
  }

  const sortedNative = (Object.entries(scriptCounts) as [Exclude<LanguageCode, 'en'>, number][])
    .sort((a, b) => b[1] - a[1]);

  const sortedRoman = (Object.entries(romanisedScores) as [Exclude<LanguageCode, 'en'>, number][])
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1]);

  let primaryLanguage: LanguageCode = 'en';
  const secondarySet = new Set<LanguageCode>();
  let scriptType: ScriptType = 'latin';
  let communicationStyle: CommunicationStyle = 'english';
  let confidence = 0.85;

  if (sortedNative.length > 0) {
    primaryLanguage = sortedNative[0][0];
    if (sortedNative.length > 1) {
      for (const [secLang] of sortedNative.slice(1)) secondarySet.add(secLang);
    }
    if (latinLetters >= 3) {
      secondarySet.add('en');
      scriptType = 'mixed';
      // Native script + embedded English business terms still prefers natural native script response
      communicationStyle = 'native_script';
    } else {
      scriptType = 'native';
      communicationStyle = 'native_script';
    }
    confidence = 0.96;
  } else if (sortedRoman.length > 0) {
    const [topRomanLang, topScore] = sortedRoman[0];
    primaryLanguage = topRomanLang;
    scriptType = 'romanised';
    const hasEnglishWord = normalizedWords.some(
      (w) => ENGLISH_BUSINESS_TERMS.has(w) || (w.length >= 3 && /^[a-z]+$/.test(w) && !ROMANISED_LEXICONS[topRomanLang].includes(w))
    );
    if (hasEnglishWord) {
      secondarySet.add('en');
      scriptType = 'mixed';
    }
    communicationStyle = CODE_MIX_STYLE_BY_LANG[topRomanLang];
    confidence = topScore >= 2 ? 0.9 : 0.78;

    for (const [otherLang, score] of sortedRoman.slice(1)) {
      if (score >= 1) secondarySet.add(otherLang);
    }
  } else if (latinLetters >= 2) {
    primaryLanguage = 'en';
    scriptType = 'latin';
    communicationStyle = 'english';
    confidence = 0.88;
  } else {
    // Very short numeric, punctuation, or unclear input
    primaryLanguage = envelope.previousLanguage || 'en';
    scriptType = 'latin';
    communicationStyle = envelope.previousStyle || 'english';
    confidence = 0.45;
  }

  // Detect ambiguous/unclear messages (e.g., gibberish, single punctuation, ultra-short unclear tokens)
  const meaningfulAlpha = text.replace(/[\d\s₹$,.?!\-+]/g, '');
  const looksGibberish =
    text.length < 2 ||
    (meaningfulAlpha.length > 0 &&
      totalNativeChars === 0 &&
      sortedRoman.length === 0 &&
      normalizedWords.length === 1 &&
      normalizedWords[0].length <= 3 &&
      !['hi', 'hey', 'yes', 'no', 'ok', 'emi', 'apr', 'otp', 'pin', 'bye'].includes(
        normalizedWords[0]
      )) ||
    /^[^a-zA-Z\u0900-\u0D7F]+$/.test(text);

  const needsClarification =
    looksGibberish ||
    (typeof envelope.transcriptConfidence === 'number' && envelope.transcriptConfidence < 0.55) ||
    confidence < 0.5;

  // Determine preferred response language:
  // Priority 1: Explicit UI language override
  // Priority 2: In-message explicit switch ("in English", "Telugu lo cheppandi")
  // Priority 3: Detected language of current message (unless ambiguous, then preserve previous)
  let preferredResponseLanguage: LanguageCode = primaryLanguage;
  let explicitOverrideApplied = false;

  if (explicitOverride) {
    preferredResponseLanguage = explicitOverride;
    explicitOverrideApplied = true;
    communicationStyle = explicitOverride === 'en' ? 'english' : 'native_script';
  } else if (requestedSwitch) {
    preferredResponseLanguage = requestedSwitch;
    communicationStyle =
      requestedSwitch === 'en'
        ? 'english'
        : scriptType === 'native'
          ? 'native_script'
          : CODE_MIX_STYLE_BY_LANG[requestedSwitch];
  } else if (needsClarification && envelope.previousLanguage) {
    preferredResponseLanguage = envelope.previousLanguage;
    communicationStyle = envelope.previousStyle || communicationStyle;
  }

  const languageSwitched = Boolean(
    envelope.previousLanguage && envelope.previousLanguage !== preferredResponseLanguage
  );

  // Clean normalized internal tag for audit/debugging without losing original message
  const normalizedInterpretation = needsClarification
    ? 'Low-confidence or ambiguous customer message; request short clarification.'
    : `Detected ${preferredResponseLanguage.toUpperCase()} (${communicationStyle}, ${scriptType} script)${
        languageSwitched ? ' — mid-conversation switch' : ''
      }.`;

  return {
    primaryLanguage,
    secondaryLanguages: Array.from(secondarySet),
    scriptType,
    communicationStyle,
    preferredResponseLanguage,
    languageSwitched,
    explicitOverrideApplied,
    confidence: needsClarification ? Math.min(confidence, 0.45) : confidence,
    needsClarification,
    normalizedInterpretation,
  };
}

export function extractMultilingualLeadFields(
  message: string,
  existing: ExtractedLeadFields = {}
): ExtractedLeadFields {
  const next: ExtractedLeadFields = { ...existing };

  // Extract income / salary first so salary figures (e.g., "salary 65k") do not overwrite requested loan amount
  const incomeRegex =
    /(?:salary|salari|sambalam|sambala|shambalam|income|earn(?:ing)?|make|జీతం|वेतन|सैलरी|சம்பளம்|ಸಂಬಳ|ശമ്പളം)\s*(?:is|around|about|approx\.?|hai|undi|irukku|ide|undu)?\s*((?:₹|rs\.?|\$)?\s*[\d,]+(?:\.\d+)?\s*(?:k|lakhs?|lacs?|per month|\/mo|monthly|pm)?)/i;
  const incomeMatch = message.match(incomeRegex);
  let textForLoanAmount = message;
  if (incomeMatch && incomeMatch[1] && incomeMatch[1].trim().length >= 2) {
    next.monthlyIncomeBand = incomeMatch[1].trim();
    textForLoanAmount = message.replace(incomeMatch[0], ' ');
  }

  // Indian & international loan amounts across Latin + native Indic scripts (e.g., ₹5 lakh, 3 లక్షల, 2 லட்சம், 4 ಲಕ್ಷ, 3 ലക്ഷം)
  const indianAmountMatch = textForLoanAmount.match(
    /(?:₹|rs\.?|inr|\$)?\s*\d+(?:\.\d{1,2})?\s*(?:(?:lakhs?|lacs?|lakshalu|laksha|laksham|latcham|crores?|cr|k|thousand|velu|saavira|aayiram)\b|(?:लाख|करोड़|हज़ार|हजार|లక్షలు|లక్షల|లక్ష|వేలు|லட்சம்|ஆயிரம்|ಲಕ್ಷ|ಸಾವಿರ|ലക്ഷം|ആയിരം))|(?:₹|rs\.?|\$)\s?[\d,]+(?:\.\d{1,2})?|\b\d{1,2},\d{2},\d{3}\b|\b\d{1,3}(?:,\d{3})+\b/i
  );
  if (indianAmountMatch) {
    next.requestedAmount = indianAmountMatch[0].trim();
  }

  // Product interest
  if (/personal\s*loan|పర్సనల్\s*లోన్|पर्सनल\s*लोन|பர்சனல்\s*லோன்|ಪರ್ಸನಲ್\s*ಲೋನ್|പേഴ്സണൽ\s*ലോൺ|\bloan\b|లోన్|लोन|லோன்|ಲೋನ್|ലോൺ/i.test(message)) {
    next.productInterest = 'Personal Loan (Simulated)';
  }

  // Purpose across English, native scripts & Romanised patterns
  if (/debt consolidation|credit card|consolidat|కర్జ్|कर्ज|క्रेडिट కార్డ్|கடன் அடைக்க/i.test(message)) {
    next.purpose = 'Debt consolidation';
  } else if (/home improvement|renovat|remodel|house|ghar|illu|veedu|mane|veed/i.test(message)) {
    next.purpose = 'Home improvement';
  } else if (/medical|hospital|health|treatment|చికిత్స|इलाज|மருத்துவ|వైద్య/i.test(message)) {
    next.purpose = 'Medical expense';
  } else if (/wedding|marriage|shaadi|pelli|kalyanam|maduve|vivaham|పెళ్లి|शादी|திருமணம்/i.test(message)) {
    next.purpose = 'Wedding / family event';
  } else if (/education|tuition|college|study|padhai|chaduvu|padippu|विद्या|చదువు/i.test(message)) {
    next.purpose = 'Education';
  } else if (/business|vyapar|vyaparam|தொழில்|వ్యాపారం|व्यापार/i.test(message)) {
    next.purpose = 'Business / working capital';
  }

  // Employment type
  if (/self[\s-]?employed|freelanc|contractor|business owner|apna business|sontha business|स्वयं|స్వయం|சுய தொழில்/i.test(message)) {
    next.employmentType = 'Self-employed';
  } else if (/salaried|salary|job|full[\s-]?time|employee|naukri|udhyogam|udyogam|velai|kelasa|joli|sambalam|sambala|shambalam|नौकरी|ఉద్యోగం|வேலை|ಕೆಲಸ|ജോലി/i.test(message)) {
    next.employmentType = 'Salaried';
  } else if (/retired|pension/i.test(message)) {
    next.employmentType = 'Retired';
  }

  // Timeline
  if (/immediate|urgent|asap|this week|turant|ventane|udane|takkana|ippudu|eega|ippo|ippol|तुरंत|వెంటనే|உடனே/i.test(message)) {
    next.timeline = 'Immediate (1-2 weeks)';
  } else if (/30 days|next month|within a month|ek mahina|oka nela|oru masam|ondu tingalu|1 month/i.test(message)) {
    next.timeline = 'Within 30 days';
  } else if (/2-3 months|quarter|few months|konni nelalu|kuch mahine/i.test(message)) {
    next.timeline = '1-3 months';
  }

  // Contact preference & email/phone capture (voluntarily provided only)
  const emailMatch = message.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    next.contactDetails = emailMatch[0];
    next.preferredContact = 'Email';
  }
  const phoneMatch = message.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/);
  if (phoneMatch) {
    next.contactDetails = phoneMatch[0];
    next.preferredContact = 'Phone';
  } else if (/whatsapp/i.test(message)) {
    next.preferredContact = 'WhatsApp';
  } else if (/email/i.test(message) && !next.preferredContact) {
    next.preferredContact = 'Email';
  } else if (/phone|call|callback|appointment|సమావేశం|कॉल/i.test(message) && !next.preferredContact) {
    next.preferredContact = 'Phone call / Appointment';
  }

  // Customer name when explicitly introduced
  const nameMatch = message.match(
    /(?:my name is|i am|mera naam|naa peru|en peyar|nanna hesaru|ente peru)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?|[a-z]{3,20}(?:\s+[a-z]{2,20})?)/i
  );
  if (nameMatch && nameMatch[1]) {
    const candidate = nameMatch[1].trim();
    if (!['looking', 'interested', 'salaried', 'exploring', 'calling', 'asking', 'self'].includes(candidate.toLowerCase())) {
      next.customerName = candidate
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
  }

  return next;
}

export function buildMmiPromptDirectives(lang: LanguageIntelligence): string {
  const langNameMap: Record<LanguageCode, string> = {
    en: 'English',
    hi: 'Hindi',
    te: 'Telugu',
    ta: 'Tamil',
    kn: 'Kannada',
    ml: 'Malayalam',
  };
  const targetName = langNameMap[lang.preferredResponseLanguage];

  const styleInstruction =
    lang.communicationStyle === 'english'
      ? 'Respond in clear, natural English.'
      : lang.communicationStyle === 'native_script'
        ? `Respond naturally in ${targetName} using native ${targetName} script, while preserving standard English financial/business terms (personal loan, eligibility, interest rate, EMI, documentation, application status, appointment) naturally rather than stiff literal translations.`
        : `Respond naturally in conversational ${lang.communicationStyle.toUpperCase()} (${targetName} written in Roman script blended with natural English business terms like personal loan, eligibility, interest rate, EMI, documentation, appointment). Avoid robotic or overly formal literal translations.`;

  return [
    `MYMARK MULTILINGUAL INTELLIGENCE (MMI) DIRECTIVE:`,
    `- Detected primary language: ${langNameMap[lang.primaryLanguage]} (${lang.primaryLanguage}), script: ${lang.scriptType}, style: ${lang.communicationStyle}, confidence: ${Math.round(lang.confidence * 100)}%.`,
    `- Target response language: ${targetName} (${lang.preferredResponseLanguage})${lang.explicitOverrideApplied ? ' [EXPLICIT CUSTOMER OVERRIDE]' : ''}${lang.languageSwitched ? ' [MID-CONVERSATION SWITCH — MAINTAIN FULL CONTEXT, DO NOT RESTART QUALIFICATION]' : ''}.`,
    `- ${styleInstruction}`,
    lang.needsClarification
      ? `- CLARIFICATION REQUIRED: Customer input had low confidence or was ambiguous. Do NOT pretend to understand or guess missing facts. Ask one polite, short clarification question in ${targetName}.`
      : `- Keep responses natural, warm, concise (2-4 sentences), and maintain complete continuity with earlier conversation context.`,
    `- Language-independent extraction: Populate extractedFields in clean English/numeric values (e.g., requestedAmount="₹5 lakh", purpose="Debt consolidation", employmentType="Salaried") regardless of customer language. NEVER invent or infer sensitive financial facts not stated by the customer.`,
  ].join('\n');
}

export interface RawTranscriptSegmentInput {
  segmentId?: string;
  speaker: SpeakerRole;
  speakerLabel: string;
  startMs: number;
  endMs: number;
  text: string;
  asrConfidence?: number;
}

function buildNormalizedEnglishNote(
  redactedText: string,
  detectedLanguage: LanguageCode,
  style: CommunicationStyle
): string {
  if (detectedLanguage === 'en') return redactedText;

  // Lightweight deterministic semantic gloss for common Indian code-mixed support phrases
  // (AI interpretation layer refines full translation without ever replacing originalText).
  const lower = redactedText.toLowerCase();
  const hints: string[] = [];
  if (/(submit|upload|pampinchanu|bhej|anuppinen|kalisi|ayachu).*(document|doc|kyc|slip|paper)|document.*(submit|chesanu|bheja|upload)/i.test(lower)) {
    hints.push('Customer states documents were already submitted.');
  }
  if (/(4 days|four days|nalugu rojulu|4 rojulu|char din|4 din|still|inka|abhi tak|innum).*(no update|raledu|raaledu|nahi aaya|varala|barilla|vannilla|status|delay|pending|update)/i.test(lower) || /(no update|raledu|raaledu|status teliyaledu|update ledu|abhi tak)/i.test(lower)) {
    hints.push('Customer reports no status update / processing delay.');
  }
  if (/(not a new|kotha loan kadu|kotha kadu|naya loan nahi|existing application|already applied|already submit)/i.test(lower)) {
    hints.push('Customer clarifies this is an existing application, not a new inquiry.');
  }
  if (/(urgent|ventane|immediately|asap|frustrated|delay|escalat|callback|call back|check chesi|cheppandi)/i.test(lower)) {
    hints.push('Customer expresses urgency and requests immediate status resolution.');
  }
  if (/(double charge|charged twice|duplicate|refund|billing|invoice)/i.test(lower)) {
    hints.push('Customer reports a billing discrepancy / duplicate charge.');
  }

  if (hints.length > 0) {
    return `[${detectedLanguage.toUpperCase()} / ${style}] ${hints.join(' ')}`;
  }
  return `[${detectedLanguage.toUpperCase()} / ${style}] ${redactedText}`;
}

/**
 * MMI v2 — Post-Interaction Segment-Level Multilingual Intelligence.
 * Preserves originalText untouched on every segment while computing redactedText,
 * per-segment language/script/code-mix detection, switch points, and prompt-injection flags.
 */
export function analyzeTranscriptSegments(
  interactionId: string,
  rawSegments: RawTranscriptSegmentInput[],
  reportingLanguage: LanguageCode = 'en'
): {
  segments: TranscriptSegment[];
  languageSummary: InteractionLanguageSummary;
} {
  const segments: TranscriptSegment[] = [];
  const languageCounts = new Map<LanguageCode, number>();
  const customerLanguageCounts = new Map<LanguageCode, number>();
  const stylesSet = new Set<CommunicationStyle>();
  const switchPoints: InteractionLanguageSummary['switchPoints'] = [];

  let prevCustomerLang: LanguageCode | undefined;
  let prevCustomerStyle: CommunicationStyle | undefined;

  for (let idx = 0; idx < rawSegments.length; idx++) {
    const raw = rawSegments[idx];
    const segmentId = raw.segmentId?.trim() || `seg_${String(idx + 1).padStart(3, '0')}`;
    const originalText = String(raw.text || '');
    const redaction = redactSensitiveData(originalText);
    const injection = scanAndIsolateUntrustedText(redaction.redactedText);

    const mmi = analyzeLanguageInput({
      originalText,
      modality: 'voice_transcript',
      transcriptConfidence: raw.asrConfidence,
      previousLanguage: raw.speaker === 'customer' ? prevCustomerLang : undefined,
      previousStyle: raw.speaker === 'customer' ? prevCustomerStyle : undefined,
    });

    const detectedLang = mmi.primaryLanguage;
    languageCounts.set(detectedLang, (languageCounts.get(detectedLang) || 0) + 1);
    for (const sec of mmi.secondaryLanguages) {
      languageCounts.set(sec, (languageCounts.get(sec) || 0) + 0.5);
    }
    stylesSet.add(mmi.communicationStyle);

    if (raw.speaker === 'customer') {
      customerLanguageCounts.set(
        detectedLang,
        (customerLanguageCounts.get(detectedLang) || 0) + 1
      );
      if (prevCustomerLang && prevCustomerLang !== detectedLang) {
        switchPoints.push({
          segmentId,
          from: prevCustomerLang,
          to: detectedLang,
          timestampMs: raw.startMs,
        });
      }
      prevCustomerLang = detectedLang;
      prevCustomerStyle = mmi.communicationStyle;
    }

    const isUncertain =
      mmi.needsClarification ||
      (typeof raw.asrConfidence === 'number' && raw.asrConfidence < 0.65);

    const normalizedText = buildNormalizedEnglishNote(
      redaction.redactedText,
      detectedLang,
      mmi.communicationStyle
    );

    segments.push({
      segmentId,
      interactionId,
      speaker: raw.speaker,
      speakerLabel: raw.speakerLabel || raw.speaker,
      startMs: raw.startMs,
      endMs: raw.endMs,
      originalText,
      redactedText: redaction.redactedText,
      redactionCount: redaction.redactionCount,
      detectedLanguage: detectedLang,
      secondaryLanguages: mmi.secondaryLanguages,
      scriptType: mmi.scriptType,
      communicationStyle: mmi.communicationStyle,
      normalizedText,
      translationText: detectedLang === 'en' ? undefined : normalizedText,
      asrConfidence: raw.asrConfidence,
      isUncertain,
      promptInjectionFlagged: injection.flagged,
    });
  }

  const dominantMap = customerLanguageCounts.size > 0 ? customerLanguageCounts : languageCounts;
  const sortedDominant = Array.from(dominantMap.entries()).sort((a, b) => b[1] - a[1]);
  const primaryLanguage: LanguageCode = sortedDominant[0]?.[0] || 'en';

  const languagesDetected = Array.from(languageCounts.keys());

  return {
    segments,
    languageSummary: {
      primaryLanguage,
      languagesDetected: languagesDetected.length > 0 ? languagesDetected : ['en'],
      codeMixedStyles: Array.from(stylesSet),
      languageSwitchCount: switchPoints.length,
      switchPoints,
      reportingLanguage,
    },
  };
}

