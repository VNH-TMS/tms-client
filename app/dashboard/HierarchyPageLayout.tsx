'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import HierarchySidebar from './HierarchySidebar';
import HierarchyMainArea from './HierarchyMainArea';

interface HierarchyPageLayoutProps {
  groupId: string;
  groupName: string;
  userRole: 'owner' | 'staff';
}

export default function HierarchyPageLayout({
  groupId,
  groupName,
  userRole,
}: HierarchyPageLayoutProps) {
  const router = useRouter();
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [selectedSubtask, setSelectedSubtask] = useState<string | null>(null);
  const [selectedProjectName, setSelectedProjectName] = useState<string>('');
  const [selectedSubtaskName, setSelectedSubtaskName] = useState<string>('');

  return (
    <div className="h-screen flex flex-col font-sans overflow-hidden bg-slate-50">
      {/* Header */}
      <header className="bg-indigo-600 text-white shadow-md flex justify-between items-center px-6 py-3 shrink-0">
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-2 rounded-lg">
            <i className="fas fa-layer-group"></i>
          </div>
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
            onClick={() => router.push('/dashboard')}
            className="bg-white text-indigo-600 px-4 py-2 rounded text-sm font-bold shadow transition hover:bg-indigo-50"
          >
            Quay lại Dashboard
          </button>
        </div>
      </header>

      {/* Main Content Split */}
      <div className="flex flex-1 overflow-hidden">
        <HierarchySidebar
          groupId={groupId}
          selectedProject={selectedProject}
          selectedSubtask={selectedSubtask}
          onSelectProject={(id, name) => { setSelectedProject(id); if (name) setSelectedProjectName(name); }}
          onSelectSubtask={(id, name) => { setSelectedSubtask(id); if (name) setSelectedSubtaskName(name); }}
          userRole={userRole}
        />

        <HierarchyMainArea
          groupId={groupId}
          projectId={selectedProject}
          projectName={selectedProjectName}
          subtaskId={selectedSubtask}
          subtaskName={selectedSubtaskName}
          userRole={userRole}
        />
      </div>
    </div>
  );
}