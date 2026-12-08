import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Bot, ChevronRight, FileText, Grid2X2, Home, RefreshCw, User, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';

export const MobileBottomNav: React.FC = () => {
  const {
    route,
    navigate,
    language,
    categories,
    classes,
    subjects,
    activeClassId,
    activeClass,
    preferredGroup,
    userProfile,
    aiDrawerOpen,
    openAiWithLesson,
    openOnboardingModal,
    openStudentModal,
  } = useApp();

  const [sheetOpen, setSheetOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const handleNav = (path: string) => {
    setSheetOpen(false);
    navigate(path);
  };

  const isSeniorActive = activeClassId === 'class-9' || activeClassId === 'class-10';
  const scopedClassSubjects = useMemo(() => {
    if (!activeClassId) return [];
    const base = subjects.filter((s) => s.classId === activeClassId);
    if (!isSeniorActive || !preferredGroup) return base.slice(0, 6);
    return base
      .filter((s) => {
        const groups = s.groups && s.groups.length > 0 ? s.groups : ['common'];
        return groups.includes('common') || groups.includes(preferredGroup);
      })
      .slice(0, 6);
  }, [subjects, activeClassId, isSeniorActive, preferredGroup]);

  const isHomeActive = (route === '/' || route === '') && !sheetOpen && !aiDrawerOpen;
  const isClassesActive =
    (route.startsWith('/classes') || route.startsWith('/lesson/') || sheetOpen) && !aiDrawerOpen;
  const isNotesActive =
    route.startsWith('/dashboard') && route.includes('tab=notes') && !sheetOpen && !aiDrawerOpen;
  const isDashActive =
    (route === '/dashboard' || route === '/login' || route === '/register') &&
    !isNotesActive &&
    !sheetOpen &&
    !aiDrawerOpen;
  const isTutorActive = aiDrawerOpen;

  const activeIndex = isTutorActive
    ? 2
    : isClassesActive
      ? 1
      : isNotesActive
        ? 3
        : isDashActive
          ? 4
          : isHomeActive
            ? 0
            : 2;

  const navItems = [
    {
      key: 'home',
      label: t(language, 'navHome'),
      icon: Home,
      isActive: activeIndex === 0,
      ariaCurrent: isHomeActive ? ('page' as const) : undefined,
      onClick: () => handleNav('/'),
    },
    {
      key: 'classes',
      label: activeClass ? (language === 'bn' ? 'বিষয়' : 'Learn') : language === 'bn' ? 'শ্রেণি' : 'Classes',
      icon: Grid2X2,
      isActive: activeIndex === 1,
      ariaCurrent: isClassesActive ? ('page' as const) : undefined,
      onClick: () => setSheetOpen(true),
    },
    {
      key: 'tutor',
      label: language === 'bn' ? 'টিউটর' : 'AI Tutor',
      icon: Bot,
      isActive: activeIndex === 2,
      ariaCurrent: undefined,
      ariaLabel: language === 'bn' ? 'এআই টিউটর' : 'AI Tutor',
      onClick: () => {
        setSheetOpen(false);
        openAiWithLesson(null);
      },
    },
    {
      key: 'notes',
      label: language === 'bn' ? 'নোটস' : 'Notes',
      icon: FileText,
      isActive: activeIndex === 3,
      ariaCurrent: isNotesActive ? ('page' as const) : undefined,
      onClick: () => handleNav('/dashboard?tab=notes'),
    },
    {
      key: 'profile',
      label: language === 'bn' ? 'প্রোফাইল' : 'Profile',
      icon: User,
      isActive: activeIndex === 4,
      ariaCurrent: isDashActive ? ('page' as const) : undefined,
      onClick: () => {
        setSheetOpen(false);
        if (userProfile) handleNav('/dashboard');
        else openStudentModal('unlock');
      },
    },
  ];

  return (
    <>
      {/* Mobile Class & Track Quick Sheet (Crisp, Zero Blur) */}
      {sheetOpen && (
        <div
          className="modal-backdrop-enter fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/55 md:hidden"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="modal-panel-enter max-h-[82dvh] overflow-y-auto rounded-t-3xl border-t border-[#172554]/12 bg-[#F5F9FF] p-5 pb-8 pb-safe shadow-2xl dark:border-white/15 dark:bg-[#0A1128]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-base font-bold text-[#172033] dark:text-white">
                {activeClass
                  ? language === 'bn'
                    ? `${activeClass.titleBn} · বিষয়সমূহ`
                    : `${activeClass.title} · Subjects`
                  : language === 'bn'
                    ? 'শ্রেণি ও বিষয়সমূহ'
                    : 'Classes & Subjects'}
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#64748B] transition hover:bg-slate-200/60 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeClass ? (
              <>
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#172554]/12 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-[#0F1736]">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
                      {language === 'bn' ? 'নির্বাচিত শ্রেণি' : 'Active Class'}
                    </p>
                    <p className="font-display text-sm font-extrabold text-[#172033] dark:text-white">
                      {language === 'bn' ? activeClass.titleBn : activeClass.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      openOnboardingModal();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#E7F5FF] px-3 py-1.5 text-xs font-bold text-[#172554] transition active:scale-95 dark:bg-slate-800 dark:text-[#BFE8FF]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{language === 'bn' ? 'পরিবর্তন' : 'Change'}</span>
                  </button>
                </div>

                <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
                  {language === 'bn' ? 'আপনার শ্রেণির বিষয়' : 'Subjects in Your Class'}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {scopedClassSubjects.map((subj) => (
                    <button
                      key={subj.subjectId}
                      type="button"
                      onClick={() => handleNav(`/classes/${activeClass.classId}/${subj.subjectId}`)}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[#172554]/10 bg-white px-3 py-2 text-left text-xs font-semibold text-[#172033] transition active:scale-95 dark:border-white/10 dark:bg-[#0F1736] dark:text-white"
                    >
                      <span className="truncate">{language === 'bn' ? subj.titleBn : subj.title}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#263B91] dark:text-[#BFE8FF]" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleNav(
                      `/classes/${activeClass.classId}${isSeniorActive && preferredGroup ? `?group=${preferredGroup}` : ''}`
                    )
                  }
                  className="mt-2 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#172554] py-2 text-xs font-bold text-white transition active:scale-[0.99] dark:bg-[#BFE8FF] dark:text-[#172554]"
                >
                  {language === 'bn'
                    ? `${activeClass.titleBn}-এর সব বিষয় দেখুন →`
                    : `Browse All ${activeClass.title} Subjects →`}
                </button>
              </>
            ) : (
              <>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
                  {t(language, 'navClasses')}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {classes.map((cls) => (
                    <button
                      key={cls.classId}
                      type="button"
                      onClick={() => handleNav(`/classes/${cls.classId}`)}
                      className="min-h-[44px] rounded-xl border border-[#172554]/10 bg-white py-2.5 text-center text-xs font-semibold text-[#172033] transition active:scale-95 dark:border-white/10 dark:bg-[#0F1736] dark:text-white"
                    >
                      {language === 'bn' ? cls.titleBn : cls.title}
                    </button>
                  ))}
                </div>
              </>
            )}

            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
              {language === 'bn' ? 'শিক্ষণ ক্যাটাগরি' : 'Learning Tracks'}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() =>
                    handleNav(
                      activeClassId
                        ? `/classes/${activeClassId}?cat=${encodeURIComponent(cat.categoryId)}`
                        : `/classes?cat=${encodeURIComponent(cat.categoryId)}`
                    )
                  }
                  className="flex min-h-[44px] items-center justify-between rounded-2xl border border-[#172554]/10 bg-white px-4 py-3 text-left text-xs font-semibold text-[#172033] transition active:scale-[0.99] dark:border-white/10 dark:bg-[#0F1736] dark:text-white"
                >
                  <span>{language === 'bn' ? cat.titleBn : cat.title}</span>
                  <span className="text-[11px] text-[#64748B] dark:text-slate-400">→</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Curved Bottom Navigation Bar — Mobile Only (Smooth Sliding Circular Indicator) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="pointer-events-none fixed inset-x-3 bottom-2.5 z-40 mb-[env(safe-area-inset-bottom,0px)] md:hidden"
      >
        <div className="pointer-events-auto relative mx-auto max-w-md rounded-[26px] border border-[#172554]/10 bg-white px-1.5 py-1.5 shadow-[0_10px_28px_rgba(23,37,84,0.14)] dark:border-[#BFE8FF]/16 dark:bg-[#0F1736] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          <div className="relative">
            {/* Sliding Circular Indicator + Smooth Curved Arch Track */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
              <motion.div
                initial={false}
                animate={{ x: `${activeIndex * 100}%` }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 400, damping: 32, mass: 0.8 }
                }
                className="relative flex h-full w-1/5 flex-col items-center will-change-transform"
              >
                <div className="pointer-events-none absolute -top-[21px] h-6 w-[66px] rounded-t-full border-t border-x border-[#172554]/10 bg-white transition-colors duration-200 dark:border-[#BFE8FF]/16 dark:bg-[#0F1736]" />
                <div className="pointer-events-none absolute -top-[8px] h-5 w-[76px] bg-white transition-colors duration-200 dark:bg-[#0F1736]" />
                <div
                  className={`pointer-events-none absolute -top-[18px] h-[46px] w-[46px] rounded-full border-4 transition-colors duration-300 ${
                    activeIndex === 2 && aiDrawerOpen
                      ? 'border-[#BFE8FF] bg-[#263B91] shadow-[0_10px_24px_rgba(38,59,145,0.4)] dark:border-white dark:bg-[#E7F5FF]'
                      : 'border-white bg-[#172554] shadow-[0_8px_20px_rgba(23,37,84,0.34)] dark:border-[#0F1736] dark:bg-[#BFE8FF] dark:shadow-[0_8px_22px_rgba(191,232,255,0.28)]'
                  }`}
                />
              </motion.div>
            </div>

            <div className="relative z-10 grid grid-cols-5 items-end">
              {navItems.map((item) => {
                const IconComp = item.icon;
                const isTutorHighlight = item.key === 'tutor' && item.isActive && aiDrawerOpen;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    aria-current={item.ariaCurrent}
                    aria-label={item.ariaLabel}
                    className="group relative flex h-[54px] flex-col items-center justify-end rounded-2xl pb-1 transition-colors duration-200 active:scale-95"
                  >
                    <span className="pointer-events-none absolute top-[8px] left-1/2 -translate-x-1/2">
                      <span
                        className={`flex h-6 w-6 items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          item.isActive
                            ? isTutorHighlight
                              ? '-translate-y-[15px] scale-110 opacity-100 text-white dark:text-[#172554]'
                              : '-translate-y-[15px] scale-110 opacity-100 text-white dark:text-[#172554]'
                            : 'translate-y-0 scale-100 opacity-85 text-[#64748B] group-hover:opacity-100 dark:text-slate-400'
                        }`}
                      >
                        <IconComp className="h-[19px] w-[19px]" />
                      </span>
                    </span>
                    <span
                      className={`text-[10px] leading-tight transition-all duration-200 ${
                        item.isActive
                          ? 'font-extrabold text-[#172554] opacity-100 dark:text-[#BFE8FF]'
                          : 'font-semibold text-[#64748B] opacity-85 dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </nav>
    </>
  );
};
