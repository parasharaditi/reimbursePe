import { useState } from 'react';
import { Routes, Route, useNavigate, useParams, Link } from 'react-router-dom';
import Layout from '../../components/Layout';
import ClaimForm from '../../components/ClaimForm';
import StatusBadge from '../../components/StatusBadge';
import AuditTimeline from '../../components/AuditTimeline';
import {
  useDashboard,
  useEmployeeClaims,
  useClaim,
  useCreateClaim,
  useSubmitClaim,
  useWithdrawClaim,
} from '../../hooks/useClaims';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate, timeAgo } from '../../utils/formatDate';

// ── Dashboard ────────────────────────────────────────────────────────────────

const StatCard = ({ label, count, amount, color }) => (
  <div className={`rounded-xl border p-5 bg-white shadow-sm`}>
    <p className={`text-xs font-semibold uppercase tracking-wide ${color}`}>{label}</p>
    <p className="text-2xl font-bold text-gray-900 mt-1">{count}</p>
    {amount != null && (
      <p className="text-sm text-gray-500 mt-0.5">{formatCurrency(amount)}</p>
    )}
  </div>
);

const EmployeeDashboard = () => {
  const { data, isLoading } = useDashboard();
  const navigate = useNavigate();

  if (isLoading)
    return <div className="text-center py-20 text-gray-400">Loading…</div>;

  const stats = data?.stats || {};
  const cards = [
    { key: 'DRAFT', label: 'Draft', color: 'text-gray-500' },
    { key: 'SUBMITTED', label: 'Submitted', color: 'text-blue-600' },
    { key: 'MANAGER_APPROVED', label: 'Manager Approved', color: 'text-yellow-600' },
    { key: 'FINANCE_APPROVED', label: 'Settled', color: 'text-green-600' },
    { key: 'MANAGER_REJECTED', label: 'Rejected', color: 'text-red-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">My Dashboard</h1>
        <button
          className="btn-primary"
          onClick={() => navigate('/employee/claims/new')}
        >
          + New Claim
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {cards.map((c) => (
          <StatCard
            key={c.key}
            label={c.label}
            color={c.color}
            count={stats[c.key]?.count || 0}
            amount={stats[c.key]?.total}
          />
        ))}
      </div>
      <p className="text-xs text-gray-400">Financial Year: {data?.financialYear}</p>
    </div>
  );
};

// ── New Claim ─────────────────────────────────────────────────────────────────

const NewClaim = () => {
  const navigate = useNavigate();
  const createClaim = useCreateClaim();
  const [createdId, setCreatedId] = useState(null);
  const submitClaim = useSubmitClaim();

  const handleSave = async (formData) => {
    const { data } = await createClaim.mutateAsync({
      type: formData.type,
      amountClaimed: formData.amountClaimed,
      typeSpecificData: formData.typeSpecificData,
    });
    setCreatedId(data.data._id);
  };

  const handleSubmit = async () => {
    if (!createdId) return;
    await submitClaim.mutateAsync(createdId);
    navigate('/employee/claims');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-bold text-gray-900">New Reimbursement Claim</h1>
      <div className="bg-white rounded-xl border shadow-sm p-6">
        <ClaimForm onSubmit={handleSave} claimId={createdId} />
        {createdId && (
          <button
            className="btn-primary w-full mt-4"
            onClick={handleSubmit}
            disabled={submitClaim.isPending}
          >
            {submitClaim.isPending ? 'Submitting…' : 'Submit for Approval'}
          </button>
        )}
      </div>
    </div>
  );
};

// ── My Claims list ────────────────────────────────────────────────────────────

const TYPES = ['', 'LTA', 'SDA', 'IA'];
const STATUSES = ['', 'DRAFT', 'SUBMITTED', 'MANAGER_APPROVED', 'MANAGER_REJECTED', 'FINANCE_APPROVED', 'FINANCE_REJECTED', 'WITHDRAWN'];

const MyClaims = () => {
  const [filters, setFilters] = useState({ type: '', status: '', page: 1 });
  const { data, isLoading } = useEmployeeClaims(filters);
  const navigate = useNavigate();

  const set = (k, v) => setFilters((p) => ({ ...p, [k]: v, page: 1 }));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">My Claims</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 bg-white border rounded-lg p-4 shadow-sm">
        <select className="input w-auto" value={filters.type} onChange={(e) => set('type', e.target.value)}>
          {TYPES.map((t) => <option key={t} value={t}>{t || 'All Types'}</option>)}
        </select>
        <select className="input w-auto" value={filters.status} onChange={(e) => set('status', e.target.value)}>
          {STATUSES.map((s) => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-gray-400">Loading…</div>
      ) : (
        <div className="bg-white border rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
              <tr>
                <th className="th">Type</th>
                <th className="th">Amount</th>
                <th className="th">Status</th>
                <th className="th">Submitted</th>
                <th className="th">FY</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data?.data?.map((c) => (
                <tr
                  key={c._id}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => navigate(`/employee/claims/${c._id}`)}
                >
                  <td className="td font-medium">{c.type}</td>
                  <td className="td">{formatCurrency(c.amountClaimed)}</td>
                  <td className="td"><StatusBadge status={c.status} /></td>
                  <td className="td text-gray-500">{c.submittedAt ? formatDate(c.submittedAt) : '—'}</td>
                  <td className="td text-gray-500">{c.financialYear}</td>
                </tr>
              ))}
              {!data?.data?.length && (
                <tr>
                  <td colSpan={5} className="td text-center text-gray-400 py-8">
                    No claims found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {data && data.pages > 1 && (
        <div className="flex justify-end gap-2">
          <button
            className="btn-secondary"
            disabled={filters.page <= 1}
            onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
          >
            Prev
          </button>
          <span className="text-sm text-gray-600 py-2">
            {filters.page} / {data.pages}
          </span>
          <button
            className="btn-secondary"
            disabled={filters.page >= data.pages}
            onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

// ── Claim Detail ──────────────────────────────────────────────────────────────

const ClaimDetail = () => {
  const { id } = useParams();
  const { data, isLoading } = useClaim(id);
  const withdraw = useWithdrawClaim();
  const navigate = useNavigate();

  if (isLoading) return <div className="text-center py-20 text-gray-400">Loading…</div>;
  if (!data) return <div className="text-center py-20 text-red-400">Claim not found</div>;

  const claim = data.data || data;
  const canWithdraw = ['DRAFT', 'SUBMITTED'].includes(claim.status);

  const dataRows = Object.entries(claim.typeSpecificData || {}).map(([k, v]) => ({
    key: k.replace(/([A-Z])/g, ' $1').trim(),
    value: v instanceof Object ? JSON.stringify(v) : String(v),
  }));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/employee/claims" className="text-sm text-blue-600 hover:underline">
          ← Back to claims
        </Link>
        {canWithdraw && (
          <button
            className="btn-danger"
            disabled={withdraw.isPending}
            onClick={async () => {
              if (window.confirm('Withdraw this claim?')) {
                await withdraw.mutateAsync(claim._id);
                navigate('/employee/claims');
              }
            }}
          >
            Withdraw Claim
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border shadow-sm p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {claim.type} Reimbursement
            </h2>
            <p className="text-sm text-gray-500">{claim.financialYear}</p>
          </div>
          <StatusBadge status={claim.status} />
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-gray-400 text-xs">Amount Claimed</p>
            <p className="font-semibold">{formatCurrency(claim.amountClaimed)}</p>
          </div>
          {claim.amountApproved != null && (
            <div>
              <p className="text-gray-400 text-xs">Amount Approved</p>
              <p className="font-semibold text-green-600">
                {formatCurrency(claim.amountApproved)}
              </p>
            </div>
          )}
        </div>

        {dataRows.length > 0 && (
          <table className="w-full text-sm border-t pt-4">
            <tbody>
              {dataRows.map((r) => (
                <tr key={r.key} className="border-b last:border-0">
                  <td className="py-2 text-gray-500 w-1/2 capitalize">{r.key}</td>
                  <td className="py-2 font-medium">{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Attachments */}
        {claim.attachments?.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Attachments</p>
            <ul className="space-y-1">
              {claim.attachments.map((a) => (
                <li key={a.fileId}>
                  <a
                    href={`/api/attachments/${a.fileId}`}
                    className="text-sm text-blue-600 hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {a.filename}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Audit Trail */}
      <div className="bg-white rounded-xl border shadow-sm p-6">
        <h3 className="font-semibold text-gray-800 mb-4">Audit Trail</h3>
        <AuditTimeline entries={claim.auditTrail || []} />
      </div>
    </div>
  );
};

// ── Router wrapper ────────────────────────────────────────────────────────────

const EmployeePages = () => (
  <Layout>
    <Routes>
      <Route path="dashboard" element={<EmployeeDashboard />} />
      <Route path="claims/new" element={<NewClaim />} />
      <Route path="claims/:id" element={<ClaimDetail />} />
      <Route path="claims" element={<MyClaims />} />
    </Routes>
  </Layout>
);

export default EmployeePages;
