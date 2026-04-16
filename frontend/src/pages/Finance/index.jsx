import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { ClaimsByTypeChart, SettledOverTimeChart } from '../../components/Charts';
import {
  useDashboard,
  useFinanceClaims,
  useReports,
  useFinanceApprove,
  useFinanceReject,
} from '../../hooks/useClaims';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { exportCSV } from '../../api/finance.api';
import toast from 'react-hot-toast';

// ── Dashboard ─────────────────────────────────────────────────────────────────

const FinanceDashboard = () => {
  const { data, isLoading } = useDashboard();
  if (isLoading)
    return <div className="text-center py-20 text-gray-400">Loading…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Finance Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
            Pending Queue
          </p>
          <p className="text-4xl font-bold text-gray-900 mt-1">{data?.pendingCount ?? '—'}</p>
        </div>
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-green-600">
            Total Settled (FY)
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {formatCurrency(data?.totalSettled)}
          </p>
        </div>
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Claims Settled
          </p>
          <p className="text-2xl font-bold text-gray-700 mt-1">{data?.settledCount ?? '—'}</p>
        </div>
      </div>
    </div>
  );
};

// ── Modals ────────────────────────────────────────────────────────────────────

const ApproveModal = ({ claim, onConfirm, onCancel, isPending }) => {
  const [amount, setAmount] = useState(claim.amountClaimed);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md space-y-4">
        <h2 className="font-bold text-gray-900">Approve Claim</h2>
        <p className="text-sm text-gray-600">
          Claimed amount: <strong>{formatCurrency(claim.amountClaimed)}</strong>
        </p>
        <div>
          <label className="label">Approved Amount (₹)</label>
          <input
            type="number"
            className="input"
            value={amount}
            min={0}
            max={claim.amountClaimed}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </div>
        <div className="flex gap-3 justify-end">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button
            className="btn-primary"
            disabled={isPending || amount < 0}
            onClick={() => onConfirm(amount)}
          >
            {isPending ? 'Settling…' : 'Settle Claim'}
          </button>
        </div>
      </div>
    </div>
  );
};

const RejectModal = ({ onConfirm, onCancel, isPending }) => {
  const [reason, setReason] = useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md space-y-4">
        <h2 className="font-bold text-gray-900">Reject Claim</h2>
        <textarea
          className="input w-full h-28 resize-none"
          placeholder="Reason (min 20 characters)…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <p className="text-xs text-gray-400">{reason.length}/20 min</p>
        <div className="flex gap-3 justify-end">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button
            className="btn-danger"
            disabled={reason.length < 20 || isPending}
            onClick={() => onConfirm(reason)}
          >
            {isPending ? 'Rejecting…' : 'Reject'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Approval Queue ────────────────────────────────────────────────────────────

const ApprovalQueue = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useFinanceClaims({ page });
  const approveM = useFinanceApprove();
  const rejectM = useFinanceReject();
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const claims = data?.data || [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Approval Queue</h1>

      {isLoading && <div className="text-center py-20 text-gray-400">Loading…</div>}

      {!isLoading && !claims.length && (
        <div className="text-center py-16 text-gray-400">Queue is empty</div>
      )}

      <div className="grid gap-4">
        {claims.map((c) => (
          <div key={c._id} className="bg-white border rounded-xl shadow-sm p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-gray-900">
                  {c.employeeId?.name}{' '}
                  <span className="text-xs font-normal text-gray-400">
                    · {c.employeeId?.department}
                  </span>
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  {c.type} · Claimed: <strong>{formatCurrency(c.amountClaimed)}</strong>
                </p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Manager approved {formatDate(c.managerAction?.decidedAt)}
                </p>
              </div>
              <StatusBadge status={c.status} />
            </div>
            <div className="mt-4 flex gap-3">
              <button
                className="btn-primary flex-1"
                onClick={() => setApproveTarget(c)}
              >
                Approve & Settle
              </button>
              <button
                className="btn-danger flex-1"
                onClick={() => setRejectTarget(c._id)}
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>

      {data && data.pages > 1 && (
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
          <span className="py-2 text-sm text-gray-600">{page} / {data.pages}</span>
          <button className="btn-secondary" disabled={page >= data.pages} onClick={() => setPage(p => p + 1)}>Next</button>
        </div>
      )}

      {approveTarget && (
        <ApproveModal
          claim={approveTarget}
          isPending={approveM.isPending}
          onCancel={() => setApproveTarget(null)}
          onConfirm={(amount) =>
            approveM.mutate(
              { id: approveTarget._id, amountApproved: amount },
              { onSuccess: () => setApproveTarget(null) },
            )
          }
        />
      )}

      {rejectTarget && (
        <RejectModal
          isPending={rejectM.isPending}
          onCancel={() => setRejectTarget(null)}
          onConfirm={(reason) =>
            rejectM.mutate(
              { id: rejectTarget, reason },
              { onSuccess: () => setRejectTarget(null) },
            )
          }
        />
      )}
    </div>
  );
};

// ── Reports ───────────────────────────────────────────────────────────────────

const Reports = () => {
  const [fy, setFy] = useState('');
  const { data, isLoading } = useReports(fy ? { financialYear: fy } : {});

  const handleExport = async () => {
    try {
      const res = await exportCSV(fy ? { financialYear: fy } : {});
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reimbursements_${fy || 'current'}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Reports</h1>
        <button className="btn-secondary" onClick={handleExport}>
          Export CSV
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-gray-400">Loading…</div>
      ) : (
        <>
          <div className="bg-white border rounded-xl shadow-sm p-6">
            <h2 className="font-semibold text-gray-800 mb-4">Claims by Type</h2>
            <ClaimsByTypeChart data={data?.byType || []} />
          </div>
          <div className="bg-white border rounded-xl shadow-sm p-6">
            <h2 className="font-semibold text-gray-800 mb-4">Settled Over Time</h2>
            <SettledOverTimeChart data={data?.settledOverTime || []} />
          </div>

          {/* Status breakdown */}
          <div className="bg-white border rounded-xl shadow-sm p-6">
            <h2 className="font-semibold text-gray-800 mb-3">Status Breakdown</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(data?.byStatus || []).map((s) => (
                <div key={s._id} className="text-center p-3 bg-gray-50 rounded-lg">
                  <p className="text-2xl font-bold text-gray-900">{s.count}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {s._id.replace(/_/g, ' ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ── Router ────────────────────────────────────────────────────────────────────

const FinancePages = () => (
  <Layout>
    <Routes>
      <Route path="dashboard" element={<FinanceDashboard />} />
      <Route path="queue" element={<ApprovalQueue />} />
      <Route path="reports" element={<Reports />} />
    </Routes>
  </Layout>
);

export default FinancePages;
