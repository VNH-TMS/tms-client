'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { GroupInvitation } from '@/lib/types/invitation';

export default function InvitationsPage() {
  const router = useRouter();
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending'>('pending');

  useEffect(() => {
    fetchInvitations();
  }, [filter]);

  const fetchInvitations = async () => {
    setLoading(true);
    try {
      const url =
        filter === 'all'
          ? '/api/invitations?includePast=true'
          : '/api/invitations';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setInvitations(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (id: string) => {
    try {
      const res = await fetch(`/api/invitations/${id}/accept`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchInvitations();
        alert('Invitation accepted! Redirecting to group...');
      } else {
        const error = await res.json();
        alert(`Failed: ${error.error}`);
      }
    } catch (error) {
      alert('Failed to accept invitation');
    }
  };

  const handleReject = async (id: string) => {
    try {
      const res = await fetch(`/api/invitations/${id}/reject`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchInvitations();
      } else {
        const error = await res.json();
        alert(`Failed: ${error.error}`);
      }
    } catch (error) {
      alert('Failed to reject invitation');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'accepted':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'rejected':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'expired':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Group Invitations
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage your group invitation requests
        </p>
      </div>

      {/* Filter tabs */}
      <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-8">
          <button
            onClick={() => setFilter('pending')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              filter === 'pending'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400'
            }`}
          >
            Pending
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              filter === 'all'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400'
            }`}
          >
            All
          </button>
        </nav>
      </div>

      {/* Invitations list */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      ) : invitations.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 dark:text-gray-400">
            No invitations found
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {invitations.map((invitation) => (
            <div
              key={invitation.id}
              className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6 shadow-sm"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                    {invitation.groupName}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Invited by{' '}
                    <span className="font-medium">{invitation.inviterName}</span>
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(invitation.status)}`}
                >
                  {invitation.status.toUpperCase()}
                </span>
              </div>

              {invitation.message && (
                <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-750 rounded">
                  <p className="text-sm text-gray-700 dark:text-gray-300">
                    &ldquo;{invitation.message}&rdquo;
                  </p>
                </div>
              )}

              <div className="flex justify-between items-center text-sm text-gray-500 dark:text-gray-400">
                <span>
                  Created: {new Date(invitation.createdAt).toLocaleString()}
                </span>
                {invitation.status === 'pending' && (
                  <span>
                    Expires: {new Date(invitation.expiresAt).toLocaleString()}
                  </span>
                )}
              </div>

              {invitation.status === 'pending' && (
                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => handleAccept(invitation.id)}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                  >
                    Accept Invitation
                  </button>
                  <button
                    onClick={() => handleReject(invitation.id)}
                    className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-medium dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}