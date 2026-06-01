import { createBrowserRouter, redirect, useOutletContext } from "react-router";
import { Layout } from "./components/Layout";
import { Login } from "./components/Login";
import { ChangePassword } from "./components/ChangePassword";
import { ForgotPassword } from "./components/ForgotPassword";
import { ResetPassword } from "./components/ResetPassword";
import { Dashboard } from "./components/Dashboard";
import { TeamMatrix } from "./components/TeamMatrix";
import { Skills } from "./components/Skills";
import { Projects } from "./components/Projects";
import { Teams } from "./components/Teams";
import { Documents } from "./components/Documents";
import { AIFeatures } from "./components/AIFeatures";
import { JDAnalyzer } from "./components/JDAnalyzer";
import { AiToolIdeas } from "./components/AiToolIdeas";
import { Users } from "./components/Users";
import { Settings } from "./components/Settings";
import { Profile } from "./components/Profile";
import { getAuth, type Role } from "./auth";
import type { Theme } from "./theme";

type OutletCtx = { t: Theme; role: Role };

function authLoader() {
  if (!getAuth().loggedIn) return redirect('/login');
  return null;
}

function loginLoader() {
  if (getAuth().loggedIn) return redirect('/dashboard');
  return null;
}

function roleLoader(roles: Role[]) {
  return () => {
    const { loggedIn, role } = getAuth();
    if (!loggedIn) return redirect('/login');
    if (!roles.includes(role)) return redirect('/dashboard');
    return null;
  };
}

function DashboardPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <Dashboard t={t} />;
}

function MatrixPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <TeamMatrix t={t} />;
}

function SkillsPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <Skills t={t} />;
}

function ProjectsPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <Projects t={t} />;
}

function TeamsPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <Teams t={t} />;
}

function DocumentsPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <Documents t={t} />;
}

function AIChatPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <AIFeatures t={t} subPage="chat" />;
}

function AIMatchingPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <AIFeatures t={t} subPage="matching" />;
}

function AIGapPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <AIFeatures t={t} subPage="gap" />;
}

function AIJDPage() {
  const { t, role } = useOutletContext<OutletCtx>();
  return <JDAnalyzer t={t} role={role} />;
}

function UsersPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <Users t={t} />;
}

function SettingsPage() {
  const { t } = useOutletContext<OutletCtx>();
  return <Settings t={t} />;
}

function ProfilePage() {
  const { t, role } = useOutletContext<OutletCtx>();
  return <Profile t={t} role={role} />;
}

function AiToolIdeasPage() {
  return <AiToolIdeas />;
}

export const router = createBrowserRouter([
  {
    path: '/login',
    Component: Login,
    loader: loginLoader,
  },
  { path: '/forgot-password', Component: ForgotPassword },
  { path: '/reset-password', Component: ResetPassword },
  { path: '/ai-tool-ideas', Component: AiToolIdeasPage },
  {
    // Standalone (no sidebar). Forced here after login when mustChangePassword=true.
    path: '/change-password',
    Component: ChangePassword,
    loader: authLoader,
  },
  {
    path: '/',
    Component: Layout,
    loader: authLoader,
    children: [
      { index: true, loader: () => redirect('/dashboard') },
      { path: 'dashboard', Component: DashboardPage },
      { path: 'matrix', Component: MatrixPage, loader: roleLoader(['MANAGER', 'ADMIN']) },
      { path: 'skills', Component: SkillsPage },
      { path: 'projects', Component: ProjectsPage },
      { path: 'teams', Component: TeamsPage, loader: roleLoader(['MANAGER', 'ADMIN']) },
      { path: 'documents', Component: DocumentsPage },
      { path: 'ai/chat', Component: AIChatPage, loader: roleLoader(['MANAGER', 'ADMIN']) },
      { path: 'ai/matching', Component: AIMatchingPage, loader: roleLoader(['MANAGER', 'ADMIN']) },
      { path: 'ai/gap', Component: AIGapPage, loader: roleLoader(['MANAGER', 'ADMIN']) },
      { path: 'ai/jd', Component: AIJDPage, loader: roleLoader(['MANAGER', 'ADMIN']) },
      { path: 'ai/jd-analyzer', Component: AIJDPage, loader: roleLoader(['MANAGER', 'ADMIN']) },
      { path: 'users', Component: UsersPage, loader: roleLoader(['ADMIN']) },
      { path: 'settings', Component: SettingsPage, loader: roleLoader(['ADMIN']) },
      { path: 'profile', Component: ProfilePage },
    ],
  },
]);
