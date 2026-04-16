import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../hooks/useNotifications';

const NAV_LINKS = {
  employee: [
    { to: '/employee/dashboard', label: 'Dashboard' },
    { to: '/employee/claims/new', label: 'New Claim' },
    { to: '/employee/claims', label: 'My Claims' },
  ],
  manager: [
    { to: '/manager/dashboard', label: 'Dashboard' },
    { to: '/manager/pending', label: 'Pending Approvals' },
    { to: '/manager/history', label: 'History' },
  ],
  finance: [
    { to: '/finance/dashboard', label: 'Dashboard' },
    { to: '/finance/queue', label: 'Approval Queue' },
    { to: '/finance/reports', label: 'Reports' },
  ],
};

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { notifications, unreadCount, markAllRead, markRead } = useNotifications();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const links = NAV_LINKS[user?.role] || [];

  return (
    <div className="min-h-screen flex bg-gray-50">
      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-30 w-60 bg-brand-900 text-white flex flex-col
          transform transition-transform duration-200 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:relative lg:translate-x-0
        `}
      >
        <div className="flex items-center justify-between h-16 px-6 border-b border-brand-700">
          <span className="text-lg font-bold tracking-tight">ReimbursePe</span>
          <button
            className="lg:hidden text-white"
            onClick={() => setSidebarOpen(false)}
          >
            ✕
          </button>
        </div>
        <nav className="flex-1 px-4 py-4 space-y-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to.endsWith('dashboard')}
              className={({ isActive }) =>
                `block px-4 py-2 rounded text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-700 text-white'
                    : 'text-blue-100 hover:bg-brand-700'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-brand-700 text-xs text-blue-200">
          {user?.name}
          <br />
          <span className="capitalize">{user?.role}</span>
          {user?.department && <> · {user.department}</>}
        </div>
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-10">
          <button
            className="lg:hidden text-gray-500 hover:text-gray-700"
            onClick={() => setSidebarOpen(true)}
          >
            ☰
          </button>
          <div className="flex-1" />

          {/* Notification bell */}
          <div className="relative mr-4">
            <button
              className="relative p-2 text-gray-500 hover:text-blue-600"
              onClick={() => setDrawerOpen((o) => !o)}
            >
              🔔
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {drawerOpen && (
              <div className="absolute right-0 top-10 w-80 bg-white shadow-lg rounded-lg border border-gray-200 z-50">
                <div className="flex items-center justify-between px-4 py-3 border-b">
                  <span className="text-sm font-semibold">Notifications</span>
                  <button
                    className="text-xs text-blue-600"
                    onClick={markAllRead}
                  >
                    Mark all read
                  </button>
                </div>
                <ul className="max-h-72 overflow-y-auto divide-y divide-gray-100">
                  {notifications.length === 0 && (
                    <li className="px-4 py-6 text-center text-sm text-gray-400">
                      No notifications
                    </li>
                  )}
                  {notifications.map((n) => (
                    <li
                      key={n.id}
                      className={`px-4 py-3 cursor-pointer hover:bg-gray-50 ${
                        n.read ? 'opacity-60' : ''
                      }`}
                      onClick={() => {
                        markRead(n.id);
                        navigate(`/employee/claims/${n.claimId}`);
                        setDrawerOpen(false);
                      }}
                    >
                      <p className="text-sm text-gray-800">{n.message}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <button
            onClick={() => logout()}
            className="text-sm text-gray-600 hover:text-red-600 font-medium"
          >
            Sign out
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-auto">{children}</main>
      </div>
    </div>
  );
};

export default Layout;
