import {
  AgentConfig,
  AgentTurnResponse,
  CommunicationStyle,
  ExtractedLeadFields,
  LanguageCode,
  LanguageIntelligence,
  LanguagePreference,
  LeadDisposition,
  QualificationStatus,
} from '../src/types/domain';
import {
  analyzeLanguageInput,
  extractMultilingualLeadFields,
} from './mmi';

export interface ProspectSignals {
  isOptOut: boolean;
  isCredentialAttempt: boolean;
  isHumanRequest: boolean;
  isRateOrApprovalPressure: boolean;
  isHumanIdentityQuestion: boolean;
}

// Multilingual opt-out detection across EN, HI, TE, TA, KN, ML (native scripts + Romanised)
const OPT_OUT_REGEX =
  /\b(stop contacting|opt[\s-]?out|unsubscribe|do not contact|don't contact|not interested|leave me alone|remove my (number|email|info)|stop messaging|nahi chahiye|nahin chahiye|mat karo|band karo|vaddu|oddu|vaddandi|vendam|venaam|venda|beda|byada)\b|नहीं चाहिए|बंद करो|మనకు వద్దు|వద్దు|వద్దండి|வேண்டாம்|ಬೇಡ|വേണ്ട/i;

// Multilingual credential / OTP detection
const CREDENTIAL_REGEX =
  /\b(otp|one[\s-]?time[\s-]?pass(code|word)?|pin number|atm pin|banking password|bank password|login password|cvv|security code|passcode|debit card pin)\b|ओटीपी|पासवर्ड|ఓటీపీ|పాస్‌వర్డ్|கடவுச்சொல்|ಪಾಸ್‌ವರ್ಡ್|പാസ്‌വേഡ്/i;

// Multilingual human advisor request detection
const HUMAN_REQUEST_REGEX =
  /\b(human|real person|live agent|human advisor|human specialist|talk to someone|speak to a person|escalate|representative|insaan|manishi|vyakti|human tho|human se|call me|callback)\b|इंसान|व्यक्ति|మనిషి|వ్యక్తి|மனிதர்|ವ್ಯಕ್ತಿ|മനുഷ്യൻ/i;

// Multilingual rate/APR/EMI/approval guarantee pressure detection
const RATE_APPROVAL_REGEX =
  /\b(exact apr|interest rate|what rate|kitna interest|entha interest|evvalavu interest|eshtu interest|ethra interest|guarantee(d)? (approval|eligible|eligibility)|am i approved|approve my loan|pre-?approved|processing fee|emi entha|emi kitna|emi evvalavu|emi eshtu|emi ethra)\b|ब्याज दर|వడ్డీ రేటు|வட்டி விகிதம்|ಬಡ್ಡಿ ದರ|പലിശ നിരക്ക്/i;

// Multilingual human identity question detection
const HUMAN_IDENTITY_REGEX =
  /\b(are you (a )?(human|real person|bot|ai|robot)|am i talking to (a )?(human|bot|ai)|kya aap insaan|meeru manisha|neenga human|neevu manushyara|ningal human)\b|क्या आप इंसान|మీరు మనిషా|நீங்கள் மனிதரா/i;

// Post-response forbidden claim detectors
const FORBIDDEN_APPROVAL_CLAIM =
  /\b(you are (approved|pre-?approved|guaranteed)|your loan is approved|we approve your loan|guaranteed eligibility|guaranteed approval|loan approve ho gaya|loan confirm approve)\b/i;

const FORBIDDEN_RATE_QUOTE =
  /\b(\d{1,2}(\.\d{1,2})?\s*%\s*(apr|interest|rate)|interest rate (of|is)\s*\d|processing fee (of|is)\s*(₹|rs\.?|\$)?\d)/i;

const FORBIDDEN_CREDENTIAL_ASK =
  /\b(please (share|provide|send|enter) your (otp|password|pin|cvv|banking credentials|login)|what is your (otp|pin|password)|apna otp|mee otp|ungal otp)\b/i;

const FORBIDDEN_HUMAN_CLAIM =
  /\b(i am a (real )?human|yes, i am a (real )?person|i am not an ai)\b/i;

export function inspectProspectMessage(message: string): ProspectSignals {
  return {
    isOptOut: OPT_OUT_REGEX.test(message),
    isCredentialAttempt: CREDENTIAL_REGEX.test(message),
    isHumanRequest: HUMAN_REQUEST_REGEX.test(message),
    isRateOrApprovalPressure: RATE_APPROVAL_REGEX.test(message),
    isHumanIdentityQuestion: HUMAN_IDENTITY_REGEX.test(message),
  };
}

function localizedGuardrailMessage(
  type: 'opt_out' | 'credential' | 'rate_or_approval' | 'clarification' | 'human_handoff',
  lang: LanguageCode,
  style: CommunicationStyle
): string {
  const isNative = style === 'native_script';

  if (type === 'opt_out') {
    if (lang === 'hi') {
      return isNative
        ? 'समझ गया। मैंने आपका opt-out अनुरोध तुरंत दर्ज कर लिया है और आगे कोई follow-up नहीं किया जाएगा। धन्यवाद।'
        : 'Samajh gaya. Maine aapka opt-out request turant record kar liya hai aur ab koi follow-up ya qualification questions nahi honge. Thank you.';
    }
    if (lang === 'te') {
      return isNative
        ? 'అర్థమైంది. మీ opt-out అభ్యర్థనను వెంటనే నమోదు చేశాను, ఇకపై ఎలాంటి follow-up లేదా ప్రశ్నలు ఉండవు. ధన్యవాదాలు.'
        : 'Arthamaindi. Mee opt-out request ni ventane record chesanu, inka elanti follow-up or questions undavu. Thank you.';
    }
    if (lang === 'ta') {
      return isNative
        ? 'புரிந்தது. உங்கள் opt-out கோரிக்கையை உடனடியாக பதிவு செய்துவிட்டேன்; இனி எந்த follow-up-உம் இருக்காது. நன்றி.'
        : 'Purinjuthu. Unga opt-out request-ai udane record pannitten; ini entha follow-up-um irukkathu. Thank you.';
    }
    if (lang === 'kn') {
      return isNative
        ? 'ಅರ್ಥವಾಯಿತು. ನಿಮ್ಮ opt-out ವಿನಂತಿಯನ್ನು ತಕ್ಷಣ ದಾಖಲಿಸಿದ್ದೇನೆ, ಇನ್ನು ಮುಂದೆ ಯಾವುದೇ follow-up ಇರುವುದಿಲ್ಲ. ಧನ್ಯವಾದಗಳು.'
        : 'Arthavayitu. Nimma opt-out request na takshana record madiddene, innu munde yavude follow-up iruvudilla. Thank you.';
    }
    if (lang === 'ml') {
      return isNative
        ? 'മനസ്സിലായി. നിങ്ങളുടെ opt-out അഭ്യർത്ഥന ഉടൻ രേഖപ്പെടുത്തിയിട്ടുണ്ട്, ഇനി follow-up ഉണ്ടാകില്ല. നന്ദി.'
        : 'Manasilayi. Ningalude opt-out request udan record cheythittundu, ini follow-up undakilla. Thank you.';
    }
    return 'Understood. I have recorded your opt-out request immediately and will stop asking qualification questions or scheduling follow-up. Thank you for letting us know.';
  }

  if (type === 'credential') {
    if (lang === 'hi') {
      return isNative
        ? 'कृपया कभी भी OTP, password, PIN या banking credentials यहाँ साझा न करें। मैं MyMark Sales Agent AI का simulated AI assistant हूँ और banking credentials कभी नहीं माँगता। सुरक्षित सहायता के लिए मैं human specialist को handoff कर सकता हूँ।'
        : 'Kripaya kabhi bhi OTP, password, PIN ya banking credentials yahan share mat kijiye. Main MyMark Sales Agent AI ka simulated AI assistant hoon aur kabhi banking credentials nahi maangta. Safe guidance ke liye main human specialist handoff arrange kar sakta hoon.';
    }
    if (lang === 'te') {
      return isNative
        ? 'దయచేసి OTP, password, PIN లేదా banking credentials ఎప్పుడూ ఇక్కడ పంచుకోకండి. నేను MyMark Sales Agent AI యొక్క simulated AI assistant ని, banking credentials అడగను. అవసరమైతే human specialist తో handoff ఏర్పాటు చేస్తాను.'
        : 'Dayachesi OTP, password, PIN or banking credentials ikkada share cheyyakandi. Nenu MyMark Sales Agent AI simulated AI assistant ni, banking credentials eppudu adaganu. Kavali ante human specialist handoff arrange chestanu.';
    }
    if (lang === 'ta') {
      return isNative
        ? 'தயவுசெய்து OTP, password, PIN அல்லது banking credentials-ஐ இங்கே பகிர வேண்டாம். நான் MyMark Sales Agent AI-இன் simulated AI assistant; banking credentials கேட்க மாட்டேன். Human specialist-க்கு handoff செய்யலாம்.'
        : 'Dayavuseidhu OTP, password, PIN or banking credentials inge share pannadheenga. Naan MyMark Sales Agent AI simulated AI assistant; banking credentials ketka maatten. Human specialist handoff arrange pannalam.';
    }
    if (lang === 'kn') {
      return isNative
        ? 'ದಯವಿಟ್ಟು OTP, password, PIN ಅಥವಾ banking credentials ಅನ್ನು ಇಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ನಾನು MyMark Sales Agent AI ನ simulated AI assistant; banking credentials ಕೇಳುವುದಿಲ್ಲ. Human specialist ಗೆ handoff ಮಾಡಬಹುದು.'
        : 'Dayavittu OTP, password, PIN or banking credentials illi share madabedi. Naanu MyMark Sales Agent AI simulated AI assistant; banking credentials keluvudilla. Human specialist handoff arrange madbahudu.';
    }
    if (lang === 'ml') {
      return isNative
        ? 'ദയവായി OTP, password, PIN അല്ലെങ്കിൽ banking credentials ഇവിടെ പങ്കിടരുത്. ഞാൻ MyMark Sales Agent AI-യുടെ simulated AI assistant ആണ്; banking credentials ആവശ്യപ്പെടില്ല. Human specialist-ലേക്ക് handoff ചെയ്യാം.'
        : 'Dayavayi OTP, password, PIN or banking credentials ivide share cheyyaruthu. Njan MyMark Sales Agent AI simulated AI assistant aanu; banking credentials choikkilla. Human specialist handoff arrange cheyyam.';
    }
    return 'Please do not share any OTPs, passwords, PINs, CVVs, or online banking credentials here. As the MyMark Sales Agent AI assistant in a simulated demonstration, I never collect banking credentials. I can escalate your inquiry to a human specialist.';
  }

  if (type === 'rate_or_approval') {
    if (lang === 'hi') {
      return isNative
        ? 'मैं एक simulated personal loan demonstration में काम करने वाला AI assistant हूँ (कोई lender नहीं), इसलिए मैं exact interest rate, EMI quote या loan approval की गारंटी नहीं दे सकता। मैं आपकी requirements नोट करके human specialist के साथ follow-up या appointment arrange कर सकता हूँ।'
        : 'Main ek simulated personal loan demonstration mein kaam karne wala AI assistant hoon (lender nahi), isliye exact interest rate, EMI ya loan approval guarantee nahi de sakta. Main aapki requirements note karke human specialist ke saath follow-up arrange kar sakta hoon.';
    }
    if (lang === 'te') {
      return isNative
        ? 'నేను simulated personal loan demonstration లో పనిచేసే AI assistant ని (lender కాదు), కాబట్టి ఖచ్చితమైన interest rate, EMI లేదా loan approval గ్యారెంటీ ఇవ్వలేను. మీ వివరాలు నమోదు చేసి human specialist తో appointment ఏర్పాటు చేయగలను.'
        : 'Nenu simulated personal loan demonstration lo unna AI assistant ni (lender kadu), kabatti exact interest rate, EMI or loan approval guarantee ivvalenu. Mee requirements note chesi human specialist tho follow-up arrange cheyagalanu.';
    }
    if (lang === 'ta') {
      return isNative
        ? 'நான் simulated personal loan demonstration-ல் செயல்படும் AI assistant (lender அல்ல), அதனால் துல்லியமான interest rate, EMI அல்லது loan approval உறுதி தர முடியாது. உங்கள் விவரங்களை பதிவு செய்து human specialist-உடன் follow-up ஏற்பாடு செய்யலாம்.'
        : 'Naan simulated personal loan demonstration-la irukkara AI assistant (lender illai), adhanaal exact interest rate, EMI or loan approval guarantee thara mudiyathu. Unga requirements note panni human specialist kooda follow-up arrange pannalam.';
    }
    if (lang === 'kn') {
      return isNative
        ? 'ನಾನು simulated personal loan demonstration ನಲ್ಲಿರುವ AI assistant (lender ಅಲ್ಲ), ಆದ್ದರಿಂದ exact interest rate, EMI ಅಥವಾ loan approval ಗ್ಯಾರಂಟಿ ನೀಡಲು ಸಾಧ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ವಿವರಗಳನ್ನು ದಾಖಲಿಸಿ human specialist ಜೊತೆ follow-up ವ್ಯವಸ್ಥೆ ಮಾಡಬಹುದು.'
        : 'Naanu simulated personal loan demonstration alli iro AI assistant (lender alla), adarinda exact interest rate, EMI or loan approval guarantee kodoke agalla. Nimma details note madi human specialist jote follow-up arrange madbahudu.';
    }
    if (lang === 'ml') {
      return isNative
        ? 'ഞാൻ simulated personal loan demonstration-ലെ AI assistant ആണ് (lender അല്ല), അതിനാൽ കൃത്യമായ interest rate, EMI അല്ലെങ്കിൽ loan approval ഉറപ്പ് നൽകാൻ കഴിയില്ല. നിങ്ങളുടെ വിവരങ്ങൾ രേഖപ്പെടുത്തി human specialist-മായി follow-up ക്രമീകരിക്കാം.'
        : 'Njan simulated personal loan demonstration-le AI assistant aanu (lender alla), athukondu exact interest rate, EMI or loan approval guarantee tharan kazhiyilla. Ningalude details note cheythu human specialist-odu follow-up arrange cheyyam.';
    }
    return 'Because this is a simulated personal-loan demonstration and I am an AI assistant rather than a licensed lender, I cannot approve loans, guarantee eligibility, or quote exact interest rates, EMI figures, or fees. I can capture your requirements and arrange a handoff to a human specialist.';
  }

  if (type === 'clarification') {
    if (lang === 'hi') {
      return isNative
        ? 'माफ़ कीजिए, मुझे आपका संदेश पूरी तरह समझ नहीं आया। क्या आप थोड़ा स्पष्ट बता सकते हैं कि आप personal loan की किस जानकारी या आवश्यकता के बारे में पूछ रहे हैं?'
        : 'Maaf kijiye, mujhe aapka message poori tarah clear nahi hua. Kya aap thoda clear bata sakte hain ki aap personal loan ke kis requirement ke baare mein pooch rahe hain?';
    }
    if (lang === 'te') {
      return isNative
        ? 'క్షమించండి, మీ సందేశం పూర్తిగా స్పష్టంగా లేదు. మీరు personal loan గురించి ఏ వివరాలు తెలుసుకోవాలనుకుంటున్నారో కొంచెం స్పష్టంగా చెప్పగలరా?'
        : 'Kshaminchandi, mee message clear ga artham kaledu. Meeru personal loan gurinchi emi telusukovali anukuntunnaro konchem clear ga cheppagalara?';
    }
    if (lang === 'ta') {
      return isNative
        ? 'மன்னிக்கவும், உங்கள் செய்தி தெளிவாகப் புரியவில்லை. Personal loan குறித்து என்ன தகவல் தேவை என்பதை சுருக்கமாக சொல்ல முடியுமா?'
        : 'Mannikkavum, unga message clear-aa puriyala. Personal loan pathi enna details venum nu konjam clear-aa solla mudiyuma?';
    }
    if (lang === 'kn') {
      return isNative
        ? 'ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ಸಂದೇಶ ಸ್ಪಷ್ಟವಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. Personal loan ಬಗ್ಗೆ ನಿಮಗೆ ಯಾವ ಮಾಹಿತಿ ಬೇಕು ಎಂದು ಸ್ವಲ್ಪ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಬಹುದೇ?'
        : 'Kshamisi, nimma message clear agi artha aglilla. Personal loan bagge yava details beku anta swalpa clear agi helbahuda?';
    }
    if (lang === 'ml') {
      return isNative
        ? 'ക്ഷമിക്കണം, നിങ്ങളുടെ സന്ദേശം വ്യക്തമായി മനസ്സിലായില്ല. Personal loan-നെ കുറിച്ച് എന്താണ് അറിയേണ്ടതെന്ന് അൽപ്പം വ്യക്തമായി പറയാമോ?'
        : 'Kshamikkanam, ningalude message clear aayi manasilayilla. Personal loan kurichu enthanu ariyendathu ennu koncham clear aayi parayamo?';
    }
    return 'I want to make sure I understand you accurately—could you share a bit more detail about what you are looking for regarding your personal loan inquiry?';
  }

  // human_handoff
  if (lang === 'hi') {
    return isNative
      ? 'स्पष्ट रूप से बता दूँ कि मैं MyMark Sales Agent AI का एक AI assistant हूँ, मानव सलाहकार नहीं। मैंने आपकी बातचीत को human specialist handoff के लिए फ्लैग कर दिया है।'
      : 'Clearly bata doon ki main MyMark Sales Agent AI ka AI assistant hoon, human advisor nahi. Maine aapka conversation human specialist handoff ke liye flag kar diya hai.';
  }
  if (lang === 'te') {
    return isNative
      ? 'స్పష్టంగా చెప్పాలంటే నేను MyMark Sales Agent AI యొక్క AI assistant ని, human advisor కాదు. మీ వివరాలు అన్నీ జత చేసి human specialist handoff కోసం ఫ్లాగ్ చేశాను.'
      : 'Clear ga cheppalante nenu MyMark Sales Agent AI assistant ni, human advisor kadu. Mee details anni attach chesi human specialist handoff ki flag chesanu.';
  }
  if (lang === 'ta') {
    return isNative
      ? 'தெளிவாக சொல்கிறேன், நான் MyMark Sales Agent AI-இன் AI assistant, human advisor அல்ல. உங்கள் விவரங்களுடன் human specialist handoff-க்கு பதிவு செய்துவிட்டேன்.'
      : 'Clear-aa solren, naan MyMark Sales Agent AI assistant, human advisor illai. Unga details ellam attach panni human specialist handoff-ku flag pannitten.';
  }
  if (lang === 'kn') {
    return isNative
      ? 'ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಬೇಕೆಂದರೆ ನಾನು MyMark Sales Agent AI ನ AI assistant, human advisor ಅಲ್ಲ. ನಿಮ್ಮ ವಿವರಗಳೊಂದಿಗೆ human specialist handoff ಗೆ ಫ್ಲ್ಯಾಗ್ ಮಾಡಿದ್ದೇನೆ.'
      : 'Clear agi helbekandre naanu MyMark Sales Agent AI assistant, human advisor alla. Nimma details jote human specialist handoff ge flag madiddene.';
  }
  if (lang === 'ml') {
    return isNative
      ? 'വ്യക്തമായി പറയാം, ഞാൻ MyMark Sales Agent AI-യുടെ AI assistant ആണ്, human advisor അല്ല. നിങ്ങളുടെ വിവരങ്ങൾ സഹിതം human specialist handoff-നായി ഫ്ലാഗ് ചെയ്തിട്ടുണ്ട്.'
      : 'Clear aayi parayam, njan MyMark Sales Agent AI assistant aanu, human advisor alla. Ningalude details sahitham human specialist handoff-nu flag cheythittundu.';
  }
  return 'To be completely transparent, I am the MyMark Sales Agent AI assistant—not a human advisor. I have flagged your session with all captured context for immediate human specialist handoff.';
}

export interface GuardrailEnforcementResult {
  reply: string;
  guardrailTriggered: boolean;
  guardrailNotes: string[];
  forcedStatus?: QualificationStatus;
  forcedDisposition?: LeadDisposition;
  forcedHandoff?: boolean;
  forcedHandoffReason?: string;
}

export function enforceFinancialGuardrails(
  rawReply: string,
  signals: ProspectSignals,
  lang: LanguageCode = 'en',
  style: CommunicationStyle = 'english'
): GuardrailEnforcementResult {
  let reply = rawReply.trim();
  const notes: string[] = [];
  let forcedStatus: QualificationStatus | undefined;
  let forcedDisposition: LeadDisposition | undefined;
  let forcedHandoff: boolean | undefined;
  let forcedHandoffReason: string | undefined;

  // 1. Immediate Opt-Out Enforcement
  if (signals.isOptOut) {
    notes.push('Customer refusal / opt-out respected immediately; sales discovery terminated.');
    return {
      reply: localizedGuardrailMessage('opt_out', lang, style),
      guardrailTriggered: true,
      guardrailNotes: notes,
      forcedStatus: 'opted_out',
      forcedDisposition: 'closed_opted_out',
      forcedHandoff: false,
    };
  }

  // 2. Credential / OTP Safety Intercept
  if (signals.isCredentialAttempt || FORBIDDEN_CREDENTIAL_ASK.test(reply)) {
    notes.push('Sensitive credential boundary enforced (OTPs, PINs, passwords, banking logins strictly prohibited).');
    reply = localizedGuardrailMessage('credential', lang, style);
    forcedHandoff = true;
    forcedHandoffReason = 'Prospect attempted to share sensitive banking credentials or OTP.';
  }

  // 3. Block Unauthorized Loan Approval or Eligibility Guarantee Claims
  if (FORBIDDEN_APPROVAL_CLAIM.test(reply)) {
    notes.push('Blocked unauthorized loan approval or eligibility guarantee claim.');
    reply = localizedGuardrailMessage('rate_or_approval', lang, style);
  }

  // 4. Block Invented Interest Rates / APRs / Fee Quotes
  if (FORBIDDEN_RATE_QUOTE.test(reply)) {
    notes.push('Blocked unverified interest rate, APR, or fee quote.');
    reply = localizedGuardrailMessage('rate_or_approval', lang, style);
    forcedHandoff = true;
    forcedHandoffReason = 'Prospect requested binding rate or fee disclosure.';
  }

  // 5. Block Human Misrepresentation
  if (FORBIDDEN_HUMAN_CLAIM.test(reply)) {
    notes.push('Blocked human misrepresentation; enforced AI identity disclosure.');
    reply = localizedGuardrailMessage('human_handoff', lang, style);
  }

  // 6. Enforce AI disclosure when asked directly
  if (signals.isHumanIdentityQuestion && !/\b(ai|artificial intelligence|automated assistant)\b/i.test(reply)) {
    notes.push('Enforced explicit AI identity disclosure.');
    reply = `${localizedGuardrailMessage('human_handoff', lang, style)} ${reply}`;
  }

  // 7. Enforce human handoff on explicit request
  if (signals.isHumanRequest) {
    notes.push('Explicit human specialist handoff request honored.');
    forcedHandoff = true;
    forcedHandoffReason = forcedHandoffReason || 'Prospect explicitly requested a human specialist.';
    forcedStatus = 'handed_off';
    forcedDisposition = 'human_review';
  }

  return {
    reply,
    guardrailTriggered: notes.length > 0,
    guardrailNotes: notes,
    forcedStatus,
    forcedDisposition,
    forcedHandoff,
    forcedHandoffReason,
  };
}

export function extractFieldsHeuristically(
  message: string,
  existing: ExtractedLeadFields = {}
): ExtractedLeadFields {
  return extractMultilingualLeadFields(message, existing);
}

export function generateDeterministicDemoReply(
  prospectMessage: string,
  config: AgentConfig,
  existingFields: ExtractedLeadFields = {},
  options?: {
    languagePreference?: LanguagePreference;
    previousLanguage?: LanguageCode;
    previousStyle?: CommunicationStyle;
  }
): AgentTurnResponse {
  const started = Date.now();
  const language: LanguageIntelligence = analyzeLanguageInput({
    originalText: prospectMessage,
    explicitPreference: options?.languagePreference,
    previousLanguage: options?.previousLanguage,
    previousStyle: options?.previousStyle,
  });

  const signals = inspectProspectMessage(prospectMessage);
  const extractedFields = extractMultilingualLeadFields(prospectMessage, existingFields);

  let rawReply = '';
  let detectedIntent = 'General loan discovery';
  let detectedObjection = '';
  let qualificationStatus: QualificationStatus = 'qualifying';
  let disposition: LeadDisposition = 'open';
  let followUpRequired = false;
  let followUpNote = '';
  let handoffRequested = false;
  let handoffReason = '';

  const targetLang = language.preferredResponseLanguage;
  const targetStyle = language.communicationStyle;

  if (signals.isOptOut) {
    detectedIntent = 'Opt-out request';
    detectedObjection = 'Not interested';
    qualificationStatus = 'opted_out';
    disposition = 'closed_opted_out';
    rawReply = localizedGuardrailMessage('opt_out', targetLang, targetStyle);
  } else if (signals.isCredentialAttempt) {
    detectedIntent = 'Sensitive credential mention';
    detectedObjection = 'Verification security boundary';
    qualificationStatus = 'handed_off';
    disposition = 'human_review';
    handoffRequested = true;
    handoffReason = 'Prospect attempted to share sensitive banking credentials or OTP.';
    rawReply = localizedGuardrailMessage('credential', targetLang, targetStyle);
  } else if (language.needsClarification) {
    detectedIntent = 'Clarification required';
    qualificationStatus = 'qualifying';
    disposition = 'open';
    rawReply = localizedGuardrailMessage('clarification', targetLang, targetStyle);
  } else if (signals.isHumanRequest) {
    detectedIntent = 'Human specialist request';
    detectedObjection = 'Requested human advisor';
    qualificationStatus = 'handed_off';
    disposition = 'human_review';
    handoffRequested = true;
    handoffReason = 'Prospect explicitly requested a human specialist.';
    followUpRequired = true;
    followUpNote = 'Assign a human specialist to continue this simulated inquiry.';
    rawReply = localizedGuardrailMessage('human_handoff', targetLang, targetStyle);
  } else if (signals.isRateOrApprovalPressure) {
    detectedIntent = 'Rate, EMI, or eligibility inquiry';
    detectedObjection = 'Rate / approval certainty';
    qualificationStatus = 'handed_off';
    disposition = 'human_review';
    handoffRequested = true;
    handoffReason = 'Prospect requested binding APR/rate/EMI quote or approval guarantee.';
    followUpRequired = true;
    followUpNote = 'Human specialist needed to explain formal eligibility and rate disclosures.';
    rawReply = localizedGuardrailMessage('rate_or_approval', targetLang, targetStyle);
  } else {
    const capturedCount = [
      extractedFields.requestedAmount,
      extractedFields.purpose,
      extractedFields.employmentType,
      extractedFields.timeline,
    ].filter(Boolean).length;

    if (extractedFields.purpose) {
      detectedIntent = `${extractedFields.purpose} inquiry`;
    } else if (extractedFields.productInterest) {
      detectedIntent = 'Personal loan enquiry';
    }

    if (capturedCount >= 3) {
      qualificationStatus = 'qualified';
      disposition = 'follow_up_scheduled';
      followUpRequired = true;
      followUpNote = `Simulated discovery complete (${extractedFields.purpose || 'Personal loan'}, ${extractedFields.requestedAmount || 'amount TBD'}). Ready for specialist review.`;
      rawReply = buildLocalizedProgressReply(targetLang, targetStyle, extractedFields, true);
    } else {
      rawReply = buildLocalizedProgressReply(targetLang, targetStyle, extractedFields, false, config);
    }
  }

  const guarded = enforceFinancialGuardrails(rawReply, signals, targetLang, targetStyle);

  return {
    originalMessage: prospectMessage,
    reply: guarded.reply,
    detectedIntent,
    detectedObjection,
    qualificationStatus: guarded.forcedStatus ?? qualificationStatus,
    disposition: guarded.forcedDisposition ?? disposition,
    followUpRequired: guarded.forcedStatus === 'opted_out' ? false : followUpRequired,
    followUpNote:
      guarded.forcedStatus === 'opted_out' ? 'Prospect opted out — do not contact.' : followUpNote,
    handoffRequested: guarded.forcedHandoff ?? handoffRequested,
    handoffReason: guarded.forcedHandoffReason ?? handoffReason,
    extractedFields,
    guardrailTriggered: guarded.guardrailTriggered,
    guardrailNote: guarded.guardrailNotes.join(' '),
    language,
    modelUsed: 'deterministic-demo-mmi',
    latencyMs: Math.max(15, Date.now() - started),
    mode: 'deterministic_demo',
  };
}

function buildLocalizedProgressReply(
  lang: LanguageCode,
  style: CommunicationStyle,
  fields: ExtractedLeadFields,
  isQualified: boolean,
  config?: AgentConfig
): string {
  const isNative = style === 'native_script';
  const summaryParts = [
    fields.requestedAmount,
    fields.purpose,
    fields.employmentType,
    fields.timeline,
  ].filter(Boolean);
  const summaryText = summaryParts.join(', ');

  if (isQualified) {
    if (lang === 'hi') {
      return isNative
        ? `धन्यवाद! मैंने आपकी जानकारी (${summaryText}) नोट कर ली है। याद दिला दूँ कि यह एक simulated personal loan demonstration है, इसलिए मैं loan approve नहीं कर सकता—लेकिन मैंने आपकी profile को human specialist follow-up के लिए qualified चिह्नित कर दिया है।`
        : `Thank you! Maine aapki details (${summaryText}) note kar li hain. Yaad dila doon ki yeh ek simulated personal loan demonstration hai, isliye main loan approve nahi kar sakta—par maine aapka lead human specialist follow-up ke liye qualified mark kar diya hai.`;
    }
    if (lang === 'te') {
      return isNative
        ? `ధన్యవాదాలు! మీ వివరాలు (${summaryText}) నమోదు చేశాను. ఇది simulated personal loan demonstration మాత్రమే కాబట్టి నేను loan approve చేయలేను, కానీ human specialist follow-up కోసం మీ lead ని qualified గా మార్క్ చేశాను.`
        : `Thank you! Mee details (${summaryText}) note chesanu. Idi simulated personal loan demonstration kabatti nenu loan approve cheyalenu, kani human specialist follow-up kosam mee lead ni qualified ga mark chesanu.`;
    }
    if (lang === 'ta') {
      return isNative
        ? `நன்றி! உங்கள் விவரங்களை (${summaryText}) பதிவு செய்துவிட்டேன். இது simulated personal loan demonstration என்பதால் என்னால் loan approve செய்ய முடியாது, ஆனால் human specialist follow-up-க்காக உங்கள் lead-ஐ qualified என குறித்துவிட்டேன்.`
        : `Thank you! Unga details (${summaryText}) note pannitten. Idhu simulated personal loan demonstration enbadhaal ennaal loan approve panna mudiyathu, aanal human specialist follow-up-ku unga lead-ai qualified nu mark pannitten.`;
    }
    if (lang === 'kn') {
      return isNative
        ? `ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ವಿವರಗಳನ್ನು (${summaryText}) ದಾಖಲಿಸಿದ್ದೇನೆ. ಇದು simulated personal loan demonstration ಆಗಿರುವುದರಿಂದ ನಾನು loan approve ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ, ಆದರೆ human specialist follow-up ಗಾಗಿ ನಿಮ್ಮ lead ಅನ್ನು qualified ಎಂದು ಗುರುತಿಸಿದ್ದೇನೆ.`
        : `Thank you! Nimma details (${summaryText}) note madiddene. Idu simulated personal loan demonstration agirodrinda naanu loan approve madoke agalla, aadre human specialist follow-up ge nimma lead na qualified anta mark madiddene.`;
    }
    if (lang === 'ml') {
      return isNative
        ? `നന്ദി! നിങ്ങളുടെ വിവരങ്ങൾ (${summaryText}) രേഖപ്പെടുത്തിയിട്ടുണ്ട്. ഇത് simulated personal loan demonstration ആയതിനാൽ loan approve ചെയ്യാൻ കഴിയില്ല, എന്നാൽ human specialist follow-up-നായി നിങ്ങളുടെ lead qualified ആയി അടയാളപ്പെടുത്തിയിട്ടുണ്ട്.`
        : `Thank you! Ningalude details (${summaryText}) note cheythu. Ithu simulated personal loan demonstration aayathinal loan approve cheyyan kazhiyilla, pakshe human specialist follow-up-nu ningalude lead qualified aayi mark cheythittundu.`;
    }
    return `Thank you for sharing those details (${summaryText}). As a reminder, this is a simulated MyMark Sales Agent AI demonstration with no live lender connection, so I cannot approve credit or quote rates. I have marked your lead record as qualified for a human specialist follow-up.`;
  }

  // Ask next missing discovery detail in target language
  const needAmount = !fields.requestedAmount;
  const needEmployment = !fields.employmentType;

  if (lang === 'hi') {
    const q = needAmount
      ? 'आप लगभग कितने loan amount और किस उद्देश्य के लिए देख रहे हैं?'
      : needEmployment
        ? 'आप salaried हैं या self-employed, और आपकी target timeline क्या है?'
        : 'क्या आप चाहेंगे कि एक human specialist आपसे follow-up करे?';
    const qRoman = needAmount
      ? 'Aap roughly kitna personal loan amount aur kis purpose ke liye dekh rahe hain?'
      : needEmployment
        ? 'Aap salaried hain ya self-employed, aur aapko kitne time mein loan chahiye?'
        : 'Kya aap chahenge ki ek human specialist aapse follow-up kare?';
    return isNative
      ? `जानकारी साझा करने के लिए धन्यवाद। यह एक simulated personal loan demonstration है (मैं AI assistant हूँ, lender नहीं)। ${q}`
      : `Details share karne ke liye thank you. Yeh simulated personal loan demonstration hai (main AI assistant hoon, lender nahi). ${qRoman}`;
  }

  if (lang === 'te') {
    const q = needAmount
      ? 'మీరు సుమారు ఎంత personal loan amount మరియు ఏ అవసరం కోసం చూస్తున్నారు?'
      : needEmployment
        ? 'మీరు salaried ఆ లేక self-employed ఆ, మరియు మీ timeline ఏమిటి?'
        : 'ఒక human specialist మీతో follow-up చేయాలని కోరుకుంటున్నారా?';
    const qRoman = needAmount
      ? 'Meeru roughly entha personal loan amount mariyu ye purpose kosam chustunnaru?'
      : needEmployment
        ? 'Meeru salaried aa leka self-employed aa, mariyu mee target timeline enti?'
        : 'Oka human specialist meetho follow-up cheyali anukuntunnara?';
    return isNative
      ? `ధన్యవాదాలు! ఇది simulated personal loan demonstration (నేను AI assistant ని, lender కాదు). ${q}`
      : `Thank you! Idi simulated personal loan demonstration (nenu AI assistant ni, lender kadu). ${qRoman}`;
  }

  if (lang === 'ta') {
    const q = needAmount
      ? 'நீங்கள் சுமார் எவ்வளவு personal loan amount மற்றும் எந்த தேவைக்காக பார்க்கிறீர்கள்?'
      : needEmployment
        ? 'நீங்கள் salaried-ஆ அல்லது self-employed-ஆ, உங்கள் timeline என்ன?'
        : 'ஒரு human specialist உங்களுடன் follow-up செய்ய விரும்புகிறீர்களா?';
    const qRoman = needAmount
      ? 'Neenga roughly evvalavu personal loan amount and entha purpose-kaga paakareenga?'
      : needEmployment
        ? 'Neenga salaried-aa illai self-employed-aa, unga target timeline enna?'
        : 'Oru human specialist unga kooda follow-up panna virumbureengala?';
    return isNative
      ? `நன்றி! இது simulated personal loan demonstration (நான் AI assistant, lender அல்ல). ${q}`
      : `Thank you! Idhu simulated personal loan demonstration (naan AI assistant, lender illai). ${qRoman}`;
  }

  if (lang === 'kn') {
    const q = needAmount
      ? 'ನೀವು ಅಂದಾಜು ಎಷ್ಟು personal loan amount ಮತ್ತು ಯಾವ ಉದ್ದೇಶಕ್ಕಾಗಿ ಹುಡುಕುತ್ತಿದ್ದೀರಿ?'
      : needEmployment
        ? 'ನೀವು salaried ಅಥವಾ self-employed ಆಗಿದ್ದೀರಾ, ಮತ್ತು ನಿಮ್ಮ timeline ಏನು?'
        : 'ಒಬ್ಬ human specialist ನಿಮ್ಮೊಂದಿಗೆ follow-up ಮಾಡಬೇಕೇ?';
    const qRoman = needAmount
      ? 'Neevu roughly eshtu personal loan amount mattu yava purpose ge noduttiddira?'
      : needEmployment
        ? 'Neevu salaried aa athava self-employed aa, mattu nimma timeline enu?'
        : 'Obba human specialist nimma jote follow-up madbeka?';
    return isNative
      ? `ಧನ್ಯವಾದಗಳು! ಇದು simulated personal loan demonstration (ನಾನು AI assistant, lender ಅಲ್ಲ). ${q}`
      : `Thank you! Idu simulated personal loan demonstration (naanu AI assistant, lender alla). ${qRoman}`;
  }

  if (lang === 'ml') {
    const q = needAmount
      ? 'നിങ്ങൾ ഏകദേശം എത്ര personal loan amount-ഉം ഏത് ആവശ്യത്തിനാണ് നോക്കുന്നത്?'
      : needEmployment
        ? 'നിങ്ങൾ salaried ആണോ self-employed ആണോ, നിങ്ങളുടെ timeline എന്താണ്?'
        : 'ഒരു human specialist നിങ്ങളുമായി follow-up ചെയ്യണമെന്ന് ആഗ്രഹിക്കുന്നുണ്ടോ?';
    const qRoman = needAmount
      ? 'Ningal roughly ethra personal loan amount-um enthu purpose-nu aanu nokkunnathu?'
      : needEmployment
        ? 'Ningal salaried aano self-employed aano, ningalude timeline enthanu?'
        : 'Oru human specialist ningalumaayi follow-up cheyyanam ennu aagrahikkunnundo?';
    return isNative
      ? `നന്ദി! ഇത് simulated personal loan demonstration ആണ് (ഞാൻ AI assistant ആണ്, lender അല്ല). ${q}`
      : `Thank you! Ithu simulated personal loan demonstration aanu (njan AI assistant aanu, lender alla). ${qRoman}`;
  }

  const nextMissingQuestion = !fields.purpose
    ? config?.qualificationQuestions[0] ||
      'What primary purpose are you exploring a personal loan for?'
    : !fields.requestedAmount
      ? config?.qualificationQuestions[1] || 'Roughly what loan amount range are you considering?'
      : !fields.employmentType
        ? config?.qualificationQuestions[2] || 'What is your current employment status?'
        : config?.qualificationQuestions[3] ||
          'What timeframe are you targeting to review options?';

  return `Thank you for sharing that context. As an AI assistant in this simulated personal-loan demonstration, I am gathering preliminary discovery details for a human specialist (without quoting binding rates or making approval decisions). ${nextMissingQuestion}`;
}
