import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { createDefaultAgentConfig, generateSafeId } from '../lib/defaults';
import { AgentConfig, AgentTone, KnowledgeSource, SupportedModel } from '../types/domain';
import {
  Banner,
  Button,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
} from '../components/ui/Primitives';

export function AgentConfigPage() {
  const { user, agentConfig, persistAgentConfig } = useWorkspace();
  const [form, setForm] = useState<AgentConfig>(agentConfig);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const [newQuestion, setNewQuestion] = useState('');
  const [newGuardrail, setNewGuardrail] = useState('');
  const [newEscalation, setNewEscalation] = useState('');
  const [newLanguage, setNewLanguage] = useState('');

  const [ksTitle, setKsTitle] = useState('');
  const [ksCategory, setKsCategory] = useState('Product');
  const [ksContent, setKsContent] = useState('');

  useEffect(() => {
    setForm(agentConfig);
  }, [agentConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2 || form.openingMessage.trim().length < 10) {
      setFeedback({
        tone: 'error',
        msg: 'Agent name (min 2 chars) and opening message (min 10 chars) are required.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await persistAgentConfig(form);
      setFeedback({
        tone: 'success',
        msg: 'Agent configuration saved and applied to Live Agent and Evaluation Lab.',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Unable to save configuration.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultAgentConfig(user?.uid || agentConfig.ownerId);
    setForm({ ...defaults, id: form.id });
    setFeedback({
      tone: 'success',
      msg: 'Restored recommended personal-loan simulation defaults. Click Save Changes to persist.',
    });
  };

  const addListItem = (
    field: 'qualificationQuestions' | 'guardrails' | 'escalationRules' | 'supportedLanguages',
    value: string,
    max: number,
    clearFn: (v: string) => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    if (form[field].length >= max) {
      setFeedback({ tone: 'error', msg: `Maximum of ${max} items allowed for this section.` });
      return;
    }
    setForm((prev) => ({ ...prev, [field]: [...prev[field], clean] }));
    clearFn('');
  };

  const removeListItem = (
    field: 'qualificationQuestions' | 'guardrails' | 'escalationRules' | 'supportedLanguages',
    index: number
  ) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index),
    }));
  };

  const addKnowledgeSource = () => {
    if (!ksTitle.trim() || !ksContent.trim()) return;
    if (form.knowledgeSources.length >= 15) {
      setFeedback({ tone: 'error', msg: 'Maximum of 15 knowledge sources reached.' });
      return;
    }
    const next: KnowledgeSource = {
      id: generateSafeId('ks'),
      title: ksTitle.trim().slice(0, 120),
      category: ksCategory.trim().slice(0, 40) || 'General',
      content: ksContent.trim().slice(0, 600),
    };
    setForm((prev) => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, next] }));
    setKsTitle('');
    setKsContent('');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.msg}
          action={
            <Button variant="ghost" size="sm" onClick={() => setFeedback(null)}>
              Dismiss
            </Button>
          }
        />
      )}

      {/* Identity, Tone & Model */}
      <Panel>
        <SectionHeader
          title="Agent Identity & Runtime Profile"
          description="Controls how MyMark Sales Agent AI introduces itself and frames every Gemini conversation."
          action={
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleResetDefaults}>
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Defaults
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={saving}>
                <Save className="w-3.5 h-3.5" />
                Save Changes
              </Button>
            </div>
          }
        />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <InputLabel htmlFor="cfg-name" hint="Max 120 chars">
              Agent Display Name
            </InputLabel>
            <input
              id="cfg-name"
              type="text"
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <InputLabel htmlFor="cfg-role" hint="Max 120 chars">
              Role Title
            </InputLabel>
            <input
              id="cfg-role"
              type="text"
              required
              maxLength={120}
              value={form.roleTitle}
              onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <InputLabel htmlFor="cfg-tone">Personality & Tone</InputLabel>
            <select
              id="cfg-tone"
              value={form.tone}
              onChange={(e) => setForm({ ...form, tone: e.target.value as AgentTone })}
              className={INPUT_CLASS}
            >
              <option value="consultative">Consultative — Structured discovery & clarity</option>
              <option value="executive">Executive — Direct, concise enterprise cadence</option>
              <option value="concise">Concise — Minimal-turn qualification</option>
              <option value="empathetic">Empathetic — Reassuring & supportive</option>
            </select>
          </div>
          <div>
            <InputLabel htmlFor="cfg-model">Gemini Model</InputLabel>
            <select
              id="cfg-model"
              value={form.modelName}
              onChange={(e) => setForm({ ...form, modelName: e.target.value as SupportedModel })}
              className={INPUT_CLASS}
            >
              <option value="gemini-4-hydrogen">gemini-4-hydrogen (Recommended default)</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Low-latency)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <InputLabel htmlFor="cfg-opening" hint="Disclose AI identity & simulation scope">
              Conversation Opening Message
            </InputLabel>
            <textarea
              id="cfg-opening"
              rows={3}
              required
              maxLength={1000}
              value={form.openingMessage}
              onChange={(e) => setForm({ ...form, openingMessage: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div className="md:col-span-2">
            <InputLabel htmlFor="cfg-lang" hint={`${form.supportedLanguages.length}/10`}>
              Supported Languages
            </InputLabel>
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              {form.supportedLanguages.map((lang, idx) => (
                <span
                  key={`${lang}-${idx}`}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-800 bg-slate-100 px-2.5 py-1 rounded border border-slate-200"
                >
                  {lang}
                  <button
                    type="button"
                    onClick={() => removeListItem('supportedLanguages', idx)}
                    aria-label={`Remove ${lang}`}
                    className="text-slate-400 hover:text-red-700 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 max-w-md">
              <input
                id="cfg-lang"
                type="text"
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value)}
                placeholder="Add language (e.g., Spanish)"
                className={INPUT_CLASS}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  addListItem('supportedLanguages', newLanguage, 10, setNewLanguage)
                }
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      {/* Qualification Questions & Escalation Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel>
          <SectionHeader
            title="Qualification Questions"
            description={`Ordered discovery questions (${form.qualificationQuestions.length}/15).`}
          />
          <div className="p-5 space-y-3">
            <ul className="divide-y divide-slate-200/80">
              {form.qualificationQuestions.map((q, idx) => (
                <li key={idx} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <span className="text-slate-700 leading-relaxed">
                    <span className="font-mono text-slate-400 mr-2">{idx + 1}.</span>
                    {q}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeListItem('qualificationQuestions', idx)}
                    aria-label="Delete qualification question"
                    className="text-slate-400 hover:text-red-700 shrink-0 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Add a discovery question..."
                className={INPUT_CLASS}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  addListItem('qualificationQuestions', newQuestion, 15, setNewQuestion)
                }
              >
                Add
              </Button>
            </div>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title="Human Escalation Rules"
            description={`Triggers requiring immediate human handoff (${form.escalationRules.length}/15).`}
          />
          <div className="p-5 space-y-3">
            <ul className="divide-y divide-slate-200/80">
              {form.escalationRules.map((rule, idx) => (
                <li key={idx} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <span className="text-slate-700 leading-relaxed">{rule}</span>
                  <button
                    type="button"
                    onClick={() => removeListItem('escalationRules', idx)}
                    aria-label="Delete escalation rule"
                    className="text-slate-400 hover:text-red-700 shrink-0 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={newEscalation}
                onChange={(e) => setNewEscalation(e.target.value)}
                placeholder="Add an escalation trigger..."
                className={INPUT_CLASS}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  addListItem('escalationRules', newEscalation, 15, setNewEscalation)
                }
              >
                Add
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      {/* Mandatory & Custom Guardrails */}
      <Panel>
        <SectionHeader
          title="Financial & Customer Data Guardrails"
          description="Workspace guardrails injected into system instructions alongside hard server-side safety validators."
        />
        <div className="p-5 space-y-3">
          <ul className="divide-y divide-slate-200/80">
            {form.guardrails.map((g, idx) => (
              <li key={idx} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <span className="text-slate-800 leading-relaxed">{g}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('guardrails', idx)}
                  aria-label="Delete guardrail"
                  className="text-slate-400 hover:text-red-700 shrink-0 p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={newGuardrail}
              onChange={(e) => setNewGuardrail(e.target.value)}
              placeholder="Add compliance or behavioral guardrail..."
              className={INPUT_CLASS}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => addListItem('guardrails', newGuardrail, 20, setNewGuardrail)}
            >
              Add Guardrail
            </Button>
          </div>
        </div>
      </Panel>

      {/* Knowledge Sources */}
      <Panel>
        <SectionHeader
          title="Knowledge Sources"
          description={`Approved operational snippets grounded into agent responses (${form.knowledgeSources.length}/15).`}
        />
        <div className="p-5 space-y-5">
          <div className="divide-y divide-slate-200/80">
            {form.knowledgeSources.map((ks) => (
              <div key={ks.id} className="py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">
                    {ks.title}{' '}
                    <span className="font-normal text-slate-500">· {ks.category}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{ks.content}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      knowledgeSources: prev.knowledgeSources.filter((item) => item.id !== ks.id),
                    }))
                  }
                  aria-label={`Remove knowledge source ${ks.title}`}
                  className="text-slate-400 hover:text-red-700 p-1 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200/80 grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={ksTitle}
              onChange={(e) => setKsTitle(e.target.value)}
              placeholder="Knowledge source title"
              className={INPUT_CLASS}
            />
            <select
              value={ksCategory}
              onChange={(e) => setKsCategory(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="Compliance">Compliance</option>
              <option value="Operations">Operations</option>
              <option value="Product">Product</option>
              <option value="FAQ">FAQ</option>
            </select>
            <Button variant="secondary" onClick={addKnowledgeSource}>
              <Plus className="w-3.5 h-3.5" />
              Add Knowledge Source
            </Button>
            <div className="md:col-span-3">
              <textarea
                rows={2}
                value={ksContent}
                onChange={(e) => setKsContent(e.target.value)}
                placeholder="Approved policy or product context (never include unverified interest rates or approval promises)..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      </Panel>
    </form>
  );
}
