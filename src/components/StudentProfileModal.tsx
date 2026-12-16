import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { AnimatedPasswordInput } from './AnimatedPasswordInput';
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

export const StudentProfileModal: React.FC = () => {
  const {
    studentModalOpen,
    studentModalTab,
    closeStudentModal,
    language,
    classes,
    activeClassId,
    preferredGroup,
    onboardingPrefs,
    setPreferredGroup,
    signInStudentWithGoogle,
    createStudentProfile,
    unlockStudentProfile,
    navigate,
    route,
    appSettings,
  } = useApp();

  const [tab, setTab] = useState<'create' | 'unlock'>(studentModalTab);
  const [useLegacyPasscode, setUseLegacyPasscode] = useState(false);

  // Student preferences (used during first-time Google Sign-Up or legacy fallback)
  const [fullName, setFullName] = useState('');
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
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [duplicateHit, setDuplicateHit] = useState(false);

  const showError = (msg: string) => {
    setError(msg);
    setErrorSeq((n) => n + 1);
  };

  const isSeniorClass = classId === 'class-9' || classId === 'class-10';

  useEffect(() => {
    if (studentModalOpen) {
      setTab(studentModalTab);
      setPrefLang(language);
      if (activeClassId) setClassId(activeClassId);
      setGroupId(preferredGroup || 'science');
      const prefillName = onboardingPrefs?.fullName;
      if (prefillName) {
        setFullName((prev) => prev || prefillName);
      }
      setError(null);
      setDuplicateHit(false);
    }
  }, [studentModalOpen, studentModalTab, language, preferredGroup, activeClassId, onboardingPrefs?.fullName]);

  useEffect(() => {
    if (!studentModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeStudentModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [studentModalOpen, closeStudentModal]);

  if (!studentModalOpen) return null;

  const handleSuccessRedirect = () => {
    closeStudentModal();
    setSignupPass('');
    setUnlockName('');
    setUnlockPass('');
    setFullName('');
    setDuplicateHit(false);
    if (route === '/login' || route === '/register' || route === '/forgot-password' || route === '/') {
      navigate('/dashboard');
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setDuplicateHit(false);
    setGoogleBusy(true);
    try {
      const selectedGroup: AcademicGroup | null = isSeniorClass ? groupId : null;
      await signInStudentWithGoogle({
        classId,
        preferredLanguage: prefLang,
        preferredGroup: selectedGroup,
      });
      handleSuccessRedirect();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleLegacyUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDuplicateHit(false);
    if (!unlockName.trim() || !unlockPass.trim()) {
      showError(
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
      showError(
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
    setDuplicateHit(false);
    if (fullName.trim().length < 2 || signupPass.trim().length < 4) {
      showError(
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
      showError(msg);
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
              ? 'আপনার Google অ্যাকাউন্ট দিয়ে সাইন ইন বা নতুন অ্যাকাউন্ট খুলুন — সব ডিভাইসে আপনার অগ্রগতি সুরক্ষিত থাকবে'
              : 'Sign in or sign up with Google to save your classes and learning progress across devices'}
          </p>
        </div>

        {/* Animated Mode Switch */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#E7F5FF]/80 p-1 dark:bg-slate-800/80">
          {([
            { id: 'unlock', label: language === 'bn' ? 'সাইন ইন' : 'Sign In' },
            { id: 'create', label: language === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Sign Up' },
          ] as const).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setError(null);
                  setDuplicateHit(false);
                }}
                className={`relative rounded-xl py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'text-white dark:text-[#172554]'
                    : 'text-[#64748B] hover:text-[#172554] dark:text-slate-300'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="student-modal-tab-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-[#172554] shadow-xs dark:bg-[#BFE8FF]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div
            key={`modal-err-${errorSeq}`}
            className="error-shake mt-3.5 flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <span>{error}</span>
              {duplicateHit && tab === 'create' && useLegacyPasscode && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      if (fullName.trim()) {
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
              {!useLegacyPasscode &&
                /Authorized domains|Firebase Console|অনুমোদিত নয়|চালু করা হয়নি|সক্রিয় করা হয়নি|পপআপ|popup|not authorized|not enabled/i.test(
                  error
                ) && (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setUseLegacyPasscode(true);
                        setError(null);
                        setDuplicateHit(false);
                      }}
                      className="font-bold underline hover:opacity-80"
                    >
                      {language === 'bn'
                        ? 'এখনই নাম ও পাসওয়ার্ড দিয়ে চালিয়ে যান →'
                        : 'Continue with Name + Password instead →'}
                    </button>
                  </div>
                )}
            </div>
          </div>
        )}

        {!useLegacyPasscode ? (
          tab === 'create' ? (
            <div key="modal-tab-google-create" className="tab-panel-enter mt-4 space-y-3.5">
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

              <button
                type="button"
                disabled={loading || googleBusy}
                onClick={() => void handleGoogleSignIn()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#172554]/15 bg-white px-4 py-3 text-sm font-semibold text-[#172033] shadow-sm transition hover:bg-[#F8FAFC] active:scale-[0.99] disabled:opacity-50 dark:border-white/15 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                <GoogleIcon className="h-5 w-5 shrink-0" />
                <span>
                  {googleBusy
                    ? language === 'bn'
                      ? 'Google সংযোগ হচ্ছে...'
                      : 'Connecting Google...'
                    : language === 'bn'
                      ? 'Google দিয়ে নতুন অ্যাকাউন্ট খুলুন'
                      : 'Sign Up with Google'}
                </span>
              </button>

              <p className="text-center text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                {language === 'bn'
                  ? 'আপনার Google নাম, ইমেইল ও প্রোফাইল ছবি স্বয়ংক্রিয়ভাবে যুক্ত হবে। আগে অ্যাকাউন্ট থাকলে ডুপ্লিকেট ছাড়াই পুরনো তথ্য ফিরে আসবে।'
                  : 'Your Google name, email, and profile photo sync automatically. Existing Google students restore their saved profile without duplicates.'}
              </p>
            </div>
          ) : (
            <div key="modal-tab-google-unlock" className="tab-panel-enter mt-4 space-y-4">
              <div className="rounded-2xl border border-[#172554]/10 bg-[#E7F5FF]/55 p-3.5 text-left text-xs text-[#172554] dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-200">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#263B91] dark:text-[#BFE8FF]" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {language === 'bn'
                        ? 'এক ক্লিকে নিরাপদ Google সাইন ইন'
                        : 'One-tap secure Google Sign-In'}
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#475569] dark:text-slate-300">
                      {language === 'bn'
                        ? 'আগের Google অ্যাকাউন্ট দিয়ে সাইন ইন করলে আপনার ক্লাস, বিভাগ, বুকমার্ক, নোট ও পাঠ অগ্রগতি স্বয়ংক্রিয়ভাবে ফিরে আসবে।'
                        : 'Signing back in with your Google account restores your saved class, stream, bookmarks, notes, and learning progress automatically.'}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={loading || googleBusy}
                onClick={() => void handleGoogleSignIn()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#172554]/15 bg-white px-4 py-3 text-sm font-semibold text-[#172033] shadow-sm transition hover:bg-[#F8FAFC] active:scale-[0.99] disabled:opacity-50 dark:border-white/15 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                <GoogleIcon className="h-5 w-5 shrink-0" />
                <span>
                  {googleBusy
                    ? language === 'bn'
                      ? 'Google সংযোগ হচ্ছে...'
                      : 'Connecting Google...'
                    : language === 'bn'
                      ? 'Google দিয়ে সাইন ইন করুন'
                      : 'Continue with Google'}
                </span>
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {language === 'bn'
                    ? 'নতুন ও পুরনো উভয় শিক্ষার্থীর জন্য বিনামূল্যে সক্রিয়'
                    : 'Free Firebase sync for both new and returning students'}
                </span>
              </div>
            </div>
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
              <AnimatedPasswordInput
                value={signupPass}
                onChange={setSignupPass}
                showPassword={showSignupPass}
                onToggleShow={() => setShowSignupPass((s) => !s)}
                minLength={4}
                autoComplete="new-password"
                placeholder={language === 'bn' ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড' : 'Min 4 characters'}
                language={language}
                showStrength
                hasError={Boolean(error)}
              />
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
              <AnimatedPasswordInput
                value={unlockPass}
                onChange={setUnlockPass}
                showPassword={showUnlockPass}
                onToggleShow={() => setShowUnlockPass((s) => !s)}
                autoComplete="current-password"
                placeholder={language === 'bn' ? 'আপনার আগের পাসওয়ার্ড দিন' : 'Enter your saved password'}
                language={language}
                hasError={Boolean(error)}
              />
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
              setDuplicateHit(false);
            }}
            className="text-[11px] font-medium text-[#64748B] hover:text-[#172554] hover:underline dark:text-slate-400 dark:hover:text-[#BFE8FF]"
          >
            {useLegacyPasscode
              ? language === 'bn'
                ? '← Google সাইন-ইনে ফিরে যান'
                : '← Back to Google Sign-In'
              : language === 'bn'
                ? 'আগে নাম ও পাসওয়ার্ডে প্রোফাইল ছিল? এখানে ক্লিক করুন'
                : 'Use Name + Password profile instead'}
          </button>
        </div>
      </div>
    </div>
  );
};
