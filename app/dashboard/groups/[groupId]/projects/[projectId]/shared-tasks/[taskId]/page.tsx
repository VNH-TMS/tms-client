'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { SharedTask, IndividualTask } from '@/lib/types/hierarchy';

export default function SharedTaskDetailPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.groupId as string;
  const projectId = params.projectId as string;
  const taskId = params.taskId as string;

  const [sharedTask, setSharedTask] = useState<SharedTask | null>(null);
  const [individualTasks, setIndividualTasks] = useState<IndividualTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New individual task form state
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskAssignedTo, setNewTaskAssignedTo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // MOCK: Should fetch group members to assign
  const [groupMembers, setGroupMembers] = useState([{ id: 'user1', username: 'Test User' }]);

  useEffect(() => {
    fetchSharedTaskDetails();
  }, [taskId]);

  const fetchSharedTaskDetails = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/tasks/hierarchy/subtasks/${taskId}`);
      if (!response.ok) throw new Error('Failed to fetch shared task details');
      
      const data = await response.json();
      setSharedTask(data.subtask || data);
      setIndividualTasks(data.individualTasks || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateIndividualTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !newTaskAssignedTo) return;

    try {
      setSubmitting(true);
      const response = await fetch(`/api/tasks/hierarchy/subtasks/${taskId}/individual-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTaskTitle,
          description: newTaskDesc,
          assignedTo: newTaskAssignedTo,
        }),
      });

      if (!response.ok) throw new Error('Failed to create individual task');
      
      const created = await response.json();
      setIndividualTasks([...individualTasks, created]);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskAssignedTo('');
      setIsCreatingTask(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading shared task...</div>;
  if (error || !sharedTask) return <div className="p-8 text-red-500">Error: {error || 'Task not found'}</div>;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div>
        <button 
          onClick={() => router.push(`/dashboard/groups/${groupId}/projects/${projectId}`)}
          className="text-blue-600 hover:underline text-sm mb-2"
        >
          &larr; Back to Project
        </button>
        <div className="flex gap-2 items-center">
          <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs font-semibold">SHARED TASK</span>
          <h1 className="text-2xl font-bold">{sharedTask.title}</h1>
        </div>
        <p className="text-gray-600 mt-2">{sharedTask.description || 'No description'}</p>
      </div>

      <div className="bg-white p-6 rounded-lg shadow border">
        <div className="flex justify-between items-center mb-6 border-b pb-4">
          <h2 className="text-lg font-semibold">Individual Tasks</h2>
          <button
            onClick={() => setIsCreatingTask(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
          >
            Assign Individual Task
          </button>
        </div>

        {isCreatingTask && (
          <form onSubmit={handleCreateIndividualTask} className="bg-gray-50 p-4 rounded-lg border mb-6">
            <h3 className="font-medium mb-4">New Individual Task</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  className="w-full border rounded px-3 py-2"
                  value={newTaskTitle}
                  onChange={e => setNewTaskTitle(e.target.value)}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Assignee</label>
                <select
                  required
                  className="w-full border rounded px-3 py-2"
                  value={newTaskAssignedTo}
                  onChange={e => setNewTaskAssignedTo(e.target.value)}
                >
                  <option value="">Select a member...</option>
                  {groupMembers.map(member => (
                    <option key={member.id} value={member.id}>
                      {member.username}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
                <textarea
                  className="w-full border rounded px-3 py-2"
                  value={newTaskDesc}
                  onChange={e => setNewTaskDesc(e.target.value)}
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingTask(false)}
                  className="px-4 py-2 border rounded text-gray-600 hover:bg-gray-100 bg-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? 'Assigning...' : 'Assign Task'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Individual Tasks List */}
        <div className="space-y-4">
          {individualTasks.length === 0 ? (
            <div className="text-center p-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed">
              No individual tasks assigned yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {individualTasks.map(task => (
                <div key={task.id} className="border rounded-lg p-4 hover:shadow-md transition bg-white">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-semibold text-gray-800">{task.title}</h4>
                    <span className={`px-2 py-1 rounded text-xs font-medium
                      ${task.executionStatus === 'done' ? 'bg-green-100 text-green-800' : 
                        task.executionStatus === 'processing' ? 'bg-blue-100 text-blue-800' : 
                        'bg-gray-100 text-gray-800'}`}
                    >
                      {task.executionStatus.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">{task.description}</p>
                  
                  <div className="flex justify-between items-center text-xs mt-4 pt-4 border-t">
                    <div className="flex items-center gap-1">
                      <span className="text-gray-500">Assignee:</span>
                      <span className="font-medium bg-gray-100 px-2 py-1 rounded">User {task.assignedTo.substring(0,4)}</span>
                    </div>
                    {task.approvalStatus && (
                      <div className="flex items-center gap-1">
                        <span className="text-gray-500">Approval:</span>
                        <span className={`font-medium ${
                          task.approvalStatus === 'approved' ? 'text-green-600' :
                          task.approvalStatus === 'rejected' ? 'text-red-600' : 'text-yellow-600'
                        }`}>
                          {task.approvalStatus}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}