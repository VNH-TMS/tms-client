'use client';

import { useState, useEffect } from 'react';
import HierarchyKanbanBoard from './HierarchyKanbanBoard';
import * as hierarchyService from '@/lib/services/hierarchyService';

interface StaffMember {
  userId: string;
  userName: string;
  taskCount: number;
  tasksPending: number;
}

interface HierarchyMainAreaProps {
  groupId: string;
  projectId: string | null;
  projectName?: string;
  subtaskId: string | null;
  subtaskName?: string;
  userRole: 'owner' | 'staff';
}

const COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-pink-500', 'bg-amber-500', 'bg-cyan-500', 'bg-violet-500', 'bg-rose-500'];

function getInitial(name: string): string {
  return (name || '?').charAt(0).toUpperCase();
}

function getAvatarColor(index: number): string {
  return COLORS[index % COLORS.length] || 'bg-indigo-500';
}

export default function HierarchyMainArea({
  groupId,
  projectId,
  projectName,
  subtaskId,
  subtaskName,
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
      const tasks = await hierarchyService.getIndividualTasks(subtaskId);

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

      const staffList = Array.from(staffMap.entries()).map(([userId, data]) => ({
        userId,
        userName: userNames[userId] || userId,
        taskCount: data.tasks.length,
        tasksPending: data.pendingCount,
      }));

      setStaffMembers(staffList);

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
      <main className="flex-1 flex items-center justify-center bg-slate-100 min-w-0">
        <div className="text-center text-slate-400">
          <i className="fas fa-arrow-left text-5xl mb-4 block"></i>
          <p className="text-lg">Chọn một hạng mục để xem công việc</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-slate-100 overflow-hidden">
      {/* Context Header & Staff Picker - matches mockup exactly */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 shrink-0">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500 mb-1">
          {projectName || 'Dự án'} <i className="fas fa-chevron-right mx-1 text-[10px]"></i>{' '}
          <span className="font-semibold text-slate-700">{subtaskName || 'Hạng mục'}</span>
        </div>

        {/* Title row */}
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Quản lý Task Cá Nhân (Level 3)</h2>
            <p className="text-sm text-slate-500 mt-1">Chọn nhân sự thuộc hạng mục này để xem hoặc giao task.</p>
          </div>
          {userRole === 'owner' && (
            <button className="text-sm bg-white border border-slate-300 text-slate-700 px-3 py-1.5 rounded shadow-sm hover:bg-slate-50">
              <i className="fas fa-user-plus mr-1 text-indigo-500"></i> Thêm Staff vào {subtaskName || 'Hạng mục'}
            </button>
          )}
        </div>

        {/* Staff List - card style with avatars like mockup */}
        <div className="flex gap-3 mt-4">
          {loading ? (
            <div className="text-sm text-slate-400">Đang tải...</div>
          ) : staffMembers.length === 0 ? (
            <div className="text-sm text-slate-400">Chưa có nhân sự nào</div>
          ) : (
            staffMembers.map((staff, index) => {
              const isActive = selectedStaff === staff.userId;
              const hasPending = staff.tasksPending > 0;

              return (
                <div
                  key={staff.userId}
                  onClick={() => setSelectedStaff(staff.userId)}
                  className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition relative ${
                    isActive
                      ? 'bg-indigo-50 border border-indigo-200 shadow-sm'
                      : hasPending
                      ? 'bg-white border-2 border-purple-400 shadow-sm'
                      : staff.taskCount === 0
                      ? 'bg-white border border-slate-200 hover:border-slate-300 opacity-70'
                      : 'bg-white border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Pending badge */}
                  {hasPending && !isActive && (
                    <span className="absolute -top-1.5 -right-1.5 bg-purple-600 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center shadow">
                      {staff.tasksPending}
                    </span>
                  )}

                  {/* Avatar circle */}
                  <div className={`w-8 h-8 rounded-full ${getAvatarColor(index)} text-white flex items-center justify-center font-bold text-sm`}>
                    {getInitial(staff.userName)}
                  </div>

                  {/* Name & task count */}
                  <div className="pr-2">
                    <p className={`text-sm font-bold leading-tight ${isActive ? 'text-indigo-900' : 'text-slate-700'}`}>
                      {staff.userName}
                    </p>
                    <p className={`text-xs ${isActive ? 'text-indigo-600' : 'text-slate-500'}`}>
                      {staff.taskCount} Task{staff.taskCount !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
              );
            })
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
    </main>
  );
}