'use client';

import { NotificationBell } from '../components/NotificationBell';

export default function NotificationsPage() {
  return (
    <div style={{ 
      width: '100vw', 
      height: '100vh', 
      overflow: 'hidden',
      background: '#ffffff',
    }}>
      <NotificationBell fullPage={true} />
    </div>
  );
}
