import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { type AcademicGroup, useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { GROUP_OPTIONS } from '../lib/subjectIcons';
import { BRAND_LOGO_PATH, getLogoContrastClass } from '../lib/utils';
import type { Language } from '../types';

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.45 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.19 7.24 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.03 14.02A7.18 7.18 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.29 0 12 0 7.24 0 3.05 2.81 1.03 6.84l4 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
    />
  </svg>
);

const AppleIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={className}>
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
  </svg>
);

export const StudentProfileModal: React.FC = () => {
  const {
    studentModalOpen,
    studentModalTab,
    closeStudentModal,
    language,
    classes,
    activeClassId,
    preferredGroup,
    setPreferredGroup,
    signInStudentWithGoogle,
    signUpStudentWithEmail,
    signInStudentWithEmail,
    sendStudentPasswordReset,
    signInStudentWithApple,
    createStudentProfile,
    unlockStudentProfile,
    navigate,
    route,
    appSettings,
  } = useApp();

  const [tab, setTab] = useState<'create' | 'unlock'>(studentModalTab);
  const [useLegacyPasscode, setUseLegacyPasscode] = useState(false);

  // Firebase Email & Password Sign-In
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Firebase Email & Password Sign-Up
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPass, setSignupPass] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [classId, setClassId] = useState(activeClassId || classes[3]?.classId || classes[0]?.classId || 'class-9');
  const [groupId, setGroupId] = useState<AcademicGroup>(preferredGroup || 'science');
  const [prefLang, setPrefLang] = useState<Language>(language);

  // Legacy Name + Password fields (preserved cleanly as fallback option)
  const [unlockName, setUnlockName] = useState('');
  const [unlockPass, setUnlockPass] = useState('');
  const [showUnlockPass, setShowUnlockPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [socialBusy, setSocialBusy] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [duplicateHit, setDuplicateHit] = useState(false);

  const isSeniorClass = classId === 'class-9' || classId === 'class-10';

  useEffect(() => {
    if (studentModalOpen) {
      setTab(studentModalTab);
      setPrefLang(language);
      if (activeClassId) setClassId(activeClassId);
      setGroupId(preferredGroup || 'science');
      setError(null);
      setInfoMsg(null);
      setDuplicateHit(false);
    }
  }, [studentModalOpen, studentModalTab, language, preferredGroup, activeClassId]);

  if (!studentModalOpen) return null;

  const handleSuccessRedirect = () => {
    closeStudentModal();
    setLoginPass('');
    setSignupPass('');
    setUnlockName('');
    setUnlockPass('');
    setFullName('');
    setDuplicateHit(false);
    setInfoMsg(null);
    if (route === '/login' || route === '/register' || route === '/forgot-password' || route === '/') {
      navigate('/dashboard');
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMsg(null);
    setDuplicateHit(false);
    setSocialBusy('google');
    try {
      setPreferredGroup(isSeniorClass ? groupId : null);
      await signInStudentWithGoogle({
        classId,
        preferredLanguage: prefLang,
      });
      handleSuccessRedirect();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSocialBusy(null);
    }
  };

  const handleAppleSignIn = async () => {
    setError(null);
    setInfoMsg(null);
    setDuplicateHit(false);
    setSocialBusy('apple');
    try {
      setPreferredGroup(isSeniorClass ? groupId : null);
      await signInStudentWithApple({
        classId,
        preferredLanguage: prefLang,
      });
      handleSuccessRedirect();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Apple Sign-In failed.');
    } finally {
      setSocialBusy(null);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setDuplicateHit(false);
    if (!loginEmail.trim() || !loginPass) {
      setError(
        language === 'bn'
          ? 'অনুগ্রহ করে আপনার ইমেইল এবং পাসওয়ার্ড উভয়ই লিখুন।'
          : 'Please enter both your Email and Password.'
      );
      return;
    }
    setLoading(true);
    try {
      await signInStudentWithEmail(loginEmail, loginPass);
      handleSuccessRedirect();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setDuplicateHit(false);
    if (fullName.trim().length < 2) {
      setError(
        language === 'bn'
          ? 'অনুগ্রহ করে কমপক্ষে ২ অক্ষরের পূর্ণ নাম লিখুন।'
          : 'Please enter your full name (at least 2 characters).'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim())) {
      setError(
        language === 'bn'
          ? 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (signupPass.length < 6) {
      setError(
        language === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }
    setLoading(true);
    try {
      setPreferredGroup(isSeniorClass ? groupId : null);
      await signUpStudentWithEmail({
        fullName,
        email: signupEmail,
        password: signupPass,
        classId,
        preferredLanguage: prefLang,
      });
      handleSuccessRedirect();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create student account.';
      setDuplicateHit(/already exists|ইতিমধ্যেই/i.test(msg));
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfoMsg(null);
    if (!loginEmail.trim()) {
      setError(
        language === 'bn'
          ? 'পাসওয়ার্ড রিসেট করতে প্রথমে উপরের ঘরে আপনার ইমেইল লিখুন।'
          : 'Enter your email address above first to receive a password reset link.'
      );
      return;
    }
    setLoading(true);
    try {
      await sendStudentPasswordReset(loginEmail);
      setInfoMsg(
        language === 'bn'
          ? 'আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। ইনবক্স বা স্প্যাম ফোল্ডার দেখুন।'
          : 'Password reset link sent to your email. Please check your inbox or spam folder.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleLegacyUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setDuplicateHit(false);
    if (!unlockName.trim() || !unlockPass.trim()) {
      setError(
        language === 'bn'
          ? 'অনুগ্রহ করে আপনার নাম এবং পাসওয়ার্ড উভয়ই লিখুন।'
          : 'Please enter both your Name and Password.'
      );
      return;
    }
    setLoading(true);
    try {
      await unlockStudentProfile(unlockName, unlockPass);
      handleSuccessRedirect();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : language === 'bn'
            ? 'এই নাম ও পাসওয়ার্ডে কোনো প্রোফাইল পাওয়া যায়নি।'
            : 'No student account found for this Name and Password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLegacyCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setDuplicateHit(false);
    if (fullName.trim().length < 2 || signupPass.trim().length < 4) {
      setError(
        language === 'bn'
          ? 'পূর্ণ নাম (কমপক্ষে ২ অক্ষর) এবং পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর) দিন।'
          : 'Please enter your full name (min 2 chars) and password (min 4 chars).'
      );
      return;
    }
    setLoading(true);
    try {
      setPreferredGroup(isSeniorClass ? groupId : null);
      await createStudentProfile({
        fullName,
        classId,
        preferredLanguage: prefLang,
        password: signupPass,
      });
      handleSuccessRedirect();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create student profile.';
      setDuplicateHit(/already exists|ইতিমধ্যেই/i.test(msg));
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-profile-modal-title"
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-[#070E24]/70 p-0 sm:items-center sm:p-4"
      onClick={closeStudentModal}
    >
      <div
        className="modal-panel-enter glass-surface relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 pb-safe shadow-2xl sm:rounded-3xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeStudentModal}
          aria-label="Close student profile popup"
          className="absolute right-4 top-4 rounded-xl p-2 text-[#64748B] hover:bg-[#E7F5FF] hover:text-[#172554] dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <img
            src={appSettings.branding.logoUrl || BRAND_LOGO_PATH}
            alt="ASA,LEARN logo"
            className={`h-16 w-auto object-contain ${getLogoContrastClass(appSettings.branding.logoUrl)}`}
          />
          <h2
            id="student-profile-modal-title"
            className="font-display mt-2.5 text-xl font-extrabold text-[#172033] dark:text-white"
          >
            {language === 'bn' ? 'শিক্ষার্থী অ্যাকাউন্ট' : 'Student Account'}
          </h2>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
            {language === 'bn'
              ? 'Google, Email বা Apple দিয়ে সাইন ইন করুন — সব ডিভাইসে আপনার অগ্রগতি সুরক্ষিত থাকবে'
              : 'Sign in with Google, Email, or Apple to save your classes and progress across devices'}
          </p>
        </div>

        {/* Mode Switch */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#E7F5FF]/80 p-1 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setTab('unlock');
              setError(null);
              setInfoMsg(null);
              setDuplicateHit(false);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'unlock'
                ? 'bg-[#172554] text-white shadow-xs dark:bg-[#BFE8FF] dark:text-[#172554]'
                : 'text-[#64748B] hover:text-[#172554] dark:text-slate-300'
            }`}
          >
            {language === 'bn' ? 'সাইন ইন' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError(null);
              setInfoMsg(null);
              setDuplicateHit(false);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'create'
                ? 'bg-[#172554] text-white shadow-xs dark:bg-[#BFE8FF] dark:text-[#172554]'
                : 'text-[#64748B] hover:text-[#172554] dark:text-slate-300'
            }`}
          >
            {language === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Sign Up'}
          </button>
        </div>

        {/* Free Firebase Social Auth Buttons */}
        {!useLegacyPasscode && (
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              disabled={loading || socialBusy !== null}
              onClick={() => void handleGoogleSignIn()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#172554]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#172033] shadow-xs transition hover:bg-[#F8FAFC] active:scale-[0.99] disabled:opacity-50 dark:border-white/15 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
            >
              <GoogleIcon className="h-4 w-4 shrink-0" />
              <span>
                {socialBusy === 'google'
                  ? language === 'bn'
                    ? 'Google সংযোগ হচ্ছে...'
                    : 'Connecting Google...'
                  : language === 'bn'
                    ? 'Google দিয়ে চালিয়ে যান'
                    : 'Continue with Google'}
              </span>
            </button>

            <button
              type="button"
              disabled={loading || socialBusy !== null}
              onClick={() => void handleAppleSignIn()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#172554]/15 bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1E293B] active:scale-[0.99] disabled:opacity-50 dark:border-white/15 dark:bg-white dark:text-[#0F172A] dark:hover:bg-slate-100"
            >
              <AppleIcon className="h-4 w-4 shrink-0" />
              <span>
                {socialBusy === 'apple'
                  ? language === 'bn'
                    ? 'Apple সংযোগ হচ্ছে...'
                    : 'Connecting Apple...'
                  : language === 'bn'
                    ? 'Apple দিয়ে চালিয়ে যান'
                    : 'Continue with Apple'}
              </span>
            </button>

            <div className="flex items-center gap-3 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              <div className="h-px flex-1 bg-[#172554]/10 dark:bg-white/10" />
              <span>{language === 'bn' ? 'অথবা ইমেইল ও পাসওয়ার্ড' : 'Or with email'}</span>
              <div className="h-px flex-1 bg-[#172554]/10 dark:bg-white/10" />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <span>{error}</span>
              {duplicateHit && tab === 'create' && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!useLegacyPasscode && signupEmail.trim()) {
                        setLoginEmail(signupEmail.trim());
                      } else if (useLegacyPasscode && fullName.trim()) {
                        setUnlockName(fullName.trim());
                      }
                      setTab('unlock');
                      setError(null);
                      setDuplicateHit(false);
                    }}
                    className="font-bold underline hover:opacity-80"
                  >
                    {language === 'bn' ? 'সাইন ইন ট্যাবে যান →' : 'Switch to Sign In →'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {infoMsg && (
          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{infoMsg}</span>
          </div>
        )}

        {!useLegacyPasscode ? (
          tab === 'create' ? (
            <form key="modal-tab-email-create" onSubmit={handleEmailSignUp} className="tab-panel-enter mt-3.5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                  {t(language, 'fullName')}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={language === 'bn' ? 'যেমন: তাসনিম রহমান' : 'e.g. Tasnim Rahman'}
                  className="mt-1 w-full rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2.5 text-base text-[#172033] focus:outline-none sm:text-sm dark:border-white/15 dark:bg-slate-900/85 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                  {language === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
                </label>
                <div className="mt-1 flex items-center rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2.5 dark:border-white/15 dark:bg-slate-900/85">
                  <Mail className="mr-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="w-full bg-transparent text-base text-[#172033] focus:outline-none sm:text-sm dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                    {t(language, 'selectClass')}
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#172554]/15 bg-white/95 px-3 py-2.5 text-base text-[#172033] focus:outline-none sm:text-sm dark:border-white/15 dark:bg-slate-900/85 dark:text-white"
                  >
                    {classes.map((c) => (
                      <option key={c.classId} value={c.classId}>
                        {language === 'bn' ? c.titleBn : c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                    {t(language, 'preferredLanguage')}
                  </label>
                  <div className="mt-1 grid grid-cols-2 gap-1.5">
                    {(['bn', 'en'] as Language[]).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setPrefLang(l)}
                        className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                          prefLang === l
                            ? 'border-[#172554] bg-[#172554] text-white dark:border-[#BFE8FF] dark:bg-[#BFE8FF] dark:text-[#172554]'
                            : 'border-[#172554]/15 bg-white/80 text-[#172033] dark:border-white/15 dark:bg-slate-800 dark:text-white'
                        }`}
                      >
                        {l === 'bn' ? 'বাংলা' : 'EN'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {isSeniorClass && (
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                    {language === 'bn' ? 'একাডেমিক বিভাগ (নবম–দশম)' : 'Academic Group (Class 9–10)'}
                  </label>
                  <div className="mt-1 grid grid-cols-3 gap-1.5">
                    {GROUP_OPTIONS.map((grp) => (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => setGroupId(grp.id)}
                        className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold transition ${
                          groupId === grp.id
                            ? 'border-[#172554] bg-[#172554] text-white dark:border-[#BFE8FF] dark:bg-[#BFE8FF] dark:text-[#172554]'
                            : 'border-[#172554]/15 bg-white text-[#172033] dark:border-white/15 dark:bg-slate-800 dark:text-white'
                        }`}
                      >
                        {language === 'bn' ? grp.titleBn : grp.titleEn.split(' / ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                  {t(language, 'password')}
                </label>
                <div className="mt-1 flex items-center rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2 dark:border-white/15 dark:bg-slate-900/85">
                  <KeyRound className="mr-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type={showSignupPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={signupPass}
                    onChange={(e) => setSignupPass(e.target.value)}
                    placeholder={language === 'bn' ? 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড' : 'Min 6 characters'}
                    className="w-full bg-transparent text-base text-[#172033] focus:outline-none sm:text-sm dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPass(!showSignupPass)}
                    className="flex min-h-[34px] min-w-[34px] items-center justify-center text-[#64748B]"
                  >
                    {showSignupPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || socialBusy !== null}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#172554] py-3 text-sm font-semibold text-white transition hover:bg-[#263B91] active:scale-[0.98] disabled:opacity-50 dark:bg-[#BFE8FF] dark:text-[#172554]"
              >
                <UserPlus className="h-4 w-4" />
                <span>
                  {loading
                    ? t(language, 'loading')
                    : language === 'bn'
                      ? 'ইমেইল দিয়ে অ্যাকাউন্ট তৈরি করুন'
                      : 'Create Student Account'}
                </span>
              </button>
            </form>
          ) : (
            <form key="modal-tab-email-unlock" onSubmit={handleEmailSignIn} className="tab-panel-enter mt-3.5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                  {language === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
                </label>
                <div className="mt-1 flex items-center rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2.5 dark:border-white/15 dark:bg-slate-900/85">
                  <Mail className="mr-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="w-full bg-transparent text-base text-[#172033] focus:outline-none sm:text-sm dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                    {t(language, 'password')}
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={loading}
                    className="text-[11px] font-semibold text-[#263B91] hover:underline dark:text-[#BFE8FF]"
                  >
                    {language === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                  </button>
                </div>
                <div className="mt-1 flex items-center rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2 dark:border-white/15 dark:bg-slate-900/85">
                  <KeyRound className="mr-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder={language === 'bn' ? 'আপনার পাসওয়ার্ড দিন' : 'Enter your password'}
                    className="w-full bg-transparent text-base text-[#172033] focus:outline-none sm:text-sm dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass(!showLoginPass)}
                    className="flex min-h-[34px] min-w-[34px] items-center justify-center text-[#64748B]"
                  >
                    {showLoginPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || socialBusy !== null}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#172554] py-3 text-sm font-semibold text-white transition hover:bg-[#263B91] active:scale-[0.98] disabled:opacity-50 dark:bg-[#BFE8FF] dark:text-[#172554]"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {loading
                    ? t(language, 'loading')
                    : language === 'bn'
                      ? 'সাইন ইন করুন'
                      : 'Sign In'}
                </span>
              </button>
            </form>
          )
        ) : tab === 'create' ? (
          <form key="modal-tab-legacy-create" onSubmit={handleLegacyCreate} className="tab-panel-enter mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                {t(language, 'fullName')}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={language === 'bn' ? 'যেমন: তাসনিম রহমান' : 'e.g. Tasnim Rahman'}
                className="mt-1.5 w-full rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2.5 text-base text-[#172033] focus:outline-none sm:text-sm dark:border-white/15 dark:bg-slate-900/85 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                  {t(language, 'selectClass')}
                </label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#172554]/15 bg-white/95 px-3 py-2.5 text-base text-[#172033] focus:outline-none sm:text-sm dark:border-white/15 dark:bg-slate-900/85 dark:text-white"
                >
                  {classes.map((c) => (
                    <option key={c.classId} value={c.classId}>
                      {language === 'bn' ? c.titleBn : c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                  {t(language, 'preferredLanguage')}
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {(['bn', 'en'] as Language[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setPrefLang(l)}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                        prefLang === l
                          ? 'border-[#172554] bg-[#172554] text-white dark:border-[#BFE8FF] dark:bg-[#BFE8FF] dark:text-[#172554]'
                          : 'border-[#172554]/15 bg-white/80 text-[#172033] dark:border-white/15 dark:bg-slate-800 dark:text-white'
                      }`}
                    >
                      {l === 'bn' ? 'বাংলা' : 'EN'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                {t(language, 'password')}
              </label>
              <div className="mt-1.5 flex items-center rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2 dark:border-white/15 dark:bg-slate-900/85">
                <KeyRound className="mr-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  type={showSignupPass ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={signupPass}
                  onChange={(e) => setSignupPass(e.target.value)}
                  placeholder={language === 'bn' ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড' : 'Min 4 characters'}
                  className="w-full bg-transparent text-base text-[#172033] focus:outline-none sm:text-sm dark:text-white"
                />
                <button type="button" onClick={() => setShowSignupPass(!showSignupPass)} className="p-1 text-[#64748B]">
                  {showSignupPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#172554] py-3 text-sm font-semibold text-white transition hover:bg-[#263B91] active:scale-[0.98] disabled:opacity-50 dark:bg-[#BFE8FF] dark:text-[#172554]"
            >
              <UserPlus className="h-4 w-4" />
              <span>{loading ? t(language, 'loading') : t(language, 'sendOtp')}</span>
            </button>
          </form>
        ) : (
          <form key="modal-tab-legacy-unlock" onSubmit={handleLegacyUnlock} className="tab-panel-enter mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                {t(language, 'fullName')}
              </label>
              <input
                type="text"
                required
                value={unlockName}
                onChange={(e) => setUnlockName(e.target.value)}
                placeholder={language === 'bn' ? 'যেমন: তাসনিম রহমান' : 'e.g. Tasnim Rahman'}
                className="mt-1.5 w-full rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2.5 text-base text-[#172033] focus:outline-none sm:text-sm dark:border-white/15 dark:bg-slate-900/85 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                {t(language, 'password')}
              </label>
              <div className="mt-1.5 flex items-center rounded-xl border border-[#172554]/15 bg-white/95 px-3.5 py-2 dark:border-white/15 dark:bg-slate-900/85">
                <KeyRound className="mr-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  type={showUnlockPass ? 'text' : 'password'}
                  required
                  value={unlockPass}
                  onChange={(e) => setUnlockPass(e.target.value)}
                  placeholder={language === 'bn' ? 'আপনার আগের পাসওয়ার্ড দিন' : 'Enter your saved password'}
                  className="w-full bg-transparent text-base text-[#172033] focus:outline-none sm:text-sm dark:text-white"
                />
                <button type="button" onClick={() => setShowUnlockPass(!showUnlockPass)} className="p-1 text-[#64748B]">
                  {showUnlockPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#172554] py-3 text-sm font-semibold text-white transition hover:bg-[#263B91] active:scale-[0.98] disabled:opacity-50 dark:bg-[#BFE8FF] dark:text-[#172554]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{loading ? t(language, 'loading') : t(language, 'verifyOtp')}</span>
            </button>
          </form>
        )}

        <div className="mt-4 border-t border-[#172554]/10 pt-3 text-center dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              setUseLegacyPasscode((prev) => !prev);
              setError(null);
              setInfoMsg(null);
              setDuplicateHit(false);
            }}
            className="text-[11px] font-medium text-[#64748B] hover:text-[#172554] hover:underline dark:text-slate-400 dark:hover:text-[#BFE8FF]"
          >
            {useLegacyPasscode
              ? language === 'bn'
                ? '← Google, Email ও Apple সাইন-ইনে ফিরে যান'
                : '← Back to Google, Email & Apple Sign-In'
              : language === 'bn'
                ? 'আগে নাম ও পাসওয়ার্ডে প্রোফাইল ছিল? এখানে ক্লিক করুন'
                : 'Use Name + Password profile instead'}
          </button>
        </div>
      </div>
    </div>
  );
};
