import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { PolicyApprovalStatus } from '../../types/ci';
import {
  Button,
  formatLabel,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiPoliciesPage() {
  const { workspace, busyAction, addPolicy, updatePolicyStatus } = useCi();
  const policies = workspace?.policies || [];

  const [showAdd, setShowAdd] = useState(false);
  const [docId, setDocId] = useState('POL-CUSTOM-01');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('application_support');
  const [department, setDepartment] = useState('Application Support');
  const [version, setVersion] = useState('1.0');
  const [precedenceLevel, setPrecedenceLevel] = useState('department_sop');
  const [slaHours, setSlaHours] = useState('24');
  const [clauseHeading, setClauseHeading] = useState('Escalation Rule');
  const [clauseBody, setClauseBody] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await addPolicy({
      docId,
      title,
      category,
      department,
      version,
      precedenceLevel,
      approvalStatus: 'draft',
      clauseHeading,
      clauseBody,
      slaHours: slaHours ? Number(slaHours) : undefined,
    });
    setShowAdd(false);
    setTitle('');
    setClauseBody('');
  };

  const statusTone = (status: PolicyApprovalStatus) =>
    status === 'approved' ? 'ok' : status === 'draft' ? 'warn' : 'error';

  return (
    <div className="space-y-5">
      <Panel>
        <SectionHeader
          title="Company Policy & Knowledge Library"
          description="Only policies with status Approved and valid effective dates are retrieved during post-interaction evaluation. Draft, Expired, and Superseded policies are explicitly skipped."
          action={
            <Button variant="primary" size="sm" onClick={() => setShowAdd((v) => !v)}>
              <Plus className="w-3.5 h-3.5" />
              {showAdd ? 'Close Policy Form' : 'Add Policy Document'}
            </Button>
          }
        />

        {showAdd && (
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="p-5 border-b border-slate-200/80 bg-slate-50/70 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="pol-id">Policy ID</InputLabel>
                <input
                  id="pol-id"
                  required
                  value={docId}
                  onChange={(e) => setDocId(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-2">
                <InputLabel htmlFor="pol-title">Policy Title</InputLabel>
                <input
                  id="pol-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Regional Document Verification Express Policy"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <InputLabel htmlFor="pol-cat">Category</InputLabel>
                <select
                  id="pol-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="application_support">Application Support</option>
                  <option value="billing_dispute">Billing Dispute</option>
                  <option value="new_sales_inquiry">New Sales Inquiry</option>
                  <option value="privacy_compliance">Privacy &amp; Compliance</option>
                </select>
              </div>
              <div>
                <InputLabel htmlFor="pol-dept">Owning Department</InputLabel>
                <input
                  id="pol-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="pol-ver">Version</InputLabel>
                <input
                  id="pol-ver"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="pol-sla">SLA Target (Hours)</InputLabel>
                <input
                  id="pol-sla"
                  type="number"
                  min={1}
                  max={720}
                  value={slaHours}
                  onChange={(e) => setSlaHours(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="pol-prec">Precedence Level</InputLabel>
                <select
                  id="pol-prec"
                  value={precedenceLevel}
                  onChange={(e) => setPrecedenceLevel(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="regulatory">Regulatory</option>
                  <option value="corporate_policy">Corporate Policy</option>
                  <option value="business_unit">Business Unit</option>
                  <option value="product_rule">Product Rule</option>
                  <option value="department_sop">Department SOP</option>
                  <option value="local_workflow">Local Workflow</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <InputLabel htmlFor="pol-heading">Clause Heading</InputLabel>
                <input
                  id="pol-heading"
                  required
                  value={clauseHeading}
                  onChange={(e) => setClauseHeading(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <InputLabel htmlFor="pol-body">Policy Clause Body</InputLabel>
              <textarea
                id="pol-body"
                required
                rows={3}
                value={clauseBody}
                onChange={(e) => setClauseBody(e.target.value)}
                placeholder="Describe routing obligations, SLA target, or prohibited actions..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowAdd(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={busyAction === 'add_policy'}>
                Save as Draft Policy
              </Button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100">
          {policies.map((doc) => (
            <div key={`${doc.docId}-${doc.version}`} className="p-5 space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">
                      {doc.docId} v{doc.version}
                    </span>
                    <StatusText tone={statusTone(doc.approvalStatus)} label={formatLabel(doc.approvalStatus)} />
                    <span className="text-[11px] text-slate-500 font-mono">
                      Precedence: {formatLabel(doc.precedenceLevel)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{doc.title}</p>
                  <p className="text-[11px] text-slate-500">
                    Owner: {doc.owner} · Dept: {doc.department} · Category:{' '}
                    {formatLabel(doc.category)} · Effective:{' '}
                    {doc.effectiveDate.slice(0, 10)} to {doc.expiryDate.slice(0, 10)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {doc.approvalStatus !== 'approved' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={busyAction === `pol_${doc.docId}`}
                      onClick={() => void updatePolicyStatus(doc.docId, 'approved')}
                    >
                      Approve Policy
                    </Button>
                  )}
                  {doc.approvalStatus === 'approved' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={busyAction === `pol_${doc.docId}`}
                      onClick={() => void updatePolicyStatus(doc.docId, 'superseded')}
                    >
                      Mark Superseded
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {doc.sections.map((sec) => (
                  <div
                    key={sec.clauseId}
                    className="rounded-md border border-slate-200/80 bg-slate-50/70 p-3 space-y-1"
                  >
                    <p className="font-semibold text-slate-800">
                      §{sec.clauseId} {sec.heading}
                      {sec.slaHours ? ` (${sec.slaHours}h SLA)` : ''}
                    </p>
                    <p className="text-slate-600 leading-relaxed">{sec.body}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
