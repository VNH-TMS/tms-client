'use client';

import { useState, useEffect } from 'react';
import HierarchyKanbanBoard from './HierarchyKanbanBoard';
import * as hierarchyService from '@/lib/services/hierarchyService';

interface StaffMember {
  userId: string;
  userName: string;
  tasksPending: number;
}

interface HierarchyMainAreaProps {
  groupId: string;
  projectId: string | null;
  subtaskId: string | null;
  userRole: 'owner' | 'staff';
}

export default function HierarchyMainArea({
  groupId,
  projectId,
  subtaskId,
  userRole,
}: HierarchyMainAreaProps) {
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (subtaskId) {
      loadStaffMembers();
    }
  }, [subtaskId]);

  const loadStaffMembers = async () => {
    if (!subtaskId) return;
    
    setLoading(true);
    try {
      // Fetch individual tasks for this subtask
      const tasks = await hierarchyService.getIndividualTasks(subtaskId);
      
      // Group tasks by assigned staff
      const staffMap = new Map<string, { tasks: any[]; pendingCount: number }>();
      
      tasks.forEach((task: any) => {
        if (!staffMap.has(task.assignedTo)) {
          staffMap.set(task.assignedTo, { tasks: [], pendingCount: 0 });
        }
        const staffData = staffMap.get(task.assignedTo)!;
        staffData.tasks.push(task);
        if (task.approvalStatus === 'pending') {
          staffData.pendingCount++;
        }
      });
      
      // Fetch user names
      const userIds = Array.from(staffMap.keys());
      let userNames: Record<string, string> = {};
      
      if (userIds.length > 0) {
        const response = await fetch('/api/users/by-ids', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds }),
        });
        if (response.ok) {
          const users = await response.json();
          userNames = users.reduce((acc: any, user: any) => {
            acc[user.id] = user.fullName || user.email;
            return acc;
          }, {});
        }
      }
      
      // Build staff list
      const staffList = Array.from(staffMap.entries()).map(([userId, data]) => ({
        userId,
        userName: userNames[userId] || userId,
        tasksPending: data.pendingCount,
      }));
      
      setStaffMembers(staffList);
      
      // Auto-select first staff
      if (staffList.length > 0 && !selectedStaff && staffList[0]) {
        setSelectedStaff(staffList[0].userId);
      }
    } catch (error) {
      console.error('Failed to load staff members:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!subtaskId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="text-center text-slate-400">
          <i className="fas fa-arrow-left text-5xl mb-4"></i>
          <p className="text-lg">Chọn một hạng mục để xem công việc</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
      {/* Staff Members Row */}
      <div className="bg-white border-b border-slate-200 p-4">
        <div className="flex items-center gap-3 overflow-x-auto">
          <span className="text-sm font-semibold text-slate-600 whitespace-nowrap">
            Quản lý Task:
          </span>
          {loading ? (
            <div className="text-sm text-slate-400">Đang tải...</div>
          ) : staffMembers.length === 0 ? (
            <div className="text-sm text-slate-400">Chưa có task nào</div>
          ) : (
            staffMembers.map(staff => (
              <button
                key={staff.userId}
                onClick={() => setSelectedStaff(staff.userId)}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition whitespace-nowrap ${
                  selectedStaff === staff.userId
                    ? 'bg-indigo-600 text-white shadow-md'
                    : staff.tasksPending > 0
                    ? 'bg-purple-50 text-purple-700 border-2 border-purple-400'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <i className="fas fa-user mr-2"></i>
                {staff.userName}
                {staff.tasksPending > 0 && (
                  <span className="absolute -top-1 -right-1 bg-purple-600 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                    {staff.tasksPending}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Kanban Board */}
      {selectedStaff && subtaskId && (
        <HierarchyKanbanBoard
          subtaskId={subtaskId}
          staffUserId={selectedStaff}
          userRole={userRole}
          onTaskUpdate={loadStaffMembers}
        />
      )}
    </div>
  );
}