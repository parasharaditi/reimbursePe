import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import {
  useDashboard,
  useManagerClaims,
  useManagerApprove,
  useManagerReject,
} from '../../hooks/useClaims';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate, timeAgo } from '../../utils/formatDate';

// ── Dashboard ─────────────────────────────────────────────────────────────────

const ManagerDashboard = () => {
  const { data, isLoading } = useDashboard();

  if (isLoading)
    return <div className="text-center py-20 text-gray-400">Loading…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Manager Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
            Pending Approvals
          </p>
          <p className="text-4xl font-bold text-gray-900 mt-1">
            {data?.pendingCount ?? '—'}
          </p>
        </div>
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Financial Year
          </p>
          <p className="text-2xl font-bold text-gray-700 mt-1">
            {data?.financialYear}
          </p>
        </div>
      </div>

      {data?.recentActivity?.length > 0 && (
        <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b">
            <h2 className="font-semibold text-gray-800 text-sm">Recent Activity</h2>
          </div>
          <ul className="divide-y divide-gray-100">
            {data.recentActivity.map((c) => (
              <li key={c._id} className="px-5 py-3 flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium">{c.employeeId?.name}</span>
                  <span className="text-gray-500 ml-2">{c.type}</span>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={c.status} />
                  <span className="text-xs text-gray-400">{timeAgo(c.updatedAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

// ── Reject modal ──────────────────────────────────────────────────────────────

const RejectModal = ({ onConfirm, onCancel, isPending }) => {
  const [reason, setReason] = useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md space-y-4">
        <h2 className="font-bold text-gray-900">Rejection Reason</h2>
        <textarea
          className="input w-full h-28 resize-none"
          placeholder="Provide a reason (min 20 characters)…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <p className="text-xs text-gray-400">{reason.length}/20 min characters</p>
        <div className="flex gap-3 justify-end">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button
            className="btn-danger"
            disabled={reason.length < 20 || isPending}
            onClick={() => onConfirm(reason)}
          >
            {isPending ? 'Rejecting…' : 'Reject Claim'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Pending approvals ─────────────────────────────────────────────────────────

const PendingApprovals = () => {
  const { data, isLoading } = useManagerClaims({ pending: 'true' });
  const approve = useManagerApprove();
  const reject = useManagerReject();
  const [rejectTarget, setRejectTarget] = useState(null);

  const claims = data?.data || [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Pending Approvals</h1>

      {isLoading && <div className="text-center py-20 text-gray-400">Loading…</div>}

      {!isLoading && claims.length === 0 && (
        <div className="text-center py-16 text-gray-400">No pending claims</div>
      )}

      <div className="grid gap-4">
        {claims.map((c) => (
          <div key={c._id} className="bg-white border rounded-xl shadow-sm p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-gray-900">
                  {c.employeeId?.name}{' '}
                  <span className="text-xs font-normal text-gray-400">
                    ({c.employeeId?.designation})
                  </span>
                </p>
                <p className="text-sm text-gray-500 mt-0.5">
                  {c.type} · {formatCurrency(c.amountClaimed)}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Submitted {formatDate(c.submittedAt)}
                </p>
              </div>
              <StatusBadge status={c.status} />
            </div>
            <div className="mt-4 flex gap-3">
              <button
                className="btn-primary flex-1"
                disabled={approve.isPending}
                onClick={() => approve.mutate(c._id)}
              >
                Approve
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

      {rejectTarget && (
        <RejectModal
          isPending={reject.isPending}
          onCancel={() => setRejectTarget(null)}
          onConfirm={(reason) =>
            reject.mutate(
              { id: rejectTarget, reason },
              { onSuccess: () => setRejectTarget(null) },
            )
          }
        />
      )}
    </div>
  );
};

// ── History ───────────────────────────────────────────────────────────────────

const History = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useManagerClaims({ page });
  const claims = data?.data || [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Claims History</h1>

      {isLoading ? (
        <div className="text-center py-20 text-gray-400">Loading…</div>
      ) : (
        <div className="bg-white border rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
              <tr>
                <th className="th">Employee</th>
                <th className="th">Type</th>
                <th className="th">Amount</th>
                <th className="th">Status</th>
                <th className="th">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {claims.map((c) => (
                <tr key={c._id}>
                  <td className="td">{c.employeeId?.name}</td>
                  <td className="td">{c.type}</td>
                  <td className="td">{formatCurrency(c.amountClaimed)}</td>
                  <td className="td"><StatusBadge status={c.status} /></td>
                  <td className="td text-gray-400">{formatDate(c.submittedAt || c.createdAt)}</td>
                </tr>
              ))}
              {!claims.length && (
                <tr>
                  <td colSpan={5} className="td text-center text-gray-400 py-8">No claims</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {data && data.pages > 1 && (
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
          <span className="py-2 text-sm text-gray-600">{page} / {data.pages}</span>
          <button className="btn-secondary" disabled={page >= data.pages} onClick={() => setPage(p => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
};

// ── Router ────────────────────────────────────────────────────────────────────

const ManagerPages = () => (
  <Layout>
    <Routes>
      <Route path="dashboard" element={<ManagerDashboard />} />
      <Route path="pending" element={<PendingApprovals />} />
      <Route path="history" element={<History />} />
    </Routes>
  </Layout>
);

export default ManagerPages;
