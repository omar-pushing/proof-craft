import { lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PublicLayout from '@/components/layout/PublicLayout.jsx';
import AppShell from '@/components/layout/AppShell.jsx';
import Group from '@/components/layout/Group.jsx';
import { signOut, syncBackendUser, useSession } from '@/state/session.js';
import { auth } from '@/services/auth/index.js';

const page = (loader, name = 'default') => lazy(() => loader().then((m) => ({ default: m[name] })));
const Landing = page(() => import('@/features/landing/Landing.jsx'));
const BlogIndex = page(() => import('@/features/blog/BlogIndex.jsx'));
const Article = page(() => import('@/features/blog/Article.jsx'));
const Privacy = page(() => import('@/features/legal/Privacy.jsx'));
const Terms = page(() => import('@/features/legal/Terms.jsx'));
const Cookies = page(() => import('@/features/legal/Cookies.jsx'));
const Timer = page(() => import('@/features/study/StudyTimer.jsx'));
const Admin = page(() => import('@/features/admin/AdminPortal.jsx'));
const SignIn = page(() => import('@/features/auth/SignIn.jsx'));
const SharePage = page(() => import('@/features/share/SharePage.jsx'));
const JoinPage = page(() => import('@/features/share/JoinPage.jsx'));
const Today = page(() => import('@/features/today/TodayPage.jsx'));
const Home = page(() => import('@/features/home/HomeDashboard.jsx'));
const Integrations = page(() => import('@/features/integrations/Integrations.jsx'));
const Exam = page(() => import('@/features/study/ExamPlanner.jsx'));
const Lab = page(() => import('@/features/study/StudyLab.jsx'));
const Grades = page(() => import('@/features/study/GradePlanner.jsx'));
const Workspaces = page(() => import('@/features/projects/Workspaces.jsx'));
const WorkspaceView = page(() => import('@/features/projects/WorkspaceView.jsx'));
const Research = page(() => import('@/features/projects/ResearchDesk.jsx'));
const Evidence = page(() => import('@/features/career/Evidence.jsx'));
const Cv = page(() => import('@/features/career/cv/CvMaker.jsx'));
const Ats = page(() => import('@/features/career/AtsCheck.jsx'));
const Tracker = page(() => import('@/features/career/Tracker.jsx'));
const Interview = page(() => import('@/features/career/InterviewPrep.jsx'));
const Settings = page(() => import('@/features/settings/Settings.jsx'));

function RequireAuth({ children }) {
  const uid = useSession((s) => s.uid); const backend = useSession((s) => s.backend); const { pathname } = useLocation();
  return uid && backend ? children : <Navigate to={`/sign-in?tab=signin&next=${encodeURIComponent(pathname)}`} replace />;
}

export default function AppRoutes() {
  // Restore a backend-verified session (httpOnly cookie) into the local store on load,
  // so public pages like the home page reflect signed-in state in any tab.
  useEffect(() => {
    let alive = true;
    auth.getSession().then((me) => { if (alive && me?.user) { syncBackendUser(me.user, me.permissions); import('@/services/sync/dataSync.js').then((m) => m.pullAndMergeUserData()).catch(() => {}); } }).catch((e) => { if (alive && e?.status === 401) signOut(); });
    return () => { alive = false; };
  }, []);
  return (
    <Routes>
      <Route path="admin/:section?" element={<RequireAuth><Admin /></RequireAuth>} />
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} />
        <Route path="newsletter" element={<BlogIndex />} />
        <Route path="newsletter/:slug" element={<Article />} />
        <Route path="privacy" element={<Privacy />} /><Route path="terms" element={<Terms />} /><Route path="cookies" element={<Cookies />} />
        <Route path="sign-in" element={<SignIn />} />
        <Route path="s/:payload" element={<SharePage />} />
        <Route path="join/:code" element={<RequireAuth><JoinPage /></RequireAuth>} />
        <Route path="app" element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<Home />} />
          <Route path="today" element={<Today />} />
          <Route path="study" element={<Group id="study" />}>
            <Route index element={<Navigate to="exam" replace />} />
            <Route path="exam" element={<Exam />} /><Route path="lab" element={<Lab />} /><Route path="timer" element={<Timer />} /><Route path="grades" element={<Grades />} />
          </Route>
          <Route path="projects" element={<Group id="projects" />}>
            <Route index element={<Navigate to="workspaces" replace />} />
            <Route path="workspaces" element={<Workspaces />} /><Route path="workspaces/:id" element={<WorkspaceView />} /><Route path="research" element={<Research />} />
          </Route>
          <Route path="career" element={<Group id="career" />}>
            <Route index element={<Navigate to="evidence" replace />} />
            <Route path="evidence" element={<Evidence />} /><Route path="cv" element={<Cv />} /><Route path="ats" element={<Ats />} />
            <Route path="tracker" element={<Tracker />} /><Route path="applications" element={<Navigate to="../tracker" replace />} /><Route path="interview" element={<Interview />} />
          </Route>
          <Route path="settings" element={<Settings />} /><Route path="integrations" element={<Integrations />} />
          <Route path="*" element={<Navigate to="home" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
