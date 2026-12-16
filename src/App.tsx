import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AiTutorWidget } from './components/AiTutorWidget';
import { Footer } from './components/Footer';
import { LanguageSelectorModal } from './components/LanguageSelectorModal';
import { Logo3DLoader } from './components/Logo3DLoader';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ProfileOnboardingModal } from './components/ProfileOnboardingModal';
import { StudentProfileModal } from './components/StudentProfileModal';
import { AppProvider, useApp } from './context/AppContext';
import { trackSiteVisit } from './lib/visitorTracker';
import { AdminDashboard } from './pages/AdminDashboard';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { ClassDirectoryPage } from './pages/ClassDirectoryPage';
import { LandingPage } from './pages/LandingPage';
import { LessonPlayerPage } from './pages/LessonPlayerPage';
import { AboutPage, FeaturesPage, PolicyPage } from './pages/StaticPages';
import { StudentDashboard } from './pages/StudentDashboard';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering issue.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[70dvh] items-center justify-center px-4 py-12">
          <div className="glass-surface max-w-md rounded-3xl p-7 text-center">
            <h2 className="font-display text-xl font-bold text-[#172554] dark:text-[#BFE8FF]">
              Something went wrong
            </h2>
            <p className="mt-2 text-xs text-[#64748B] dark:text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-[#172554] px-5 py-2.5 text-sm font-semibold text-white transition active:scale-95 dark:bg-[#BFE8FF] dark:text-[#172554]"
            >
              Reload ASA,LEARN
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const RouterView: React.FC = () => {
  const { route } = useApp();
  const cleanRoute = route.split('?')[0] || '/';

  if (cleanRoute === '/' || cleanRoute === '') return <LandingPage />;
  if (cleanRoute === '/classes' || cleanRoute.startsWith('/classes/')) return <ClassDirectoryPage />;
  if (cleanRoute.startsWith('/lesson/')) return <LessonPlayerPage />;
  if (cleanRoute === '/dashboard') return <StudentDashboard />;
  if (cleanRoute === '/admin') return <AdminDashboard />;
  if (cleanRoute === '/login') return <LoginPage />;
  if (cleanRoute === '/register') return <RegisterPage />;
  if (cleanRoute === '/forgot-password') return <ForgotPasswordPage />;
  if (cleanRoute === '/about') return <AboutPage />;
  if (cleanRoute === '/features') return <FeaturesPage />;
  if (cleanRoute === '/privacy') return <PolicyPage type="privacy" />;
  if (cleanRoute === '/terms') return <PolicyPage type="terms" />;
  return <LandingPage />;
};

const AppShell: React.FC = () => {
  const { route, authLoading, curriculumLoading, appSettings, isBannedStudent, language, userProfile, logout } = useApp();
  const [videoDone, setVideoDone] = useState(false);
  const [failsafeDone, setFailsafeDone] = useState(false);

  useEffect(() => {
    const failsafeTimer = window.setTimeout(() => setFailsafeDone(true), 5500);
    return () => {
      window.clearTimeout(failsafeTimer);
    };
  }, []);

  const cleanRoute = route.split('?')[0] || '/';

  useEffect(() => {
    const siteBase = 'https://asa-learn-w.vercel.app';
    const routeTitles: Record<string, string> = {
      '/': 'ASA LEARN (আশা লার্ন) — Free Online Classes, Quizzes & AI Tutor',
      '/classes': 'Class 6–10 Subjects & Lessons | ASA LEARN (আশা লার্ন)',
      '/features': 'Platform Features & AI Tutor | ASA LEARN (আশা লার্ন)',
      '/about': 'About ASA LEARN (আশা লার্ন) — Free NCTB Learning Hub',
      '/privacy': 'Privacy Policy | ASA LEARN (আশা লার্ন)',
      '/terms': 'Terms & Conditions | ASA LEARN (আশা লার্ন)',
    };
    const nextTitle =
      routeTitles[cleanRoute] ||
      (cleanRoute.startsWith('/classes/')
        ? 'Class Subjects & Chapters | ASA LEARN (আশা লার্ন)'
        : cleanRoute.startsWith('/lesson/')
          ? 'Video Lesson & Quiz | ASA LEARN (আশা লার্ন)'
          : 'ASA LEARN (আশা লার্ন) — Free Online Classes, Quizzes & AI Tutor');

    document.title = nextTitle;
    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) {
      const normalizedPath = cleanRoute === '' ? '/' : cleanRoute;
      canonicalLink.setAttribute('href', `${siteBase}${normalizedPath}`);
    }
  }, [cleanRoute]);

  useEffect(() => {
    if (authLoading) return;
    if (cleanRoute === '/admin' || cleanRoute.startsWith('/admin/')) return;
    void trackSiteVisit({
      path: cleanRoute,
      language,
      student: userProfile,
    });
  }, [authLoading, cleanRoute, language, userProfile?.uid, userProfile?.studentId, userProfile?.fullName]);

  const isAdminRoute = cleanRoute === '/admin';
  const showSplash = !failsafeDone && (!videoDone || authLoading || curriculumLoading);

  if (isBannedStudent && !isAdminRoute) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="glass-surface max-w-md rounded-3xl border border-red-500/25 p-7 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
            </svg>
          </div>
          <h1 className="font-display mt-4 text-xl font-bold text-[#172033] dark:text-white">
            {language === 'bn' ? 'অ্যাকাউন্ট নিষিদ্ধ (Banned) করা হয়েছে' : 'Account Access Restricted'}
          </h1>
          <p className="mt-2.5 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
            {language === 'bn'
              ? 'অ্যাডমিনিস্ট্রেটর আপনার শিক্ষার্থী অ্যাকাউন্টটি ব্যান করেছেন। এই অ্যাকাউন্ট দিয়ে আপনি আর সাইটে প্রবেশ করতে পারবেন না।'
              : 'Your student account has been banned by an administrator and is restricted from accessing ASA,LEARN.'}
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#172554] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#263B91] active:scale-95 dark:bg-[#BFE8FF] dark:text-[#172554]"
          >
            {language === 'bn' ? 'অ্যাকাউন্ট থেকে সাইন আউট করুন' : 'Sign Out'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Logo3DLoader
        visible={showSplash}
        siteName={appSettings.branding.siteName}
        onVideoComplete={() => setVideoDone(true)}
      />
      <div className="min-h-screen overflow-x-clip">
        <Navbar />
        <main className="min-h-[75dvh]">
          <div key={cleanRoute} className="page-enter">
            <AppErrorBoundary>
              <RouterView />
            </AppErrorBoundary>
          </div>
        </main>
        <Footer />
        <MobileBottomNav />
        <AiTutorWidget />
        <LanguageSelectorModal />
        <ProfileOnboardingModal />
        <StudentProfileModal />
        <OfflineIndicator />
      </div>
    </>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppShell />
      </AppProvider>
    </MotionConfig>
  );
}
