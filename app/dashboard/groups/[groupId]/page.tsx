'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import HierarchyView from '../../HierarchyView';

interface GroupDetails {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: string;
}

interface GroupMember {
  userId: string;
  role: string;
  joinedAt: string;
}

// Types matching API response
interface ApiTask {
  id: string;
  title: string;
  description?: string | null;
  status?: string;
  executionStatus?: string;
  approvalStatus?: string | null;
  taskType?: string;
  assignedTo?: string | null;
  ownerId?: string;
  groupId?: string;
  parentTaskId?: string | null;
  requiresEvidence?: boolean;
  evidenceUrl?: string | null;
  createdAt?: string;
  orderIndex?: number;
  deletedAt?: string | null;
}

interface ApiTreeResponse extends ApiTask {
  subtasks: (ApiTask & {
    individualTasks: ApiTask[];
  })[];
}

// Types expected by HierarchyView
interface StaffInfo {
  userId: string;
  name: string;
  taskCount: number;
  isOwner?: boolean;
}

interface IndividualTask {
  id: string;
  title: string;
  description?: string;
  status: 'TODO' | 'IN_PROGRESS' | 'PENDING_APPROVAL' | 'COMPLETED';
  requiresEvidence: boolean;
  evidenceUrl?: string;
  assignedTo?: string;
}

interface SubtaskView {
  id: string;
  title: string;
  staffCount: number;
  staff: StaffInfo[];
  individualTasks: IndividualTask[];
}

interface GroupTaskView {
  id: string;
  title: string;
  subtasks: SubtaskView[];
}

// Map API status to UI status
function mapStatus(task: ApiTask): IndividualTask['status'] {
  const exec = task.executionStatus?.toLowerCase();
  const approval = task.approvalStatus?.toLowerCase();

  if (exec === 'done' && approval === 'approved') return 'COMPLETED';
  if (exec === 'done' || approval === 'pending') return 'PENDING_APPROVAL';
  if (exec === 'processing') return 'IN_PROGRESS';
  return 'TODO';
}

export default function GroupHierarchyPage() {
  const router = useRouter();
  const params = useParams();
  const groupId = params.groupId as string;

  const [groupDetails, setGroupDetails] = useState<GroupDetails | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [groupTasks, setGroupTasks] = useState<GroupTaskView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userNameCache, setUserNameCache] = useState<Record<string, string>>({});

  // Resolve user IDs to names
  const resolveUserNames = useCallback(async (userIds: string[]): Promise<Record<string, string>> => {
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    if (uniqueIds.length === 0) return {};

    // Filter out already cached
    const uncachedIds = uniqueIds.filter(id => !userNameCache[id]);
    if (uncachedIds.length === 0) {
      const result: Record<string, string> = {};
      uniqueIds.forEach(id => { result[id] = userNameCache[id] || id.slice(0, 8); });
      return result;
    }

    try {
      const res = await fetch('/api/users/by-ids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: uncachedIds }),
      });
      if (res.ok) {
        const users = await res.json();
        const newCache: Record<string, string> = {};
        if (Array.isArray(users)) {
          users.forEach((u: any) => {
            const name = u.fullName || u.displayName || u.email || u.id?.slice(0, 8);
            newCache[u.id] = name;
          });
        }
        const merged = { ...userNameCache, ...newCache };
        setUserNameCache(merged);
        const result: Record<string, string> = {};
        uniqueIds.forEach(id => { result[id] = merged[id] || id.slice(0, 8); });
        return result;
      }
    } catch (err) {
      console.error('Failed to resolve user names:', err);
    }

    const result: Record<string, string> = {};
    uniqueIds.forEach(id => { result[id] = userNameCache[id] || id.slice(0, 8); });
    return result;
  }, [userNameCache]);

  // Get subtask members
  const getSubtaskMembers = useCallback(async (subtaskId: string): Promise<string[]> => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${subtaskId}/members`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          return data.map((m: any) => m.userId || m.id);
        }
        if (data?.members && Array.isArray(data.members)) {
          return data.members.map((m: any) => m.userId || m.id);
        }
      }
    } catch (err) {
      console.error(`Failed to get members for subtask ${subtaskId}:`, err);
    }
    return [];
  }, []);

  // Transform API tree to view format
  const transformTree = useCallback(async (
    tree: ApiTreeResponse,
    ownerId: string,
    nameMap: Record<string, string>
  ): Promise<GroupTaskView> => {
    const subtasks: SubtaskView[] = [];

    for (const subtask of tree.subtasks || []) {
      // Collect assigned user IDs from individual tasks
      const assignedUserIds = (subtask.individualTasks || [])
        .map(t => t.assignedTo)
        .filter((id): id is string => !!id);

      // Try to get explicit subtask members
      let memberUserIds: string[] = [];
      try {
        memberUserIds = await getSubtaskMembers(subtask.id);
      } catch {
        // ignore
      }

      // Merge: subtask members + assigned users
      const allUserIds = [...new Set([...memberUserIds, ...assignedUserIds])];

      // Build staff list
      const staff: StaffInfo[] = allUserIds.map(userId => {
        const taskCount = (subtask.individualTasks || []).filter(
          t => t.assignedTo === userId
        ).length;
        return {
          userId,
          name: nameMap[userId] || userId.slice(0, 8),
          taskCount,
          isOwner: userId === ownerId,
        };
      });

      // Build individual tasks
      const individualTasks: IndividualTask[] = (subtask.individualTasks || []).map(task => ({
        id: task.id,
        title: task.title,
        description: task.description || undefined,
        status: mapStatus(task),
        requiresEvidence: task.requiresEvidence || false,
        evidenceUrl: task.evidenceUrl || undefined,
        assignedTo: task.assignedTo || undefined,
      }));

      subtasks.push({
        id: subtask.id,
        title: subtask.title,
        staffCount: staff.length,
        staff,
        individualTasks,
      });
    }

    return {
      id: tree.id,
      title: tree.title,
      subtasks,
    };
  }, [getSubtaskMembers]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // 1. Get current user
      const authRes = await fetch('/api/auth/me');
      if (!authRes.ok) {
        throw new Error('Not authenticated');
      }
      const authData = await authRes.json();
      const userId = authData.id;
      setCurrentUserId(userId);

      // 2. Fetch group details
      const groupResponse = await fetch(`/api/groups/${groupId}`);
      if (!groupResponse.ok) {
        throw new Error('Failed to load group');
      }
      const group = await groupResponse.json();
      setGroupDetails(group);

      // 3. Fetch group tasks (flat list)
      const tasksRes = await fetch(`/api/tasks/groups?groupId=${groupId}`);
      let groupTaskList: ApiTask[] = [];
      if (tasksRes.ok) {
        const tasksData = await tasksRes.json();
        groupTaskList = tasksData?.data || tasksData || [];
        if (!Array.isArray(groupTaskList)) groupTaskList = [];
      }

      if (groupTaskList.length === 0) {
        setGroupTasks([]);
        return;
      }

      // 4. For each group task, fetch tree
      const trees: ApiTreeResponse[] = [];
      const allUserIds: string[] = [group.ownerId];

      for (const gt of groupTaskList) {
        try {
          const treeRes = await fetch(`/api/tasks/hierarchy/group-tasks/${gt.id}/tree`);
          if (treeRes.ok) {
            const tree: ApiTreeResponse = await treeRes.json();
            trees.push(tree);

            // Collect all user IDs for name resolution
            for (const subtask of tree.subtasks || []) {
              for (const task of subtask.individualTasks || []) {
                if (task.assignedTo) allUserIds.push(task.assignedTo);
              }
            }
          } else {
            // If tree fails, create a minimal entry
            trees.push({
              ...gt,
              subtasks: [],
            } as ApiTreeResponse);
          }
        } catch (err) {
          console.error(`Failed to fetch tree for group task ${gt.id}:`, err);
          trees.push({ ...gt, subtasks: [] } as ApiTreeResponse);
        }
      }

      // 5. Resolve all user names at once
      const nameMap = await resolveUserNames(allUserIds);

      // 6. Transform all trees
      const viewTasks: GroupTaskView[] = [];
      for (const tree of trees) {
        const view = await transformTree(tree, group.ownerId, nameMap);
        viewTasks.push(view);
      }

      setGroupTasks(viewTasks);
    } catch (err: any) {
      console.error('Failed to load group data:', err);
      setError(err.message || 'Failed to load group');
    } finally {
      setLoading(false);
    }
  }, [groupId, resolveUserNames, transformTree, getSubtaskMembers]);

  useEffect(() => {
    loadData();
  }, [groupId]); // eslint-disable-line react-hooks/exhaustive-deps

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

  return (
    <HierarchyView
      groupId={groupId}
      groupName={groupDetails.name}
      userRole={userRole}
      userId={currentUserId}
      groupTasks={groupTasks}
      onClose={() => router.push('/dashboard')}
      onRefresh={loadData}
    />
  );
}