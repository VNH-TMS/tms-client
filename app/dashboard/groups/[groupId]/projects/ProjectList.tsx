'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Project } from '../../../../../lib/types/hierarchy';

interface ProjectListProps {
  groupId: string;
}

export default function ProjectList({ groupId }: ProjectListProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Create project form state
  const [isCreating, setIsCreating] = useState(false);
  const [newProject, setNewProject] = useState({ title: '', description: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [groupId]);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`);
      if (!response.ok) throw new Error('Failed to fetch projects');
      const data = await response.json();
      setProjects(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProject.title.trim()) return;

    try {
      setSubmitting(true);
      const response = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProject),
      });

      if (!response.ok) throw new Error('Failed to create project');
      
      const created = await response.json();
      setProjects([...projects, created]);
      setNewProject({ title: '', description: '' });
      setIsCreating(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-4 text-center">Loading projects...</div>;
  if (error) return <div className="p-4 text-red-500">Error: {error}</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Group Projects</h2>
        <button
          onClick={() => setIsCreating(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
        >
          Create New Project
        </button>
      </div>

      {isCreating && (
        <form onSubmit={handleCreateProject} className="bg-white p-4 rounded-lg shadow border mb-6">
          <h3 className="font-medium mb-4">Create Project</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
              <input
                type="text"
                required
                className="w-full border rounded px-3 py-2"
                value={newProject.title}
                onChange={e => setNewProject({...newProject, title: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                className="w-full border rounded px-3 py-2"
                value={newProject.description}
                onChange={e => setNewProject({...newProject, description: e.target.value})}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 border rounded text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <div className="text-center p-8 bg-gray-50 rounded-lg text-gray-500 border border-dashed">
          No projects found in this group. Create one to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map(project => (
            <div 
              key={project.id} 
              className="bg-white p-5 rounded-lg shadow-sm border hover:shadow-md transition cursor-pointer"
              onClick={() => router.push(`/dashboard/groups/${groupId}/projects/${project.id}`)}
            >
              <h3 className="font-semibold text-lg mb-2 text-blue-800">{project.title}</h3>
              <p className="text-gray-600 text-sm line-clamp-2 mb-4">{project.description || 'No description'}</p>
              
              <div className="flex justify-between items-center text-xs text-gray-500 mt-4 pt-4 border-t">
                <span>{project.members?.length || 0} Members</span>
                <span>{project.subtasks?.length || 0} Shared Tasks</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}