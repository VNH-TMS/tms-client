'use client';

import { useState, useEffect } from 'react';
import * as hierarchyService from '@/lib/services/hierarchyService';

interface Project {
  id: string;
  title: string;
  subtasks: Subtask[];
  expanded: boolean;
}

interface Subtask {
  id: string;
  title: string;
  memberCount: number;
}

interface HierarchySidebarProps {
  groupId: string;
  selectedProject: string | null;
  selectedSubtask: string | null;
  onSelectProject: (id: string, name?: string) => void;
  onSelectSubtask: (id: string, name?: string) => void;
  userRole: 'owner' | 'staff';
}

export default function HierarchySidebar({
  groupId,
  selectedProject,
  selectedSubtask,
  onSelectProject,
  onSelectSubtask,
  userRole,
}: HierarchySidebarProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProjects();
  }, [groupId]);

  const loadProjects = async () => {
    try {
      // Fetch all tasks in the group
      const response = await fetch(`/api/tasks/groups/${groupId}`);
      if (!response.ok) throw new Error('Failed to fetch tasks');
      
      const result = await response.json();
      const allTasks = result.data || [];
      
      // Organize into hierarchy: Level 1 (group tasks) -> Level 2 (subtasks)
      const level1Tasks = allTasks.filter(
        (t: any) => t.taskType === 'group' && !t.parentTaskId
      );
      
      const projectsList = level1Tasks.map((project: any) => {
        const subtasks = allTasks
          .filter((t: any) => t.taskType === 'subtask' && t.parentTaskId === project.id)
          .map((sub: any) => {
            // Count individual tasks assigned to this subtask
            const individualTasksCount = allTasks.filter(
              (t: any) => t.taskType === 'individual' && t.parentTaskId === sub.id
            ).length;
            
            return {
              id: sub.id,
              title: sub.title,
              memberCount: individualTasksCount,
            };
          });
        
        return {
          id: project.id,
          title: project.title,
          subtasks,
          expanded: false,
        };
      });
      
      setProjects(projectsList);
      
      // Auto-select first project & subtask
      if (projectsList.length > 0 && !selectedProject) {
        onSelectProject(projectsList[0].id, projectsList[0].title);
        if (projectsList[0].subtasks.length > 0) {
          onSelectSubtask(projectsList[0].subtasks[0].id, projectsList[0].subtasks[0].title);
        }
      }
    } catch (error) {
      console.error('Failed to load projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleProject = (projectId: string) => {
    setProjects(prev =>
      prev.map(p =>
        p.id === projectId ? { ...p, expanded: !p.expanded } : p
      )
    );
  };

  return (
    <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shrink-0">
      <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <h2 className="font-bold text-slate-700">Dự án & Hạng mục</h2>
        {userRole === 'owner' && (
          <button
            className="text-indigo-600 hover:bg-indigo-50 p-1.5 rounded"
            title="Tạo Dự án mới (Level 1)"
          >
            <i className="fas fa-plus"></i>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading ? (
          <div className="text-center text-slate-500 py-8">Đang tải...</div>
        ) : projects.length === 0 ? (
          <div className="text-center text-slate-400 py-8">
            <i className="fas fa-folder-open text-4xl mb-2"></i>
            <p className="text-sm">Chưa có dự án nào</p>
          </div>
        ) : (
          projects.map(project => (
            <div
              key={project.id}
              className={`border rounded-lg overflow-hidden ${
                project.expanded ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-200'
              }`}
            >
              {/* Project Header */}
              <div
                className="flex items-center justify-between p-3 cursor-pointer hover:bg-slate-100 transition"
                onClick={() => {
                  toggleProject(project.id);
                  onSelectProject(project.id, project.title);
                }}
              >
                <div className="flex items-center gap-2 font-semibold text-slate-700 text-sm">
                  <i className={`fas ${project.expanded ? 'fa-folder-open text-amber-500' : 'fa-folder text-slate-400'}`}></i>
                  {project.title}
                </div>
                <div className="flex items-center gap-2">
                  {userRole === 'owner' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); /* settings popup */ }}
                      className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-200 transition"
                      title="Cài đặt dự án"
                    >
                      <i className="fas fa-gear text-xs"></i>
                    </button>
                  )}
                  <i className={`fas ${project.expanded ? 'fa-chevron-down' : 'fa-chevron-right'} text-slate-400 text-xs`}></i>
                </div>
              </div>

              {/* Subtasks List */}
              {project.expanded && (
                <div className="px-2 pb-2">
                  {project.subtasks.map(subtask => (
                    <button
                      key={subtask.id}
                      onClick={() => onSelectSubtask(subtask.id, subtask.title)}
                      className={`w-full rounded p-2 mb-1 text-left flex justify-between items-center transition ${
                        selectedSubtask === subtask.id
                          ? 'bg-indigo-50 text-indigo-700 border-l-4 border-indigo-500'
                          : 'text-slate-600 border-l-4 border-transparent hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-sm font-medium">
                        <i className={`fas fa-tasks ${selectedSubtask === subtask.id ? 'text-indigo-400' : 'text-slate-400'} mr-2`}></i>
                        {subtask.title}
                      </span>
                      <span className={`text-xs px-1.5 rounded ${
                        subtask.memberCount > 0
                          ? 'bg-indigo-100 text-indigo-600'
                          : 'bg-slate-200 text-slate-600'
                      }`}>
                        {subtask.memberCount} Staff
                      </span>
                    </button>
                  ))}

                  {userRole === 'owner' && (
                    <button className="w-full mt-2 text-xs text-indigo-600 text-center py-1.5 border border-dashed border-indigo-200 rounded hover:bg-indigo-50">
                      <i className="fas fa-plus mr-1"></i> Thêm Hạng mục
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}