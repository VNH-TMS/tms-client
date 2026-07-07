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
      // Filter tasks for the selected staff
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

  // Organize tasks into columns
  const todoTasks = tasks.filter(t => t.executionStatus === 'todo');
  const processingTasks = tasks.filter(t => t.executionStatus === 'processing' && t.approvalStatus !== 'pending');
  const pendingTasks = tasks.filter(t => t.approvalStatus === 'pending');

  const renderTaskCard = (task: Task) => {
    const canMoveTask = userRole === 'staff' && task.assignedTo === staffUserId;
    const canApprove = userRole === 'owner';

    return (
      <div
        key={task.id}
        className={`bg-white rounded-lg border-2 shadow-sm p-3 mb-2 transition hover:shadow-md ${
          task.approvalStatus === 'pending' ? 'border-purple-400 bg-purple-50' : 'border-slate-200'
        }`}
      >
        <h4 className="font-semibold text-slate-800 text-sm mb-1">{task.title}</h4>
        {task.description && (
          <p className="text-xs text-slate-600 mb-2 line-clamp-2">{task.description}</p>
        )}

        {/* Evidence Badge */}
        {task.requiresEvidence && (
          <div className="flex items-center gap-1 text-xs mb-2">
            {task.evidenceUrl ? (
              <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded">
                <i className="fas fa-check-circle mr-1"></i>Đã có ảnh
              </span>
            ) : (
              <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded">
                <i className="fas fa-exclamation-circle mr-1"></i>Cần ảnh
              </span>
            )}
          </div>
        )}

        {/* Approval Status Badge */}
        {task.approvalStatus && (
          <div className="mb-2">
            {task.approvalStatus === 'pending' && (
              <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded">
                <i className="fas fa-clock mr-1"></i>Chờ duyệt
              </span>
            )}
            {task.approvalStatus === 'approved' && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                <i className="fas fa-check mr-1"></i>Đã duyệt
              </span>
            )}
            {task.approvalStatus === 'rejected' && (
              <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded">
                <i className="fas fa-times mr-1"></i>Từ chối
              </span>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-1 mt-2">
          {/* Staff Actions */}
          {canMoveTask && task.executionStatus === 'todo' && (
            <button
              onClick={() => handleStatusChange(task.id, 'processing')}
              className="text-xs bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600"
            >
              <i className="fas fa-play mr-1"></i>Bắt đầu
            </button>
          )}
          
          {canMoveTask && task.executionStatus === 'processing' && task.approvalStatus !== 'pending' && (
            <>
              <button
                onClick={() => handleStatusChange(task.id, 'todo')}
                className="text-xs bg-slate-400 text-white px-2 py-1 rounded hover:bg-slate-500"
              >
                <i className="fas fa-arrow-left mr-1"></i>Về Todo
              </button>
              <button
                onClick={() => handleSubmitForApproval(task.id)}
                className="text-xs bg-purple-500 text-white px-2 py-1 rounded hover:bg-purple-600"
              >
                <i className="fas fa-paper-plane mr-1"></i>Gửi duyệt
              </button>
            </>
          )}

          {/* Owner Actions */}
          {canApprove && task.approvalStatus === 'pending' && (
            <>
              <button
                onClick={() => handleApprove(task.id)}
                className="text-xs bg-green-500 text-white px-2 py-1 rounded hover:bg-green-600"
              >
                <i className="fas fa-check mr-1"></i>Duyệt
              </button>
              <button
                onClick={() => handleReject(task.id)}
                className="text-xs bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600"
              >
                <i className="fas fa-times mr-1"></i>Từ chối
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-slate-400">
          <i className="fas fa-spinner fa-spin text-3xl mb-2"></i>
          <p>Đang tải...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 overflow-auto">
      <div className="grid grid-cols-3 gap-4 h-full">
        {/* Column 1: To Do */}
        <div className="flex flex-col">
          <div className="bg-slate-100 rounded-t-lg px-4 py-2 flex justify-between items-center">
            <h3 className="font-bold text-slate-700 flex items-center gap-2">
              <i className="fas fa-list text-slate-500"></i>
              Cần làm
            </h3>
            <span className="bg-slate-200 text-slate-700 text-xs font-bold px-2 py-0.5 rounded-full">
              {todoTasks.length}
            </span>
          </div>
          <div className="flex-1 bg-slate-50 rounded-b-lg p-3 overflow-y-auto">
            {todoTasks.length === 0 ? (
              <div className="text-center text-slate-400 text-sm py-8">
                <i className="fas fa-check-circle text-2xl mb-2"></i>
                <p>Không có task</p>
              </div>
            ) : (
              todoTasks.map(renderTaskCard)
            )}
          </div>
        </div>

        {/* Column 2: In Progress */}
        <div className="flex flex-col">
          <div className="bg-blue-100 rounded-t-lg px-4 py-2 flex justify-between items-center">
            <h3 className="font-bold text-blue-700 flex items-center gap-2">
              <i className="fas fa-spinner text-blue-500"></i>
              Đang làm
            </h3>
            <span className="bg-blue-200 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">
              {processingTasks.length}
            </span>
          </div>
          <div className="flex-1 bg-blue-50 rounded-b-lg p-3 overflow-y-auto">
            {processingTasks.length === 0 ? (
              <div className="text-center text-blue-400 text-sm py-8">
                <i className="fas fa-tasks text-2xl mb-2"></i>
                <p>Không có task</p>
              </div>
            ) : (
              processingTasks.map(renderTaskCard)
            )}
          </div>
        </div>

        {/* Column 3: Awaiting Approval */}
        <div className="flex flex-col">
          <div className="bg-purple-100 rounded-t-lg px-4 py-2 flex justify-between items-center">
            <h3 className="font-bold text-purple-700 flex items-center gap-2">
              <i className="fas fa-clock text-purple-500"></i>
              Chờ duyệt
            </h3>
            <span className="bg-purple-200 text-purple-700 text-xs font-bold px-2 py-0.5 rounded-full">
              {pendingTasks.length}
            </span>
          </div>
          <div className="flex-1 bg-purple-50 rounded-b-lg p-3 overflow-y-auto">
            {pendingTasks.length === 0 ? (
              <div className="text-center text-purple-400 text-sm py-8">
                <i className="fas fa-inbox text-2xl mb-2"></i>
                <p>Không có task</p>
              </div>
            ) : (
              pendingTasks.map(renderTaskCard)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}