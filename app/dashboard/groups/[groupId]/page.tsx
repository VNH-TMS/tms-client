'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ProjectBoardView from '../../ProjectBoardView';

interface GroupDetails {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: string;
}

export default function GroupHierarchyPage() {
  const params = useParams();
  const groupId = params.groupId as string;

  const [groupDetails, setGroupDetails] = useState<GroupDetails | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1. Get current user
        const authRes = await fetch('/api/auth/me');
        if (!authRes.ok) {
          throw new Error('Not authenticated');
        }
        const authData = await authRes.json();
        setCurrentUserId(authData.id);

        // 2. Fetch group details
        const groupResponse = await fetch(`/api/groups/${groupId}`);
        if (!groupResponse.ok) {
          throw new Error('Failed to load group');
        }
        const group = await groupResponse.json();
        setGroupDetails(group);
      } catch (err: any) {
        console.error('Failed to load group data:', err);
        setError(err.message || 'Failed to load group');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [groupId]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <i className="fas fa-spinner fa-spin text-4xl text-indigo-600 mb-4"></i>
          <p className="text-slate-600">Đang tải nhóm...</p>
        </div>
      </div>
    );
  }

  if (error || !groupDetails || !currentUserId) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <i className="fas fa-exclamation-triangle text-4xl text-red-500 mb-4"></i>
          <p className="text-slate-600 mb-4">{error || 'Không thể tải thông tin nhóm'}</p>
          <a
            href="/dashboard"
            className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 inline-block"
          >
            Quay lại Dashboard
          </a>
        </div>
      </div>
    );
  }

  const isOwner = groupDetails.ownerId === currentUserId;

  return (
    <Suspense fallback={null}>
      <ProjectBoardView
        groupId={groupId}
        groupName={groupDetails.name}
        isOwner={isOwner}
        currentUserId={currentUserId}
      />
    </Suspense>
  );
}