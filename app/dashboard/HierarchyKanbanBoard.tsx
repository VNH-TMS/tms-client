'use client';

import { useState, useEffect } from 'react';
import * as hierarchyService from '@/lib/services/hierarchyService';

interface Task {
  id: string;
  title: string;
  description?: string;
  executionStatus: 'todo' | 'processing' | 'done';
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  requiresEvidence: boolean;
  evidenceUrl?: string;
  evidenceNotes?: string;
  assignedTo: string;
}

interface HierarchyKanbanBoardProps {
  subtaskId: string;
  staffUserId: string;
  userRole: 'owner' | 'staff';
  onTaskUpdate: () => void;
}

export default function HierarchyKanbanBoard({
  subtaskId,
  staffUserId,
  userRole,
  onTaskUpdate,
}: HierarchyKanbanBoardProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadTasks();
  }, [subtaskId, staffUserId]);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const allTasks = await hierarchyService.getIndividualTasks(subtaskId);
      const filteredTasks = allTasks.filter((t: any) => t.assignedTo === staffUserId);
      setTasks(filteredTasks);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: 'todo' | 'processing') => {
    try {
      await hierarchyService.updateIndividualTaskStatus(taskId, newStatus);
      await loadTasks();
      onTaskUpdate();
    } catch (error) {
      console.error('Failed to update status:', error);
      alert('Không thể cập nhật trạng thái task');
    }
  };

  const handleSubmitForApproval = async (taskId: string) => {
    try {
      await hierarchyService.submitIndividualTask(taskId);
      await loadTasks();
      onTaskUpdate();
    } catch (error: any) {
      console.error('Failed to submit task:', error);
      alert(error.message || 'Không thể gửi task để duyệt');
    }
  };

  const handleApprove = async (taskId: string) => {
    try {
      await hierarchyService.approveIndividualTask(taskId);
      await loadTasks();
      onTaskUpdate();
    } catch (error: any) {
      console.error('Failed to approve task:', error);
      alert(error.message || 'Không thể duyệt task');
    }
  };

  const handleReject = async (taskId: string) => {
    const feedback = prompt('Nhập lý do từ chối:');
    if (!feedback) return;

    try {
      await hierarchyService.rejectIndividualTask(taskId, feedback);
      await loadTasks();
      onTaskUpdate();
    } catch (error: any) {
      console.error('Failed to reject task:', error);
      alert(error.message || 'Không thể từ chối task');
    }
  };

  // Organize tasks into 4 columns (matching mockup)
  const todoTasks = tasks.filter(t => t.executionStatus === 'todo' && t.approvalStatus !== 'pending' && t.approvalStatus !== 'approved');
  const processingTasks = tasks.filter(t => t.executionStatus === 'processing' && t.approvalStatus !== 'pending' && t.approvalStatus !== 'approved');
  const pendingTasks = tasks.filter(t => t.approvalStatus === 'pending');
  const doneTasks = tasks.filter(t => t.approvalStatus === 'approved' || t.executionStatus === 'done');

  // Evidence badge component
  const EvidenceBadge = ({ task }: { task: Task }) => {
    if (!task.requiresEvidence) {
      return (
        <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
          <i className="fas fa-minus-circle mr-1 text-[10px]"></i>Không yc Bằng chứng
        </span>
      );
    }
    if (task.evidenceUrl) {
      return (
        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
          <i className="fas fa-check-circle mr-1 text-[10px]"></i>Đã nộp Bằng chứng
        </span>
      );
    }
    return (
      <span className="text-xs bg-red-50 text-red-600 px-2 py-0.5 rounded-full">
        <i className="fas fa-camera mr-1 text-[10px]"></i>Bắt buộc Bằng chứng
      </span>
    );
  };

  // --- COLUMN DEFINITIONS (matching mockup) ---
  const columns = [
    {
      key: 'todo',
      title: 'CẦN LÀM',
      icon: 'fa-list-check',
      headerBg: 'bg-slate-100',
      headerText: 'text-slate-600',
      iconColor: 'text-slate-500',
      badgeBg: 'bg-slate-200',
      badgeText: 'text-slate-700',
      bodyBg: 'bg-slate-50',
      emptyIcon: 'fa-check-circle',
      emptyColor: 'text-slate-400',
      tasks: todoTasks,
      showCreateBtn: userRole === 'owner',
    },
    {
      key: 'processing',
      title: 'ĐANG LÀM',
      icon: 'fa-spinner',
      headerBg: 'bg-blue-100',
      headerText: 'text-blue-700',
      iconColor: 'text-blue-500',
      badgeBg: 'bg-blue-200',
      badgeText: 'text-blue-700',
      bodyBg: 'bg-blue-50/50',
      emptyIcon: 'fa-tasks',
      emptyColor: 'text-blue-400',
      tasks: processingTasks,
      showCreateBtn: false,
    },
    {
      key: 'pending',
      title: 'CHỜ DUYỆT',
      icon: 'fa-hourglass-half',
      headerBg: 'bg-amber-100',
      headerText: 'text-amber-700',
      iconColor: 'text-amber-500',
      badgeBg: 'bg-amber-200',
      badgeText: 'text-amber-700',
      bodyBg: 'bg-amber-50/50',
      emptyIcon: 'fa-inbox',
      emptyColor: 'text-amber-400',
      tasks: pendingTasks,
      showCreateBtn: false,
    },
    {
      key: 'done',
      title: 'HOÀN THÀNH',
      icon: 'fa-circle-check',
      headerBg: 'bg-emerald-100',
      headerText: 'text-emerald-700',
      iconColor: 'text-emerald-500',
      badgeBg: 'bg-emerald-200',
      badgeText: 'text-emerald-700',
      bodyBg: 'bg-emerald-50/50',
      emptyIcon: 'fa-trophy',
      emptyColor: 'text-emerald-400',
      tasks: doneTasks,
      showCreateBtn: false,
    },
  ];

  const renderTaskCard = (task: Task, columnKey: string) => {
    const canMoveTask = userRole === 'staff' && task.assignedTo === staffUserId;
    const canApprove = userRole === 'owner';

    // Card border styles per column (matching mockup)
    let cardClasses = 'bg-white rounded-lg shadow-sm p-3 mb-3 transition hover:shadow-md border';
    if (columnKey === 'processing') {
      cardClasses += ' border-blue-200 border-l-4 border-l-blue-500';
    } else if (columnKey === 'pending') {
      cardClasses = 'bg-amber-50 rounded-lg shadow-sm p-3 mb-3 transition hover:shadow-md border border-amber-200 relative';
    } else if (columnKey === 'done') {
      cardClasses += ' border-emerald-200 opacity-80';
    } else {
      cardClasses += ' border-slate-200';
    }

    return (
      <div key={task.id} className={cardClasses}>
        {/* "Pending Owner Approval" absolute badge for pending column */}
        {columnKey === 'pending' && (
          <div className="absolute -top-2 right-2 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
            Chờ Owner Duyệt
          </div>
        )}

        <h4 className="font-semibold text-slate-800 text-sm mb-1.5">{task.title}</h4>
        {task.description && (
          <p className="text-xs text-slate-500 mb-2 line-clamp-2">{task.description}</p>
        )}

        {/* Evidence Badge */}
        <div className="mb-2">
          <EvidenceBadge task={task} />
        </div>

        {/* Done badge for completed column */}
        {columnKey === 'done' && (
          <div className="mb-2">
            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
              <i className="fas fa-check-double mr-1"></i>Đã hoàn thành
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-1.5 mt-2">
          {/* Staff: Todo -> Processing */}
          {canMoveTask && columnKey === 'todo' && (
            <button
              onClick={() => handleStatusChange(task.id, 'processing')}
              className="w-full text-xs bg-blue-500 text-white px-3 py-1.5 rounded hover:bg-blue-600 transition font-medium"
            >
              <i className="fas fa-play mr-1"></i>Bắt đầu làm
            </button>
          )}

          {/* Staff: Processing -> back to todo OR submit */}
          {canMoveTask && columnKey === 'processing' && (
            <>
              <button
                onClick={() => handleSubmitForApproval(task.id)}
                className="w-full text-xs bg-amber-500 text-white px-3 py-1.5 rounded hover:bg-amber-600 transition font-medium"
              >
                <i className="fas fa-paper-plane mr-1"></i>Nộp duyệt (Submit)
              </button>
              <button
                onClick={() => handleStatusChange(task.id, 'todo')}
                className="w-full text-xs bg-white border border-slate-300 text-slate-600 px-3 py-1.5 rounded hover:bg-slate-50 transition"
              >
                <i className="fas fa-arrow-left mr-1"></i>Chuyển về Cần làm
              </button>
            </>
          )}

          {/* Owner: Approve / Reject for pending column */}
          {canApprove && columnKey === 'pending' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleApprove(task.id)}
                className="text-xs bg-emerald-500 text-white px-3 py-1.5 rounded hover:bg-emerald-600 transition font-medium"
              >
                <i className="fas fa-check mr-1"></i>Duyệt
              </button>
              <button
                onClick={() => handleReject(task.id)}
                className="text-xs bg-red-500 text-white px-3 py-1.5 rounded hover:bg-red-600 transition font-medium"
              >
                <i className="fas fa-times mr-1"></i>Từ chối
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-slate-400 text-center">
          <i className="fas fa-spinner fa-spin text-3xl mb-2 block"></i>
          <p>Đang tải...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 overflow-x-auto overflow-y-hidden">
      <div className="flex gap-5 h-full min-w-max">
        {columns.map(col => (
          <div key={col.key} className="w-72 shrink-0 flex flex-col rounded-xl bg-white/80 shadow-sm overflow-hidden">
            {/* Column Header */}
            <div className={`${col.headerBg} px-4 py-2.5 flex justify-between items-center`}>
              <h3 className={`font-bold text-sm ${col.headerText} flex items-center gap-2 tracking-wide`}>
                <i className={`fas ${col.icon} ${col.iconColor}`}></i>
                {col.title}
              </h3>
              <div className="flex items-center gap-2">
                <span className={`${col.badgeBg} ${col.badgeText} text-xs font-bold px-2 py-0.5 rounded-full`}>
                  {col.tasks.length}
                </span>
                <button className="text-slate-400 hover:text-slate-600 text-xs">
                  <i className="fas fa-ellipsis-vertical"></i>
                </button>
              </div>
            </div>

            {/* Column Body */}
            <div className={`flex-1 ${col.bodyBg} p-3 overflow-y-auto`}>
              {col.tasks.length === 0 ? (
                <div className={`text-center ${col.emptyColor} text-sm py-8`}>
                  <i className={`fas ${col.emptyIcon} text-2xl mb-2 block`}></i>
                  <p>Không có task</p>
                </div>
              ) : (
                col.tasks.map(task => renderTaskCard(task, col.key))
              )}

              {/* Create task button in "To Do" column (owner only) */}
              {col.showCreateBtn && (
                <button className="w-full mt-2 text-xs text-indigo-600 text-center py-2 border-2 border-dashed border-indigo-200 rounded-lg hover:bg-indigo-50 transition font-medium">
                  <i className="fas fa-plus mr-1"></i> Giao Task Mới
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}