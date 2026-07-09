'use client';

import { useState, useEffect } from 'react';

interface Staff {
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

interface Subtask {
  id: string;
  title: string;
  description?: string;
  staffCount: number;
  staff: Staff[];
  individualTasks: IndividualTask[];
}

interface GroupTask {
  id: string;
  title: string;
  description?: string;
  subtasks: Subtask[];
}

interface HierarchyViewProps {
  groupId: string;
  groupName: string;
  userRole: 'OWNER' | 'LEADER' | 'STAFF';
  userId: string;
  groupTasks: GroupTask[];
  onClose: () => void;
  onRefresh?: () => void;
}

export default function HierarchyView({
  groupId,
  groupName,
  userRole,
  userId,
  groupTasks: initialGroupTasks,
  onClose,
}: HierarchyViewProps) {
  const [groupTasks, setGroupTasks] = useState<GroupTask[]>(initialGroupTasks);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [selectedSubtask, setSelectedSubtask] = useState<Subtask | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [selectedProject, setSelectedProject] = useState<GroupTask | null>(null);

  // Settings Modal State
  const [settingsProject, setSettingsProject] = useState<GroupTask | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Auto-expand first project and select first subtask on mount
  useEffect(() => {
    if (groupTasks.length > 0) {
      const firstProject = groupTasks[0];
      if (firstProject) {
        setExpandedProjects(new Set([firstProject.id]));
        setSelectedProject(firstProject);
        if (firstProject.subtasks && firstProject.subtasks.length > 0) {
          const firstSubtask = firstProject.subtasks[0];
          if (firstSubtask) {
            setSelectedSubtask(firstSubtask);
          }
        }
      }
    }
  }, [groupTasks]);

  const toggleProject = (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newExpanded = new Set(expandedProjects);
    if (newExpanded.has(projectId)) {
      newExpanded.delete(projectId);
    } else {
      newExpanded.add(projectId);
    }
    setExpandedProjects(newExpanded);
  };

  const selectSubtask = (project: GroupTask, subtask: Subtask) => {
    setSelectedProject(project);
    setSelectedSubtask(subtask);
    setSelectedStaff(null); // Reset staff selection to view all
  };

  const openSettings = (project: GroupTask, e: React.MouseEvent) => {
    e.stopPropagation();
    setSettingsProject(project);
    setIsSettingsOpen(true);
  };

  const getFilteredTasks = () => {
    if (!selectedSubtask) return { todo: [], inProgress: [], pending: [], completed: [] };
    
    const tasks = selectedStaff
      ? selectedSubtask.individualTasks.filter(t => t.assignedTo === selectedStaff.userId)
      : selectedSubtask.individualTasks;

    return {
      todo: tasks.filter(t => t.status === 'TODO'),
      inProgress: tasks.filter(t => t.status === 'IN_PROGRESS'),
      pending: tasks.filter(t => t.status === 'PENDING_APPROVAL'),
      completed: tasks.filter(t => t.status === 'COMPLETED'),
    };
  };

  const filteredTasks = getFilteredTasks();
  const canApprove = userRole === 'OWNER' || userRole === 'LEADER';
  const isStaffView = userRole === 'STAFF';

  const handleStatusChange = async (taskId: string, newStatus: 'TODO' | 'IN_PROGRESS' | 'PENDING_APPROVAL' | 'COMPLETED') => {
    // Optimistic UI update
    setGroupTasks(prev => prev.map(project => ({
      ...project,
      subtasks: project.subtasks.map(sub => ({
        ...sub,
        individualTasks: sub.individualTasks.map(t => 
          t.id === taskId ? { ...t, status: newStatus } : t
        )
      }))
    })));
  };

  const handleApprove = async (taskId: string) => {
    handleStatusChange(taskId, 'COMPLETED');
  };

  const handleReject = async (taskId: string) => {
    handleStatusChange(taskId, 'IN_PROGRESS'); // return to in progress
  };

  const pendingTaskCount = (staffId: string) => {
    if (!selectedSubtask) return 0;
    return selectedSubtask.individualTasks.filter(
      t => t.assignedTo === staffId && t.status === 'PENDING_APPROVAL'
    ).length;
  };

  return (
    <div className="bg-slate-50 h-full flex flex-col font-sans overflow-hidden absolute inset-0 z-50">
      
      {/* Top Navigation */}
      <header className="bg-indigo-600 text-white shadow-md flex justify-between items-center px-6 py-3 shrink-0">
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-2 rounded-lg"><i className="fas fa-layer-group"></i></div>
          <div>
            <h1 className="font-bold text-lg leading-tight">Nhóm: {groupName}</h1>
            <p className="text-indigo-200 text-xs">Tab: Tasks (Quản lý dự án)</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button className="bg-indigo-500 hover:bg-indigo-400 px-4 py-2 rounded text-sm font-medium transition">
            <i className="fas fa-users mr-2"></i>Thành viên nhóm
          </button>
          <button 
            className="bg-white text-indigo-600 px-4 py-2 rounded text-sm font-bold shadow transition hover:bg-indigo-50"
            onClick={onClose}
          >
            Đóng Modal
          </button>
        </div>
      </header>

      {/* Main Content Split */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* SIDEBAR */}
        <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shrink-0">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h2 className="font-bold text-slate-700">Dự án & Hạng mục</h2>
            {canApprove && (
              <button className="text-indigo-600 hover:bg-indigo-50 p-1.5 rounded" title="Tạo Dự án mới (Level 1)">
                <i className="fas fa-plus"></i>
              </button>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
            {groupTasks.map((project) => (
              <div key={project.id} className="bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
                <div 
                  className="flex items-center justify-between p-3 cursor-pointer hover:bg-slate-100 transition group"
                  onClick={(e) => toggleProject(project.id, e)}
                >
                  <div className="flex items-center gap-2 font-semibold text-slate-700 text-sm">
                    <i className={`fas ${expandedProjects.has(project.id) ? 'fa-folder-open text-amber-500' : 'fa-folder text-slate-400'}`}></i> 
                    {project.title}
                  </div>
                  <div className="flex items-center gap-2">
                    {canApprove && (
                      <button 
                        className="text-slate-400 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition p-1"
                        onClick={(e) => openSettings(project, e)}
                        title="Cài đặt dự án"
                      >
                        <i className="fas fa-cog"></i>
                      </button>
                    )}
                    <i className={`fas ${expandedProjects.has(project.id) ? 'fa-chevron-down' : 'fa-chevron-right'} text-slate-400 text-xs`}></i>
                  </div>
                </div>

                {/* Subtasks List */}
                {expandedProjects.has(project.id) && (
                  <div className="px-2 pb-2">
                    {project.subtasks.map((subtask) => {
                      const isActive = selectedSubtask?.id === subtask.id;
                      return (
                        <button
                          key={subtask.id}
                          className={`w-full border-l-4 rounded p-2 mb-1 text-left flex justify-between items-center transition ${
                            isActive 
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-500' 
                              : 'text-slate-600 border-transparent hover:bg-slate-100'
                          }`}
                          onClick={() => selectSubtask(project, subtask)}
                        >
                          <span className="text-sm font-medium">
                            <i className={`fas fa-tasks mr-2 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`}></i>
                            {subtask.title}
                          </span>
                          <span className={`text-xs px-1.5 rounded ${isActive ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200'}`}>
                            {subtask.staffCount} Staff
                          </span>
                        </button>
                      );
                    })}
                    {canApprove && (
                      <button className="w-full mt-2 text-xs text-indigo-600 text-center py-1.5 border border-dashed border-indigo-200 rounded hover:bg-indigo-50">
                        <i className="fas fa-plus mr-1"></i> Thêm Hạng mục
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* MAIN AREA */}
        <main className="flex-1 flex flex-col min-w-0 bg-slate-100 overflow-hidden">
          
          {selectedSubtask ? (
            <>
              {/* Context Header & Staff Picker */}
              <div className="bg-white border-b border-slate-200 px-6 py-4 shrink-0">
                <div className="text-xs text-slate-500 mb-1">
                  {selectedProject?.title} <i className="fas fa-chevron-right mx-1 text-[10px]"></i> <span className="font-semibold text-slate-700">{selectedSubtask.title}</span>
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">Quản lý Task Cá Nhân (Level 3)</h2>
                    <p className="text-sm text-slate-500 mt-1">Chọn nhân sự thuộc hạng mục này để xem hoặc giao task.</p>
                  </div>
                  {canApprove && (
                    <button className="text-sm bg-white border border-slate-300 text-slate-700 px-3 py-1.5 rounded shadow-sm hover:bg-slate-50">
                      <i className="fas fa-user-plus mr-1 text-indigo-500"></i> Thêm Staff vào {selectedSubtask.title}
                    </button>
                  )}
                </div>

                {/* Staff List */}
                <div className="flex gap-3 mt-4 overflow-x-auto pb-2">
                  <div 
                    onClick={() => setSelectedStaff(null)}
                    className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition whitespace-nowrap shrink-0 ${
                      !selectedStaff 
                        ? 'bg-slate-800 text-white shadow-sm' 
                        : 'bg-white border border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="pr-2 pl-1">
                      <p className={`text-sm font-bold leading-tight ${!selectedStaff ? 'text-white' : 'text-slate-700'}`}>Tất cả</p>
                    </div>
                  </div>

                  {selectedSubtask.staff.map((staff) => {
                    const isActive = selectedStaff?.userId === staff.userId;
                    const pendingCount = pendingTaskCount(staff.userId);
                    const hasPending = pendingCount > 0;

                    return (
                      <div 
                        key={staff.userId}
                        onClick={() => setSelectedStaff(staff)}
                        className={`relative flex items-center gap-2 p-2 rounded-lg cursor-pointer transition shrink-0 ${
                          isActive 
                            ? 'bg-indigo-50 border border-indigo-300 shadow-sm' 
                            : hasPending
                              ? 'bg-purple-50 border-2 border-purple-500 shadow-sm'
                              : 'bg-white border border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {hasPending && (
                          <div className="absolute -top-2 -right-2 bg-purple-500 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full shadow-md z-10 animate-pulse">
                            {pendingCount}
                          </div>
                        )}
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm text-white ${isActive ? 'bg-indigo-500' : hasPending ? 'bg-purple-500' : 'bg-slate-400'}`}>
                          {staff.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="pr-2">
                          <p className={`text-sm font-bold leading-tight ${isActive ? 'text-indigo-900' : hasPending ? 'text-purple-900' : 'text-slate-700'}`}>
                            {staff.name} {staff.isOwner && '(Owner)'}
                          </p>
                          <p className={`text-xs ${isActive ? 'text-indigo-600' : hasPending ? 'text-purple-600' : 'text-slate-500'}`}>
                            {staff.taskCount} Tasks
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kanban Board Container */}
              <div className="flex-1 overflow-x-auto overflow-y-hidden p-6 flex gap-6">
                
                {/* Col 1: Cần làm */}
                <div className="w-72 shrink-0 flex flex-col bg-slate-100 rounded-xl max-h-full">
                  <div className="px-3 py-2 flex justify-between items-center mb-2">
                    <h3 className="font-bold text-slate-600 text-sm">CẦN LÀM <span className="bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded text-xs ml-1">{filteredTasks.todo.length}</span></h3>
                    <button className="text-slate-400 hover:text-slate-600"><i className="fas fa-ellipsis-h"></i></button>
                  </div>
                  {canApprove && (
                    <button className="mx-2 mb-3 bg-white border border-dashed border-slate-300 text-slate-500 py-2 rounded flex justify-center items-center hover:bg-slate-50 hover:text-indigo-600 transition text-sm font-medium shadow-sm">
                      <i className="fas fa-plus mr-2"></i> Tạo Task riêng
                    </button>
                  )}
                  <div className="overflow-y-auto px-2 pb-4 space-y-3 custom-scrollbar min-h-[100px]">
                    {filteredTasks.todo.map((task) => (
                      <div key={task.id} className="bg-white p-3 rounded-lg shadow-sm border border-slate-200 cursor-grab hover:border-indigo-300 transition">
                        {task.requiresEvidence && (
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-xs font-semibold bg-red-50 text-red-600 px-2 py-0.5 rounded border border-red-100">Bắt buộc Bằng chứng</span>
                          </div>
                        )}
                        <h4 className="text-sm font-bold text-slate-800 mb-1">{task.title}</h4>
                        {task.description && <p className="text-xs text-slate-500 line-clamp-2">{task.description}</p>}
                        
                        {(!isStaffView || task.assignedTo === userId) && (
                          <div className="mt-3">
                            <button 
                              className="w-full bg-slate-50 text-slate-600 text-xs font-bold py-1.5 rounded hover:bg-slate-100 border border-slate-200 transition"
                              onClick={(e) => { e.stopPropagation(); handleStatusChange(task.id, 'IN_PROGRESS'); }}
                            >
                              Bắt đầu làm →
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Col 2: Đang làm */}
                <div className="w-72 shrink-0 flex flex-col bg-slate-100 rounded-xl max-h-full">
                  <div className="px-3 py-2 flex justify-between items-center mb-2">
                    <h3 className="font-bold text-blue-600 text-sm">ĐANG LÀM <span className="bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded text-xs ml-1">{filteredTasks.inProgress.length}</span></h3>
                  </div>
                  <div className="overflow-y-auto px-2 pb-4 space-y-3 custom-scrollbar min-h-[100px]">
                    {filteredTasks.inProgress.map((task) => (
                      <div key={task.id} className="bg-white p-3 rounded-lg shadow-sm border border-blue-200 cursor-grab border-l-4 border-l-blue-500 hover:shadow-md transition">
                        {!task.requiresEvidence ? (
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">Không yc Bằng chứng</span>
                          </div>
                        ) : (
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-xs font-semibold bg-blue-50 text-blue-600 px-2 py-0.5 rounded">Cần nộp Bằng chứng</span>
                          </div>
                        )}
                        <h4 className="text-sm font-bold text-slate-800 mb-1">{task.title}</h4>
                        {task.description && <p className="text-xs text-slate-500 line-clamp-2">{task.description}</p>}
                        
                        {(!isStaffView || task.assignedTo === userId) && (
                          <div className="mt-3">
                            <button 
                              className="w-full bg-blue-50 text-blue-600 text-xs font-bold py-1.5 rounded hover:bg-blue-100 border border-blue-100 transition"
                              onClick={(e) => { e.stopPropagation(); handleStatusChange(task.id, 'PENDING_APPROVAL'); }}
                            >
                              Nộp duyệt (Submit)
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Col 3: Chờ duyệt */}
                <div className="w-72 shrink-0 flex flex-col bg-slate-100 rounded-xl max-h-full">
                  <div className="px-3 py-2 flex justify-between items-center mb-2">
                    <h3 className="font-bold text-amber-600 text-sm">CHỜ DUYỆT <span className="bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded text-xs ml-1">{filteredTasks.pending.length}</span></h3>
                  </div>
                  <div className="overflow-y-auto px-2 pb-4 space-y-3 custom-scrollbar min-h-[100px]">
                    {filteredTasks.pending.map((task) => (
                      <div key={task.id} className="bg-amber-50 p-3 rounded-lg shadow-sm border border-amber-200 relative hover:shadow-md transition">
                        <div className="absolute -top-2 -right-2 bg-amber-500 text-white text-[10px] font-bold px-2 py-1 rounded shadow">Chờ Owner Duyệt</div>
                        
                        {task.evidenceUrl && (
                          <div className="flex justify-between items-start mb-2 mt-2">
                            <span className="text-xs font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded"><i className="fas fa-check-circle mr-1"></i>Đã nộp Bằng chứng</span>
                          </div>
                        )}
                        
                        <h4 className="text-sm font-bold text-slate-800 mb-1 mt-2">{task.title}</h4>
                        {task.description && <p className="text-xs text-slate-500 line-clamp-2 mb-2">{task.description}</p>}
                        
                        {task.evidenceUrl && (
                          <a href={task.evidenceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline mb-3 block">
                            <i className="fas fa-link mr-1"></i>Xem link bằng chứng
                          </a>
                        )}
                        
                        {canApprove && (
                          <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-amber-200/50">
                            <button 
                              className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold py-1.5 rounded shadow-sm transition"
                              onClick={() => handleApprove(task.id)}
                            >
                              Duyệt
                            </button>
                            <button 
                              className="bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 text-xs font-bold py-1.5 rounded transition"
                              onClick={() => handleReject(task.id)}
                            >
                              Từ chối
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Col 4: Hoàn thành */}
                <div className="w-72 shrink-0 flex flex-col bg-slate-100 rounded-xl max-h-full">
                  <div className="px-3 py-2 flex justify-between items-center mb-2">
                    <h3 className="font-bold text-emerald-600 text-sm">HOÀN THÀNH <span className="bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded text-xs ml-1">{filteredTasks.completed.length}</span></h3>
                  </div>
                  <div className="overflow-y-auto px-2 pb-4 space-y-3 custom-scrollbar min-h-[100px]">
                    {filteredTasks.completed.length === 0 ? (
                      <div className="border-2 border-dashed border-slate-200 rounded-lg h-24 mx-2 flex items-center justify-center text-slate-400 text-sm">
                        Chưa có task
                      </div>
                    ) : (
                      filteredTasks.completed.map((task) => (
                        <div key={task.id} className="bg-white p-3 rounded-lg shadow-sm border border-emerald-200 border-l-4 border-l-emerald-500">
                          <h4 className="text-sm font-bold text-slate-800 mb-1 line-through opacity-80">{task.title}</h4>
                          <div className="mt-2 text-xs text-emerald-600 font-semibold">
                            <i className="fas fa-check mr-1"></i>Đã hoàn thành
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
              <i className="fas fa-folder-open text-4xl mb-4 text-slate-300"></i>
              <p>Chọn một hạng mục để xem công việc</p>
            </div>
          )}
        </main>
      </div>

      {/* Settings Modal (Popup cài đặt bánh răng) */}
      {isSettingsOpen && settingsProject && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-800">Cài đặt Dự án</h3>
              <button onClick={() => setIsSettingsOpen(false)} className="text-slate-400 hover:text-slate-600">
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Tên Dự án</label>
                <input 
                  type="text" 
                  defaultValue={settingsProject.title}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Cấu hình Bằng chứng Hạng mục</label>
                <p className="text-xs text-slate-500 mb-3">Tích chọn các hạng mục bắt buộc staff phải nộp hình ảnh chứng minh để Leader duyệt.</p>
                
                <div className="space-y-2 border border-slate-200 rounded-lg p-3 max-h-40 overflow-y-auto">
                  {settingsProject.subtasks.map(sub => (
                    <label key={sub.id} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500" defaultChecked />
                      <span className="text-sm text-slate-700">{sub.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-between">
              <button className="text-red-600 hover:bg-red-50 px-3 py-1.5 rounded text-sm font-semibold transition">
                <i className="fas fa-trash-alt mr-1"></i> Xóa Dự án
              </button>
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition"
                >
                  Hủy
                </button>
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow transition"
                >
                  Lưu thay đổi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}