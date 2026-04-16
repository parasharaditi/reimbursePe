const STATUS_CONFIG = {
  DRAFT: { label: 'Draft', className: 'bg-gray-100 text-gray-700' },
  SUBMITTED: { label: 'Submitted', className: 'bg-blue-100 text-blue-700' },
  MANAGER_APPROVED: { label: 'Manager Approved', className: 'bg-yellow-100 text-yellow-700' },
  MANAGER_REJECTED: { label: 'Manager Rejected', className: 'bg-red-100 text-red-700' },
  FINANCE_APPROVED: { label: 'Settled', className: 'bg-green-100 text-green-700' },
  FINANCE_REJECTED: { label: 'Finance Rejected', className: 'bg-red-100 text-red-700' },
  WITHDRAWN: { label: 'Withdrawn', className: 'bg-gray-100 text-gray-500' },
};

const StatusBadge = ({ status }) => {
  const config = STATUS_CONFIG[status] || { label: status, className: 'bg-gray-100 text-gray-600' };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}
    >
      {config.label}
    </span>
  );
};

export default StatusBadge;
