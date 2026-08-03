'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { GroupInvitation } from '@/lib/types/invitation';

// Simple Bell SVG icon
const BellIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

export function NotificationBell() {
  const router = useRouter();
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Fetch invitations
  const fetchInvitations = async () => {
    try {
      const res = await fetch('/api/invitations');
      if (res.ok) {
        const data = await res.json();
        setInvitations(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
    }
  };

  // Poll every 30 seconds
  useEffect(() => {
    fetchInvitations();
    const interval = setInterval(fetchInvitations, 30000);
    return () => clearInterval(interval);
  }, []);

  const pendingCount = invitations.filter(
    (inv) => inv.status === 'pending',
  ).length;

  const handleAccept = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invitations/${id}/accept`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchInvitations();
        // Show success message or redirect
      } else {
        const error = await res.json();
        alert(`Failed to accept: ${error.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Accept failed:', error);
      alert('Failed to accept invitation');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invitations/${id}/reject`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchInvitations();
      } else {
        const error = await res.json();
        alert(`Failed to reject: ${error.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Reject failed:', error);
      alert('Failed to reject invitation');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="relative">
      {/* Bell Icon */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition-colors"
        aria-label="Notifications"
      >
        <BellIcon />
        {pendingCount > 0 && (
          <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-red-600 rounded-full">
            {pendingCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Group Invitations
            </h3>
            <button
              onClick={() => router.push('/dashboard/invitations')}
              className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              View All
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {invitations.length === 0 ? (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                No invitations
              </div>
            ) : (
              invitations.slice(0, 5).map((invitation) => (
                <div
                  key={invitation.id}
                  className="p-4 border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {invitation.groupName}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        from {invitation.inviterName}
                      </p>
                    </div>
                    <span className="text-xs text-gray-500">
                      {formatDate(invitation.createdAt)}
                    </span>
                  </div>

                  {invitation.message && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                      &ldquo;{invitation.message}&rdquo;
                    </p>
                  )}

                  {invitation.status === 'pending' ? (
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={() => handleAccept(invitation.id)}
                        disabled={loading}
                        className="flex-1 px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Accept
                      </button>
                      <button
                        onClick={() => handleReject(invitation.id)}
                        disabled={loading}
                        className="flex-1 px-3 py-1.5 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`text-xs font-medium ${
                        invitation.status === 'accepted'
                          ? 'text-green-600 dark:text-green-400'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {invitation.status.toUpperCase()}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Click outside to close */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}