'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Project, SharedTask } from '@/lib/types/hierarchy';

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.groupId as string;
  const projectId = params.projectId as string;

  const [project, setProject] = useState<Project | null>(null);
  const [sharedTasks, setSharedTasks] = useState<SharedTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New shared task form state
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchProjectDetails();
  }, [projectId]);

  const fetchProjectDetails = async () => {
    try {
      setLoading(true);
      // Fetch project + subtasks
      const response = await fetch(`/api/tasks/hierarchy/projects/${projectId}`);
      if (!response.ok) throw new Error('Failed to fetch project details');
      
      const data = await response.json();
      setProject(data.groupTask || data);
      setSharedTasks(data.subtasks || data.sharedTasks || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSharedTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      setSubmitting(true);
      const response = await fetch(`/api/tasks/hierarchy/projects/${projectId}/shared-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTaskTitle,
          description: newTaskDesc,
        }),
      });

      if (!response.ok) throw new Error('Failed to create shared task');
      
      const created = await response.json();
      setSharedTasks([...sharedTasks, created]);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setIsCreatingTask(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading project details...</div>;
  if (error || !project) return <div className="p-8 text-red-500">Error: {error || 'Project not found'}</div>;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div>
        <button 
          onClick={() => router.push(`/dashboard/groups/${groupId}`)}
          className="text-blue-600 hover:underline text-sm mb-2"
        >
          &larr; Back to Group
        </button>
        <h1 className="text-2xl font-bold">{project.title}</h1>
        <p className="text-gray-600 mt-1">{project.description || 'No description'}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content: Shared Tasks */}
        <div className="col-span-2 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Shared Tasks</h2>
            <button
              onClick={() => setIsCreatingTask(true)}
              className="px-3 py-1.5 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
            >
              Add Shared Task
            </button>
          </div>

          {isCreatingTask && (
            <form onSubmit={handleCreateSharedTask} className="bg-white p-4 rounded-lg shadow border">
              <h3 className="font-medium mb-3 text-sm">New Shared Task</h3>
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Task title"
                  required
                  className="w-full border rounded px-3 py-2 text-sm"
                  value={newTaskTitle}
                  onChange={e => setNewTaskTitle(e.target.value)}
                />
                <textarea
                  placeholder="Description (optional)"
                  className="w-full border rounded px-3 py-2 text-sm"
                  value={newTaskDesc}
                  onChange={e => setNewTaskDesc(e.target.value)}
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setIsCreatingTask(false)}
                    className="px-3 py-1.5 text-sm border rounded text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                  >
                    {submitting ? 'Adding...' : 'Add Task'}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {sharedTasks.length === 0 ? (
              <div className="text-center p-8 bg-gray-50 rounded-lg text-gray-500 border-2 border-dashed border-gray-300 text-sm">
                <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                <p className="font-medium text-gray-700 mb-1">No shared tasks yet</p>
                <p className="text-xs text-gray-500">Create a shared task to break down this project into smaller tasks</p>
              </div>
            ) : (
              sharedTasks.map(task => (
                <div 
                  key={task.id} 
                  className="bg-white p-4 rounded-lg shadow-sm border hover:border-blue-300 transition cursor-pointer"
                  onClick={() => router.push(`/dashboard/groups/${groupId}/projects/${projectId}/shared-tasks/${task.id}`)}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-medium text-blue-800">{task.title}</h4>
                      <p className="text-gray-500 text-sm mt-1 line-clamp-1">{task.description}</p>
                    </div>
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">
                      {task.executionStatus}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sidebar: Project Info & Members */}
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <h3 className="font-semibold mb-4 pb-2 border-b">Project Details</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                <span className="font-medium capitalize">{project.executionStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Created</span>
                <span>{new Date(project.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="flex justify-between items-center mb-4 pb-2 border-b">
              <h3 className="font-semibold">Project Members</h3>
              <button className="text-blue-600 text-sm hover:underline">Manage</button>
            </div>
            
            <div className="space-y-2">
              {project.members && project.members.length > 0 ? (
                project.members.map(member => (
                  <div key={member.id} className="flex items-center gap-2 text-sm">
                    <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                      {member.user?.username?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <span>{member.user?.username || 'Unknown User'}</span>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No members added yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}