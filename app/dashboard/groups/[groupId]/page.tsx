'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import HierarchyView from '../../HierarchyView';

interface GroupDetails {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: string;
}

export default function GroupHierarchyPage() {
  const router = useRouter();
  const params = useParams();
  const groupId = params.groupId as string;
  
  const [groupDetails, setGroupDetails] = useState<GroupDetails | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadGroupDetails();
  }, [groupId]);

  const loadGroupDetails = async () => {
    try {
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
      console.error('Failed to load group:', err);
      setError(err.message || 'Failed to load group');
    } finally {
      setLoading(false);
    }
  };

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

  const userRole = groupDetails.ownerId === currentUserId ? 'OWNER' : 'STAFF';

  // Mock data mô phỏng chính xác giao diện Hình 2 của user
  const mockGroupTasks = [
    {
      id: 'p1',
      title: 'Dự án 1: Web Bán Hàng',
      subtasks: [
        {
          id: 's1',
          title: 'Frontend',
          staffCount: 3,
          staff: [
            { userId: 'bob1', name: 'Bob Tran', taskCount: 3 },
            { userId: currentUserId, name: 'Vinh', taskCount: 1, isOwner: true },
            { userId: 'alice1', name: 'Alice N.', taskCount: 0 }
          ],
          individualTasks: [
            {
              id: 't1',
              title: 'Thiết kế Responsive Mobile',
              description: 'Làm giao diện mobile cho trang checkout.',
              status: 'TODO' as const,
              requiresEvidence: true,
              assignedTo: 'bob1'
            },
            {
              id: 't2',
              title: 'Code logic giỏ hàng',
              status: 'IN_PROGRESS' as const,
              requiresEvidence: false,
              assignedTo: currentUserId
            },
            {
              id: 't3',
              title: 'UI/UX Figma Trang Chủ',
              description: '',
              status: 'PENDING_APPROVAL' as const,
              requiresEvidence: true,
              evidenceUrl: 'https://figma.com/file/...',
              assignedTo: 'bob1'
            }
          ]
        },
        {
          id: 's2',
          title: 'Backend',
          staffCount: 0,
          staff: [],
          individualTasks: []
        },
        {
          id: 's3',
          title: 'Database',
          staffCount: 1,
          staff: [{ userId: 'dave1', name: 'Dave', taskCount: 0 }],
          individualTasks: []
        }
      ]
    },
    {
      id: 'p2',
      title: 'Dự án 2: Mobile App',
      subtasks: []
    }
  ];

  return (
    <HierarchyView
      groupId={groupId}
      groupName={groupDetails.name}
      userRole={userRole}
      userId={currentUserId}
      groupTasks={mockGroupTasks}
      onClose={() => router.push('/dashboard')}
    />
  );
}
