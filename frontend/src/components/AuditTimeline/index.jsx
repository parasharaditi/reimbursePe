import { formatDateTime } from '../../utils/formatDate';

const STATUS_ICON = {
  DRAFT: '📝',
  SUBMITTED: '📤',
  MANAGER_APPROVED: '✅',
  MANAGER_REJECTED: '❌',
  FINANCE_APPROVED: '💰',
  FINANCE_REJECTED: '🚫',
  WITHDRAWN: '↩️',
};

const AuditTimeline = ({ entries = [] }) => {
  if (!entries.length)
    return <p className="text-sm text-gray-500">No audit history available.</p>;

  return (
    <ol className="relative border-l border-gray-200">
      {entries.map((entry, i) => (
        <li key={i} className="mb-6 ml-4">
          <div className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border border-white bg-blue-500" />
          <div className="flex items-start gap-2">
            <span className="text-lg">{STATUS_ICON[entry.toStatus] || '•'}</span>
            <div>
              <p className="text-sm font-semibold text-gray-800">
                {entry.fromStatus
                  ? `${entry.fromStatus.replace(/_/g, ' ')} → ${entry.toStatus.replace(/_/g, ' ')}`
                  : entry.toStatus.replace(/_/g, ' ')}
              </p>
              {entry.actorId && (
                <p className="text-xs text-gray-500">
                  by {entry.actorId.name || 'Unknown'} ({entry.actorRole})
                </p>
              )}
              {entry.reason && (
                <p className="mt-1 text-xs italic text-gray-600 bg-gray-50 p-2 rounded">
                  "{entry.reason}"
                </p>
              )}
              <time className="text-xs text-gray-400">
                {formatDateTime(entry.timestamp)}
              </time>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
};

export default AuditTimeline;
