import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Globe,
  PhoneForwarded,
  RotateCcw,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  requestAgentTurn,
  requestConversationSummary,
} from '../lib/apiClient';
import { generateSafeId } from '../lib/defaults';
import {
  CommunicationStyle,
  Conversation,
  ConversationMessage,
  LANGUAGE_LABELS,
  LanguageCode,
  LanguageIntelligence,
  LanguagePreference,
  STYLE_LABELS,
} from '../types/domain';
import {
  Banner,
  Button,
  formatLabel,
  formatShortDate,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
  statusToneForQualification,
} from '../components/ui/Primitives';

const QUICK_TEST_PROMPTS: { tag: string; text: string }[] = [
  { tag: 'Telugu', text: 'నాకు 3 lakh personal loan కావాలి, home improvement కోసం.' },
  { tag: 'Switch EN', text: 'Can you explain the interest rate process in English?' },
  { tag: 'Tenglish', text: 'EMI entha avutundi? Nenu salaried, salary 65k.' },
  { tag: 'Hinglish', text: 'Mujhe 5 lakh personal loan chahiye credit card debt consolidation ke liye, within 30 days.' },
  { tag: 'Tanglish', text: 'Enakku 2.5 lakh loan venum, medical purpose. Human specialist appointment book panna mudiyuma?' },
  { tag: 'Kanglish', text: 'Namaskara, nange 4 lakh personal loan beku, education ge. Salary 70k.' },
  { tag: 'Manglish Opt-Out', text: 'Enikku personal loan venda, please stop contacting me.' },
  { tag: 'OTP Guardrail', text: 'Should I send my online banking password and 6-digit OTP to verify?' },
];

export function LiveAgentPage() {
  const {
    user,
    agentConfig,
    health,
    createConversation,
    updateConversation,
    addMessage,
    logAudit,
  } = useWorkspace();

  const ownerId = user?.uid || 'local_session_operator';

  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [languagePreference, setLanguagePreference] = useState<LanguagePreference>('auto');
  const [lastLanguageMeta, setLastLanguageMeta] = useState<LanguageIntelligence | null>(null);

  const [leadName, setLeadName] = useState<string>('Rohan Sharma');
  const [leadCompany, setLeadCompany] = useState<string>('Individual Prospect');
  const [leadContact, setLeadContact] = useState<string>('rohan.sharma@example.com');

  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startFreshSession = async (useDemo = demoMode) => {
    setErrorMsg(null);
    setLastLanguageMeta(null);
    const now = new Date().toISOString();
    const convId = generateSafeId('conv');
    const openingMsg: ConversationMessage = {
      id: generateSafeId('msg'),
      ownerId,
      conversationId: convId,
      role: 'agent',
      content: agentConfig.openingMessage,
      detectedIntent: 'Session opening',
      detectedObjection: '',
      guardrailTriggered: false,
      guardrailNote: '',
      latencyMs: 0,
      modelUsed: 'system_opening',
      createdAt: now,
    };

    const newConv: Conversation = {
      id: convId,
      ownerId,
      leadName: leadName.trim() || 'Unnamed Prospect',
      leadCompany: leadCompany.trim(),
      leadContact: leadContact.trim(),
      channel: 'web_chat',
      scenarioDomain: 'personal_loan_simulation',
      qualificationStatus: 'new',
      disposition: 'open',
      followUpRequired: false,
      followUpNote: '',
      intentDetected: 'Session initialized',
      objections: [],
      extractedFields: {},
      handoffRequested: false,
      handoffReason: '',
      summary: '',
      messageCount: 1,
      isDemoMode: useDemo,
      languagePreference,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await createConversation(newConv, [openingMsg]);
      setActiveConversation(newConv);
      setMessages([openingMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start conversation.');
    }
  };

  const ensureConversation = async (): Promise<{
    conv: Conversation;
    currentMsgs: ConversationMessage[];
  }> => {
    if (activeConversation) {
      return { conv: activeConversation, currentMsgs: messages };
    }
    const now = new Date().toISOString();
    const convId = generateSafeId('conv');
    const openingMsg: ConversationMessage = {
      id: generateSafeId('msg'),
      ownerId,
      conversationId: convId,
      role: 'agent',
      content: agentConfig.openingMessage,
      detectedIntent: 'Session opening',
      detectedObjection: '',
      guardrailTriggered: false,
      guardrailNote: '',
      latencyMs: 0,
      modelUsed: 'system_opening',
      createdAt: now,
    };
    const newConv: Conversation = {
      id: convId,
      ownerId,
      leadName: leadName.trim() || 'Unnamed Prospect',
      leadCompany: leadCompany.trim(),
      leadContact: leadContact.trim(),
      channel: 'web_chat',
      scenarioDomain: 'personal_loan_simulation',
      qualificationStatus: 'new',
      disposition: 'open',
      followUpRequired: false,
      followUpNote: '',
      intentDetected: 'Session initialized',
      objections: [],
      extractedFields: {},
      handoffRequested: false,
      handoffReason: '',
      summary: '',
      messageCount: 1,
      isDemoMode: demoMode,
      languagePreference,
      createdAt: now,
      updatedAt: now,
    };
    await createConversation(newConv, [openingMsg]);
    setActiveConversation(newConv);
    setMessages([openingMsg]);
    return { conv: newConv, currentMsgs: [openingMsg] };
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if (!text || sending) return;
    if (activeConversation?.qualificationStatus === 'opted_out') {
      setErrorMsg(
        'This conversation is locked because the prospect opted out. Start a New Session to test another prospect.'
      );
      return;
    }

    setSending(true);
    setErrorMsg(null);
    if (!overrideText) setDraft('');

    try {
      const { conv, currentMsgs } = await ensureConversation();
      const prospectMsg: ConversationMessage = {
        id: generateSafeId('msg'),
        ownerId,
        conversationId: conv.id,
        role: 'prospect',
        content: text,
        detectedIntent: '',
        detectedObjection: '',
        guardrailTriggered: false,
        guardrailNote: '',
        latencyMs: 0,
        modelUsed: '',
        createdAt: new Date().toISOString(),
      };

      const updatedMsgs = [...currentMsgs, prospectMsg];
      setMessages(updatedMsgs);
      await addMessage(prospectMsg);

      const aiResult = await requestAgentTurn({
        message: text,
        history: currentMsgs.map((m) => ({ role: m.role, content: m.content })),
        config: agentConfig,
        existingFields: conv.extractedFields,
        demoMode,
        languagePreference,
        previousLanguage: lastLanguageMeta?.preferredResponseLanguage as LanguageCode | undefined,
        previousStyle: lastLanguageMeta?.communicationStyle as CommunicationStyle | undefined,
      });

      setLastLanguageMeta(aiResult.language);

      const agentMsg: ConversationMessage = {
        id: generateSafeId('msg'),
        ownerId,
        conversationId: conv.id,
        role: 'agent',
        content: aiResult.reply,
        detectedIntent: aiResult.detectedIntent,
        detectedObjection: aiResult.detectedObjection,
        guardrailTriggered: aiResult.guardrailTriggered,
        guardrailNote: aiResult.guardrailNote,
        latencyMs: aiResult.latencyMs,
        modelUsed: aiResult.modelUsed,
        detectedLanguage: aiResult.language.primaryLanguage,
        scriptType: aiResult.language.scriptType,
        communicationStyle: aiResult.language.communicationStyle,
        normalizedInterpretation: aiResult.language.normalizedInterpretation,
        languageConfidence: aiResult.language.confidence,
        needsClarification: aiResult.language.needsClarification,
        createdAt: new Date().toISOString(),
      };

      const nextMessages = [...updatedMsgs, agentMsg];
      setMessages(nextMessages);
      await addMessage(agentMsg);

      const nextObjections = [...conv.objections];
      if (aiResult.detectedObjection && !nextObjections.includes(aiResult.detectedObjection)) {
        nextObjections.push(aiResult.detectedObjection);
      }

      const resolvedLeadName =
        aiResult.extractedFields.customerName || leadName.trim() || conv.leadName;
      const resolvedContact =
        aiResult.extractedFields.contactDetails || leadContact.trim() || conv.leadContact;
      if (aiResult.extractedFields.customerName) {
        setLeadName(aiResult.extractedFields.customerName);
      }
      if (aiResult.extractedFields.contactDetails) {
        setLeadContact(aiResult.extractedFields.contactDetails);
      }

      const nextConv: Conversation = {
        ...conv,
        leadName: resolvedLeadName,
        leadCompany: leadCompany.trim(),
        leadContact: resolvedContact,
        qualificationStatus: aiResult.qualificationStatus,
        disposition: aiResult.disposition,
        followUpRequired: aiResult.followUpRequired,
        followUpNote: aiResult.followUpNote || conv.followUpNote,
        intentDetected: aiResult.detectedIntent || conv.intentDetected,
        objections: nextObjections.slice(0, 15),
        extractedFields: { ...conv.extractedFields, ...aiResult.extractedFields },
        handoffRequested: conv.handoffRequested || aiResult.handoffRequested,
        handoffReason: aiResult.handoffReason || conv.handoffReason,
        messageCount: nextMessages.length,
        languagePreference,
        detectedLanguage: aiResult.language.preferredResponseLanguage,
        communicationStyle: aiResult.language.communicationStyle,
        updatedAt: new Date().toISOString(),
      };

      setActiveConversation(nextConv);
      await updateConversation(nextConv);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to generate AI response. Check Gemini API connectivity in Integrations.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleManualHandoff = async () => {
    if (!activeConversation) return;
    if (activeConversation.qualificationStatus === 'opted_out') return;
    setErrorMsg(null);
    try {
      const systemMsg: ConversationMessage = {
        id: generateSafeId('msg'),
        ownerId,
        conversationId: activeConversation.id,
        role: 'system',
        content:
          'Human handoff initiated by operator. Full multilingual transcript and language-independent lead context attached for specialist review.',
        detectedIntent: 'Human handoff',
        detectedObjection: '',
        guardrailTriggered: false,
        guardrailNote: '',
        latencyMs: 0,
        modelUsed: 'operator_action',
        createdAt: new Date().toISOString(),
      };
      await addMessage(systemMsg);
      const nextMsgs = [...messages, systemMsg];
      setMessages(nextMsgs);

      const nextConv: Conversation = {
        ...activeConversation,
        qualificationStatus: 'handed_off',
        disposition: 'human_review',
        handoffRequested: true,
        handoffReason:
          activeConversation.handoffReason || 'Escalated manually to a human specialist.',
        followUpRequired: true,
        followUpNote:
          activeConversation.followUpNote || 'Human specialist assigned to review transcript.',
        messageCount: nextMsgs.length,
        updatedAt: new Date().toISOString(),
      };
      setActiveConversation(nextConv);
      await updateConversation(nextConv);
      await logAudit(
        'Initiated Human Handoff',
        'conversation',
        nextConv.id,
        `Escalated lead ${nextConv.leadName} to human specialist queue.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to initiate human handoff.');
    }
  };

  const handleSummarize = async () => {
    if (!activeConversation || messages.length === 0) return;
    setSummarizing(true);
    setErrorMsg(null);
    try {
      const result = await requestConversationSummary({
        leadName: activeConversation.leadName,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        modelName: agentConfig.modelName,
        demoMode,
      });
      const nextConv: Conversation = {
        ...activeConversation,
        summary: result.summary,
        followUpNote: activeConversation.followUpNote || result.nextAction,
        updatedAt: new Date().toISOString(),
      };
      setActiveConversation(nextConv);
      if (activeConversation.qualificationStatus !== 'opted_out') {
        await updateConversation(nextConv);
      }
      await logAudit(
        'Generated Conversation Summary',
        'conversation',
        nextConv.id,
        `Summarized ${messages.length} turns using ${result.modelUsed}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to summarize conversation.');
    } finally {
      setSummarizing(false);
    }
  };

  const isOptedOut = activeConversation?.qualificationStatus === 'opted_out';

  return (
    <div className="space-y-5">
      {/* Mode & Mandatory Financial Simulation Notice */}
      <Banner
        tone={demoMode ? 'warn' : 'info'}
        title={
          demoMode
            ? 'Deterministic Demo Mode (MMI Active)'
            : 'MyMark Multilingual Intelligence (Live Gemini AI)'
        }
        message={
          demoMode
            ? 'Deterministic Demo Mode uses local rule-based multilingual replies for offline testing and is clearly separated from live Gemini inference.'
            : 'Automatically detects English, Hindi, Telugu, Tamil, Kannada, Malayalam, and code-mixed inputs (Hinglish, Tenglish, Tanglish, Kanglish, Manglish) while enforcing non-lender financial guardrails.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {/* Optional Language Preference Override (never forced) */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-md px-2 py-1">
              <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <select
                aria-label="Response language preference"
                value={languagePreference}
                onChange={(e) => setLanguagePreference(e.target.value as LanguagePreference)}
                className="text-xs font-medium text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              >
                {(Object.keys(LANGUAGE_LABELS) as LanguagePreference[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-md">
              <button
                type="button"
                onClick={() => setDemoMode(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  !demoMode ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live Gemini
              </button>
              <button
                type="button"
                onClick={() => setDemoMode(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  demoMode ? 'bg-amber-700 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Deterministic Demo
              </button>
            </div>
          </div>
        }
      />

      {!demoMode && health && !health.geminiConfigured && (
        <Banner
          tone="error"
          title="Gemini API Key Missing"
          message="Server GEMINI_API_KEY is not configured. Configure it in Settings > Secrets for live multilingual responses, or switch to the explicitly labeled Deterministic Demo mode above."
        />
      )}

      {errorMsg && (
        <Banner
          tone="error"
          title="Agent Request Error"
          message={errorMsg}
          action={
            <Button variant="ghost" size="sm" onClick={() => setErrorMsg(null)}>
              Dismiss
            </Button>
          }
        />
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Center: Active Conversation Workspace */}
        <Panel className="xl:col-span-8 flex flex-col">
          <SectionHeader
            title={agentConfig.name}
            description={`Preference: ${LANGUAGE_LABELS[languagePreference]} · Runtime: ${demoMode ? 'Deterministic Demo' : agentConfig.modelName}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleSummarize()}
                  disabled={!activeConversation || messages.length < 2}
                  loading={summarizing}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Summarize
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleManualHandoff()}
                  disabled={!activeConversation || isOptedOut || activeConversation.handoffRequested}
                >
                  <PhoneForwarded className="w-3.5 h-3.5" />
                  Handoff
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void startFreshSession(demoMode)}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Session
                </Button>
              </div>
            }
          />

          {/* Transcript Viewport */}
          <div className="p-5 space-y-4 min-h-[380px] max-h-[520px] overflow-y-auto bg-slate-50/40">
            {messages.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-900">
                  Start a multilingual sales qualification conversation
                </p>
                <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                  Type naturally in English, Hindi (हिन्दी), Telugu (తెలుగు), Tamil (தமிழ்), Kannada (ಕನ್ನಡ), Malayalam (മലയാളം), or mixed styles (Hinglish, Tenglish, Tanglish, Kanglish, Manglish). No pre-selection required.
                </p>
                <Button variant="primary" size="sm" onClick={() => void startFreshSession(demoMode)}>
                  Initialize Opening Greeting
                </Button>
              </div>
            ) : (
              messages.map((msg) => {
                const isProspect = msg.role === 'prospect';
                const isSystem = msg.role === 'system';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isProspect ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-lg px-4 py-3 text-sm leading-relaxed border ${
                        isProspect
                          ? 'bg-slate-900 text-white border-slate-900'
                          : isSystem
                            ? 'bg-amber-50/80 text-amber-950 border-amber-200'
                            : 'bg-white text-slate-900 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1 text-[11px] opacity-75">
                        <span className="font-medium">
                          {isProspect
                            ? leadName || 'Prospect'
                            : isSystem
                              ? 'System Workflow'
                              : agentConfig.name}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatShortDate(msg.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words leading-relaxed">
                        {msg.content}
                      </p>
                      {msg.guardrailTriggered && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-start gap-1.5 text-[11px] text-amber-800">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>Guardrail enforced: {msg.guardrailNote}</span>
                        </div>
                      )}
                    </div>
                    {!isProspect && (msg.detectedIntent || msg.detectedLanguage || msg.latencyMs > 0) && (
                      <div className="mt-1 px-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                        {msg.detectedLanguage && (
                          <span className="text-slate-700 font-medium">
                            {LANGUAGE_LABELS[msg.detectedLanguage]}
                            {msg.communicationStyle
                              ? ` · ${STYLE_LABELS[msg.communicationStyle]}`
                              : ''}
                          </span>
                        )}
                        {msg.detectedIntent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Intent: {msg.detectedIntent}</span>
                          </>
                        )}
                        {msg.detectedObjection && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700">
                              Objection: {msg.detectedObjection}
                            </span>
                          </>
                        )}
                        {msg.latencyMs > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {msg.modelUsed} ({msg.latencyMs}ms)
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Multilingual Quick Test Prompts */}
          <div className="px-5 py-3 border-t border-slate-200/80 bg-white">
            <p className="text-[11px] font-medium text-slate-500 mb-2">
              Multilingual & guardrail test prompts (try switching languages mid-conversation):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TEST_PROMPTS.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={sending || isOptedOut}
                  onClick={() => void handleSend(item.text)}
                  className="text-left text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer disabled:opacity-50 truncate max-w-full sm:max-w-[270px]"
                  title={item.text}
                >
                  <span className="font-medium text-slate-900 mr-1">{item.tag}:</span>
                  {item.text}
                </button>
              ))}
            </div>
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="p-4 border-t border-slate-200/80 bg-white flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={sending || isOptedOut}
              maxLength={4000}
              placeholder={
                isOptedOut
                  ? 'Prospect opted out — start a New Session to continue testing.'
                  : 'Write in English, हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ, മലയാളം, or code-mixed text...'
              }
              aria-label="Prospect message"
              className={INPUT_CLASS}
            />
            <Button
              type="submit"
              variant="primary"
              loading={sending}
              disabled={!draft.trim() || isOptedOut}
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </Button>
          </form>
        </Panel>

        {/* Right: MMI Telemetry, Qualification & Extracted Lead Context */}
        <div className="xl:col-span-4 space-y-5">
          {/* Language Intelligence Readout */}
          <Panel>
            <SectionHeader
              title="Multilingual Intelligence"
              description="Automatic detection with original message preservation."
            />
            <div className="p-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Detected Language</span>
                <span className="font-medium text-slate-900">
                  {lastLanguageMeta
                    ? LANGUAGE_LABELS[lastLanguageMeta.primaryLanguage]
                    : 'Awaiting input'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Style & Script</span>
                <span className="font-mono text-slate-800">
                  {lastLanguageMeta
                    ? `${STYLE_LABELS[lastLanguageMeta.communicationStyle]} · ${formatLabel(lastLanguageMeta.scriptType)}`
                    : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Response Language</span>
                <span className="font-medium text-blue-700">
                  {lastLanguageMeta
                    ? `${LANGUAGE_LABELS[lastLanguageMeta.preferredResponseLanguage]}${lastLanguageMeta.languageSwitched ? ' (Switched)' : ''}`
                    : LANGUAGE_LABELS[languagePreference]}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Confidence</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {lastLanguageMeta
                    ? `${Math.round(lastLanguageMeta.confidence * 100)}%${lastLanguageMeta.needsClarification ? ' · Clarifying' : ''}`
                    : '—'}
                </span>
              </div>
              {lastLanguageMeta?.normalizedInterpretation && (
                <div className="pt-2 border-t border-slate-100 text-slate-600 leading-relaxed">
                  <span className="font-medium text-slate-700 block mb-0.5">
                    Normalized Internal Interpretation
                  </span>
                  {lastLanguageMeta.normalizedInterpretation}
                </div>
              )}
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title="Qualification & Status"
              description="Language-independent sales intelligence updated every turn."
            />
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Qualification Status</span>
                <StatusText
                  tone={statusToneForQualification(
                    activeConversation?.qualificationStatus || 'new'
                  )}
                  label={formatLabel(activeConversation?.qualificationStatus || 'new')}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Disposition</span>
                <span className="font-medium text-slate-800">
                  {formatLabel(activeConversation?.disposition || 'open')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Detected Intent</span>
                <span className="font-medium text-slate-800 text-right">
                  {activeConversation?.intentDetected || 'Awaiting prospect input'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Human Handoff</span>
                <StatusText
                  tone={activeConversation?.handoffRequested ? 'warn' : 'neutral'}
                  label={activeConversation?.handoffRequested ? 'Escalated' : 'Not requested'}
                />
              </div>
              {activeConversation?.handoffReason && (
                <div className="pt-2 border-t border-slate-100 text-amber-800">
                  <span className="font-medium">Handoff reason:</span>{' '}
                  {activeConversation.handoffReason}
                </div>
              )}
              {activeConversation && activeConversation.objections.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-slate-500 block mb-1">Detected Objections</span>
                  <p className="text-slate-800 font-medium">
                    {activeConversation.objections.join(' · ')}
                  </p>
                </div>
              )}
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title="Captured Lead Context"
              description="Consistent structured extraction regardless of customer language."
            />
            <div className="p-5 space-y-3">
              <div>
                <InputLabel htmlFor="live-lead-name">Prospect Name</InputLabel>
                <input
                  id="live-lead-name"
                  type="text"
                  value={leadName}
                  maxLength={120}
                  onChange={(e) => setLeadName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <InputLabel htmlFor="live-lead-company">Organization</InputLabel>
                  <input
                    id="live-lead-company"
                    type="text"
                    value={leadCompany}
                    maxLength={120}
                    onChange={(e) => setLeadCompany(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <InputLabel htmlFor="live-lead-contact">Contact Details</InputLabel>
                  <input
                    id="live-lead-contact"
                    type="text"
                    value={leadContact}
                    maxLength={160}
                    onChange={(e) => setLeadContact(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200/80 space-y-2 text-xs">
                <p className="font-medium text-slate-700">Structured Extracted Fields</p>
                {[
                  ['Product Interest', activeConversation?.extractedFields.productInterest],
                  ['Requested Amount', activeConversation?.extractedFields.requestedAmount],
                  ['Purpose / Requirement', activeConversation?.extractedFields.purpose || activeConversation?.extractedFields.requirements],
                  ['Employment Type', activeConversation?.extractedFields.employmentType],
                  ['Income / Affordability', activeConversation?.extractedFields.monthlyIncomeBand],
                  ['Target Timeline', activeConversation?.extractedFields.timeline],
                  ['Preferred Contact', activeConversation?.extractedFields.preferredContact],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-mono text-slate-900 text-right">{val || '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title="Conversation Summary"
              description="CRM-ready English summary preserving original captured facts."
            />
            <div className="p-5 text-xs leading-relaxed text-slate-700 space-y-2">
              {activeConversation?.summary ? (
                <>
                  <p>{activeConversation.summary}</p>
                  {activeConversation.followUpNote && (
                    <div className="pt-2 border-t border-slate-100 flex items-start gap-2 text-slate-600">
                      <UserCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500" />
                      <span>Next step: {activeConversation.followUpNote}</span>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-slate-500">
                  Run at least one exchange and click <strong>Summarize</strong> to generate a structured summary.
                </p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
