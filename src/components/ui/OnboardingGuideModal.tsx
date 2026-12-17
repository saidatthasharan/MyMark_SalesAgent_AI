import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button, Modal } from './Primitives';

const STEPS = [
  {
    number: 1,
    title: 'What MyMark Conversation Intelligence does',
    summary:
      'Turns completed customer conversations into clear summaries, highlights urgent concerns, and recommends practical next steps for your team.',
    points: [
      'Works across calls, meetings, emails, and support chats without requiring you to read long transcripts.',
      'Highlights what the customer asked for, what commitments were made, and what needs your attention first.',
    ],
  },
  {
    number: 2,
    title: 'Where customer conversations come from',
    summary:
      'Conversations arrive automatically from connected calling tools, meeting recorders, email, or chat — or you can add a conversation manually in Customer Conversations.',
    points: [
      'Sensitive details such as phone numbers, IDs, and one-time passcodes are automatically masked for privacy.',
      'Duplicate uploads are automatically recognised so your team never reviews the same conversation twice.',
    ],
  },
  {
    number: 3,
    title: 'How conversations are analysed',
    summary:
      'Every conversation is reviewed for customer sentiment, priority, concerns, commitments, and alignment with your organisation’s business rules.',
    points: [
      'Supports English as well as regional Indian and mixed-language conversations.',
      'Every finding links back to the exact sentence from the conversation or verified business record.',
    ],
  },
  {
    number: 4,
    title: 'How findings are reviewed by your team',
    summary:
      'Open Conversation Insights to read a plain-language breakdown in seconds — and expand the original transcript or rule checks only when you want extra detail.',
    points: [
      'Customer-stated facts are clearly separated from AI interpretations so nothing is taken on faith.',
      'If a customer record cannot be matched with certainty, the conversation is flagged for human review.',
    ],
  },
  {
    number: 5,
    title: 'How approved actions reach connected systems',
    summary:
      'Nothing is sent to external systems without review. Your team approves or declines each recommended action before it is shared.',
    points: [
      'Approved conversation summaries sync to MyMark CRM as customer activity notes.',
      'Approved customer issues are handed off to MyMark ResolveIQ with priority and supporting evidence.',
    ],
  },
];

export function OnboardingGuideModal({
  open,
  onClose,
  onFinish,
}: {
  open: boolean;
  onClose: () => void;
  onFinish: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const current = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  const handleClose = () => {
    setStepIndex(0);
    onClose();
  };

  const handleFinish = () => {
    setStepIndex(0);
    onFinish();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Getting started with MyMark Conversation Intelligence"
      description={`Step ${current.number} of ${STEPS.length} — You can reopen this guide anytime from the top bar.`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        {/* Progress bar */}
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {STEPS.map((s, idx) => (
            <div
              key={s.number}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx <= stepIndex ? 'bg-blue-700' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            {current.number}. {current.title}
          </h3>
          <p className="text-sm text-slate-700 leading-relaxed">{current.summary}</p>
          <ul className="space-y-2 pt-1 text-xs text-slate-600 leading-relaxed">
            {current.points.map((pt, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2
                  className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <Button variant="ghost" size="sm" onClick={handleFinish}>
            Skip guide
          </Button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </Button>
            )}
            {isLast ? (
              <Button variant="primary" size="sm" onClick={handleFinish}>
                Start using workspace
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
