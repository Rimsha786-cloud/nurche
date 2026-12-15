import { useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { isSupabaseConfigured } from './lib/supabase';
import { AppShell } from './components/AppShell';
import type { NavEntry } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminModulesPage } from './pages/admin/AdminModulesPage';
import { AdminTeachersPage } from './pages/admin/AdminTeachersPage';
import { AdminAssignmentsPage } from './pages/admin/AdminAssignmentsPage';
import { TeacherOverviewPage } from './pages/teacher/TeacherOverviewPage';
import { TeacherModulesPage } from './pages/teacher/TeacherModulesPage';

const ADMIN_NAV: NavEntry[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'modules', label: 'Training Modules', icon: BookOpen },
  { key: 'teachers', label: 'Teachers', icon: Users },
  { key: 'assignments', label: 'Assignments', icon: ClipboardList },
];

const TEACHER_NAV: NavEntry[] = [
  { key: 'overview', label: 'My Training', icon: GraduationCap },
  { key: 'modules', label: 'My Modules', icon: BookOpen },
];

export default function App() {
  const { profile, loading, signOut } = useAuth();
  const [activeKey, setActiveKey] = useState('overview');

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="card max-w-lg p-8">
          <h1 className="text-xl font-semibold text-navy-900">Supabase is not configured</h1>
          <p className="mt-3 text-sm text-slate-600">
            Create a file called <strong>.env.local</strong> in the nurche folder with
            VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then stop and restart
            npm run dev.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm font-medium text-slate-500">Loading Nurche...</p>
      </div>
    );
  }

  if (!profile) {
    return <LoginPage />;
  }

  const isAdmin = profile.role === 'admin';
  const nav = isAdmin ? ADMIN_NAV : TEACHER_NAV;
  // If the active page does not exist for this role (for example after
  // signing out as admin and in as teacher), fall back to the overview.
  const currentKey = nav.some((item) => item.key === activeKey) ? activeKey : 'overview';

  function renderAdminPage(key: string) {
    switch (key) {
      case 'modules':
        return <AdminModulesPage />;
      case 'teachers':
        return <AdminTeachersPage />;
      case 'assignments':
        return <AdminAssignmentsPage />;
      default:
        return <AdminOverviewPage onNavigate={setActiveKey} />;
    }
  }

  function renderTeacherPage(key: string) {
    switch (key) {
      case 'modules':
        return <TeacherModulesPage />;
      default:
        return <TeacherOverviewPage onNavigate={setActiveKey} />;
    }
  }

  return (
    <AppShell
      profile={profile}
      nav={nav}
      activeKey={currentKey}
      onNavigate={setActiveKey}
      onSignOut={signOut}
    >
      {isAdmin ? renderAdminPage(currentKey) : renderTeacherPage(currentKey)}
    </AppShell>
  );
}