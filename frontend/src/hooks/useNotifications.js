import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listClaims } from '../api/claims.api';

export const useNotifications = () => {
  const [read, setRead] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('readNotifs') || '[]'));
    } catch {
      return new Set();
    }
  });

  // Poll for status-changed claims every 60 seconds
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      listClaims({ limit: 20 }).then((r) => r.data.data?.data || []),
    refetchInterval: 60000,
  });

  const notifications = (data || [])
    .filter((c) =>
      ['MANAGER_APPROVED', 'MANAGER_REJECTED', 'FINANCE_APPROVED', 'FINANCE_REJECTED'].includes(
        c.status,
      ),
    )
    .map((c) => ({
      id: c._id,
      message: `Your ${c.type} claim is ${c.status.replace(/_/g, ' ').toLowerCase()}`,
      claimId: c._id,
      status: c.status,
      read: read.has(c._id),
    }));

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markRead = useCallback(
    (id) => {
      const next = new Set(read);
      next.add(id);
      setRead(next);
      localStorage.setItem('readNotifs', JSON.stringify([...next]));
    },
    [read],
  );

  const markAllRead = useCallback(() => {
    const next = new Set(notifications.map((n) => n.id));
    setRead(next);
    localStorage.setItem('readNotifs', JSON.stringify([...next]));
  }, [notifications]);

  return { notifications, unreadCount, markRead, markAllRead };
};
