import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderOpen,
  Layers,
  Megaphone,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { type AcademicGroup, useApp } from '../context/AppContext';
import { ScrollReveal } from '../components/ScrollReveal';
import { t } from '../i18n/translations';
import { getClassMeta, getSubjectVisual, GROUP_OPTIONS } from '../lib/subjectIcons';
import {
  extractYouTubeId,
  HERO_BANNER_VIDEO_PATH,
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
  HERO_WORKSPACE_IMAGE,
} from '../lib/utils';
import type { Announcement, SubjectGroup } from '../types';

export const LandingPage: React.FC = () => {
  const {
    language,
    userProfile,
    activeClassId,
    activeClass,
    preferredGroup,
    onboardingPrefs,
    openOnboardingModal,
    appSettings,
    categories,
    classes,
    subjects,
    chapters,
    topics,
    lessons,
    announcements,
    navigate,
    openAiWithLesson,
    openStudentModal,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [showClassPopup, setShowClassPopup] = useState(false);
  const [popupClassId, setPopupClassId] = useState<string | null>(null);
  const [popupFilter, setPopupFilter] = useState<'all' | 'compulsory' | 'optional' | Exclude<SubjectGroup, 'common'>>('all');
  const [dedicatedFilter, setDedicatedFilter] = useState<'all' | 'compulsory' | 'optional' | Exclude<SubjectGroup, 'common'>>('all');
  const [dismissedNoticeIds, setDismissedNoticeIds] = useState<string[]>([]);
  const [expandedVideoNoticeId, setExpandedVideoNoticeId] = useState<string | null>(null);
  const [infoNoticeIndex, setInfoNoticeIndex] = useState(0);

  const closePopup = () => {
    setShowClassPopup(false);
    setPopupClassId(null);
    setPopupFilter('all');
  };

  const openPopup = () => {
    setPopupClassId(activeClassId || null);
    setPopupFilter('all');
    setShowClassPopup(true);
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; title: string; subtitle: string; path: string }> = [];

    const visibleClasses = activeClassId ? classes.filter((c) => c.classId === activeClassId) : classes;
    const visibleSubjects = activeClassId ? subjects.filter((s) => s.classId === activeClassId) : subjects;
    const visibleChapters = activeClassId ? chapters.filter((ch) => ch.classId === activeClassId) : chapters;
    const visibleTopics = activeClassId ? topics.filter((tp) => tp.classId === activeClassId) : topics;
    const visibleLessons = activeClassId ? lessons.filter((l) => l.classId === activeClassId) : lessons;

    for (const c of visibleClasses) {
      if (c.title.toLowerCase().includes(q) || c.titleBn.toLowerCase().includes(q)) {
        results.push({
          id: c.classId,
          title: language === 'bn' ? c.titleBn : c.title,
          subtitle: language === 'bn' ? 'শ্রেণি' : 'Class',
          path: `/classes/${c.classId}`,
        });
      }
    }
    for (const s of visibleSubjects) {
      if (s.title.toLowerCase().includes(q) || s.titleBn.toLowerCase().includes(q)) {
        const cls = classes.find((c) => c.classId === s.classId);
        results.push({
          id: s.subjectId,
          title: language === 'bn' ? s.titleBn : s.title,
          subtitle: cls ? (language === 'bn' ? cls.titleBn : cls.title) : s.classId,
          path: `/classes/${s.classId}/${s.subjectId}`,
        });
      }
    }
    for (const tp of visibleTopics) {
      if (tp.title.toLowerCase().includes(q) || tp.titleBn.toLowerCase().includes(q)) {
        const subj = subjects.find((s) => s.subjectId === tp.subjectId);
        results.push({
          id: tp.topicId,
          title: language === 'bn' ? tp.titleBn : tp.title,
          subtitle: subj ? (language === 'bn' ? subj.titleBn : subj.title) : language === 'bn' ? 'বিভাগ/টপিক' : 'Section',
          path: `/classes/${tp.classId}/${tp.subjectId}?section=${encodeURIComponent(tp.topicId)}`,
        });
      }
    }
    for (const ch of visibleChapters) {
      if (ch.title.toLowerCase().includes(q) || ch.titleBn.toLowerCase().includes(q)) {
        results.push({
          id: ch.chapterId,
          title: language === 'bn' ? ch.titleBn : ch.title,
          subtitle: language === 'bn' ? 'অধ্যায়' : 'Chapter',
          path: `/classes/${ch.classId}/${ch.subjectId}?section=${encodeURIComponent(ch.chapterId)}`,
        });
      }
    }
    for (const l of visibleLessons) {
      if (l.title.toLowerCase().includes(q) || l.titleBn.toLowerCase().includes(q)) {
        results.push({
          id: l.lessonId,
          title: language === 'bn' ? l.titleBn : l.title,
          subtitle: l.category === 'one_shot' ? (language === 'bn' ? 'ওয়ান-শট' : 'One-Shot') : (language === 'bn' ? 'বেসিক থেকে প্রো' : 'Basic to Pro'),
          path: `/lesson/${l.lessonId}`,
        });
      }
    }
    return results.slice(0, 7);
  }, [searchQuery, activeClassId, classes, subjects, chapters, topics, lessons, language]);

  const toTime = (val: unknown): number => {
    if (!val) return 0;
    if (typeof val === 'string' || typeof val === 'number') return new Date(val).getTime() || 0;
    if (
      typeof val === 'object' &&
      val !== null &&
      'toDate' in val &&
      typeof (val as { toDate: () => Date }).toDate === 'function'
    ) {
      return (val as { toDate: () => Date }).toDate().getTime() || 0;
    }
    if (typeof val === 'object' && val !== null && 'seconds' in val) {
      return ((val as { seconds: number }).seconds || 0) * 1000;
    }
    if (typeof val === 'object' && val !== null && '_seconds' in val) {
      return ((val as { _seconds: number })._seconds || 0) * 1000;
    }
    return 0;
  };

  const scopedLessons = useMemo(() => {
    return activeClassId ? lessons.filter((l) => l.classId === activeClassId) : lessons;
  }, [lessons, activeClassId]);

  const featuredLessons = useMemo(() => {
    const pool = [...scopedLessons];
    pool.sort((a, b) => {
      const timeDiff = toTime(b.updatedAt || b.createdAt) - toTime(a.updatedAt || a.createdAt);
      if (timeDiff !== 0) return timeDiff;
      const featuredDiff = (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      if (featuredDiff !== 0) return featuredDiff;
      return Number(a.order || 0) - Number(b.order || 0);
    });
    return pool;
  }, [scopedLessons]);

  const popupSubjects = useMemo(() => {
    if (!popupClassId) return [];
    const base = subjects.filter((s) => s.classId === popupClassId);
    if (popupFilter === 'all') return base;
    if (popupFilter === 'compulsory') return base.filter((s) => !s.isOptional);
    if (popupFilter === 'optional') return base.filter((s) => Boolean(s.isOptional));
    return base.filter((s) => {
      const groups = s.groups && s.groups.length > 0 ? s.groups : ['common'];
      return groups.includes('common') || groups.includes(popupFilter);
    });
  }, [subjects, popupClassId, popupFilter]);

  const isPopupSenior = popupClassId === 'class-9' || popupClassId === 'class-10';
  const popupClassObj = classes.find((c) => c.classId === popupClassId);

  const getCategoryIcon = (iconName?: string) => {
    if (iconName === 'zap') return Zap;
    if (iconName === 'book') return BookOpen;
    return Layers;
  };

  const publishedNotices = useMemo(() => {
    const levelWeight = (lvl?: Announcement['noticeLevel']) =>
      lvl === 'emergency' ? 3 : lvl === 'warning' ? 2 : 1;

    return announcements
      .filter((a) => {
        if (a.published === false || dismissedNoticeIds.includes(a.announcementId)) return false;
        if (!activeClassId) return true;
        return (
          a.targetClasses.length === 0 ||
          a.targetClasses.includes('all') ||
          a.targetClasses.includes(activeClassId)
        );
      })
      .sort((a, b) => {
        const wDiff = levelWeight(b.noticeLevel) - levelWeight(a.noticeLevel);
        if (wDiff !== 0) return wDiff;
        return toTime(b.createdAt) - toTime(a.createdAt);
      });
  }, [announcements, dismissedNoticeIds, activeClassId]);

  const priorityNotices = useMemo(
    () =>
      publishedNotices.filter(
        (a) =>
          a.noticeLevel === 'emergency' ||
          a.noticeLevel === 'warning' ||
          Boolean(a.imageUrl?.trim()) ||
          Boolean(a.videoUrl?.trim())
      ),
    [publishedNotices]
  );

  const standardNotices = useMemo(
    () =>
      publishedNotices.filter(
        (a) =>
          a.noticeLevel !== 'emergency' &&
          a.noticeLevel !== 'warning' &&
          !a.imageUrl?.trim() &&
          !a.videoUrl?.trim()
      ),
    [publishedNotices]
  );

  const activeInfoNotice =
    standardNotices.length > 0 ? standardNotices[infoNoticeIndex % standardNotices.length] : null;

  const activeStudentName = userProfile?.fullName || onboardingPrefs?.fullName || '';
  const activeStudentClassId = activeClassId || '';
  const activeClassObj = activeClass;
  const isActiveSenior = activeStudentClassId === 'class-9' || activeStudentClassId === 'class-10';
  const activeGroup: AcademicGroup | null = isActiveSenior
    ? preferredGroup || onboardingPrefs?.preferredGroup || null
    : null;
  const activeGroupMeta = activeGroup ? GROUP_OPTIONS.find((g) => g.id === activeGroup) : undefined;

  useEffect(() => {
    if (isActiveSenior && activeGroup) {
      setDedicatedFilter(activeGroup);
    } else {
      setDedicatedFilter('all');
    }
  }, [activeStudentClassId, isActiveSenior, activeGroup]);

  const dedicatedSubjects = useMemo(() => {
    if (!activeStudentClassId) return [];
    const base = subjects.filter((s) => s.classId === activeStudentClassId);
    if (dedicatedFilter === 'all') return base;
    if (dedicatedFilter === 'compulsory') return base.filter((s) => !s.isOptional);
    if (dedicatedFilter === 'optional') return base.filter((s) => Boolean(s.isOptional));
    return base.filter((s) => {
      const groups = s.groups && s.groups.length > 0 ? s.groups : ['common'];
      return groups.includes('common') || groups.includes(dedicatedFilter);
    });
  }, [subjects, activeStudentClassId, dedicatedFilter]);

  const heroQuickLinks = useMemo(() => {
    const targetTopics = activeStudentClassId
      ? topics.filter((tp) => tp.classId === activeStudentClassId)
      : topics;
    const topicShortcuts = targetTopics.slice(0, 3).map((tp) => {
      const subj = subjects.find((s) => s.subjectId === tp.subjectId);
      return {
        id: `sec-${tp.topicId}`,
        label: language === 'bn'
          ? `${subj?.titleBn ? `${subj.titleBn} · ` : ''}${tp.titleBn}`
          : `${subj?.title ? `${subj.title} · ` : ''}${tp.title}`,
        badge: language === 'bn' ? 'বিভাগ' : 'Section',
        path: `/classes/${tp.classId}/${tp.subjectId}?section=${encodeURIComponent(tp.topicId)}`,
      };
    });
    const lessonShortcuts = featuredLessons.slice(0, 2).map((les) => ({
      id: `les-${les.lessonId}`,
      label: language === 'bn' ? les.titleBn || les.title : les.title,
      badge: language === 'bn' ? 'ক্লাস' : 'Class',
      path: `/lesson/${les.lessonId}`,
    }));
    return [...topicShortcuts, ...lessonShortcuts].slice(0, 4);
  }, [activeStudentClassId, topics, subjects, featuredLessons, language]);

  const prefersReducedMotion = useReducedMotion();
  const heroSectionRef = useRef<HTMLElement>(null);
  const spotlightCardRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress: rawHeroProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroProgress = useSpring(rawHeroProgress, {
    stiffness: 180,
    damping: 28,
    mass: 0.25,
  });

  const heroVideoOpacity = useTransform(heroProgress, [0, 0.85, 1], [1, 0.45, 0.18]);
  const heroScrimExtraOpacity = useTransform(heroProgress, [0, 1], [0, 0.65]);
  const heroHeadingY = useTransform(heroProgress, [0, 1], [0, -56]);
  const heroHeadingScale = useTransform(heroProgress, [0, 1], [1, 0.84]);
  const heroHeadingOpacity = useTransform(heroProgress, [0, 0.72, 1], [1, 0.25, 0]);
  const heroCueY = useTransform(heroProgress, [0, 0.55], [0, -24]);
  const heroCueScale = useTransform(heroProgress, [0, 0.55], [1, 0.9]);
  const heroCueOpacity = useTransform(heroProgress, [0, 0.45], [1, 0]);

  const { scrollYProgress: spotlightScroll } = useScroll({
    target: spotlightCardRef,
    offset: ['start end', 'end start'],
  });
  const spotlightImageY = useTransform(spotlightScroll, [0, 1], [-14, 14]);

  const scrollToMainSections = () => {
    document.getElementById('landing-main-sections')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      {/* 1. Full-Screen Video Hero Opening with Stable Background Video & Scroll-Driven Scale/Fade Content */}
      <section
        ref={heroSectionRef}
        aria-label={language === 'bn' ? 'স্বাগতম পরিচিতি' : 'Welcome Hero'}
        className="relative z-0 flex h-[calc(100svh-52px)] min-h-[520px] w-full flex-col justify-between bg-transparent sm:h-[calc(100svh-60px)] md:min-h-[560px]"
      >
        {/* Fixed Full-Viewport Video Wrapper Set Exclusively Behind Hero */}
        <motion.div
          aria-hidden="true"
          style={prefersReducedMotion ? undefined : { opacity: heroVideoOpacity }}
          className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#0A192F] dark:bg-[#070E24]"
        >
          <video
            src={HERO_BANNER_VIDEO_PATH}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            className="h-full w-full object-cover object-center"
          />
        </motion.div>

        {/* Balanced Dark-Navy Contrast Scrim Keeping Glowing Wave Lines Vivid & Text Razor-Sharp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-[#0A192F]/45 via-[#0F2544]/35 to-[#0A192F]/70 dark:from-[#070E24]/55 dark:via-[#0A192F]/45 dark:to-[#070E24]/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,rgba(10,25,47,0.62)_0%,rgba(15,37,68,0.22)_58%,transparent_100%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(7,14,36,0.72)_0%,rgba(10,25,47,0.32)_58%,transparent_100%)]"
        />
        <motion.div
          aria-hidden="true"
          style={prefersReducedMotion ? undefined : { opacity: heroScrimExtraOpacity }}
          className="pointer-events-none absolute inset-0 z-0 bg-[#0A192F] opacity-0 dark:bg-[#070E24]"
        />

        {/* Centered Welcome Heading with Day (#F8FAFC + #0A192F/#0F2544) & Night (Navy + #BFE8FF) Adaptive Palette */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  y: heroHeadingY,
                  scale: heroHeadingScale,
                  opacity: heroHeadingOpacity,
                }
          }
          className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-5 pt-6 pb-4 text-center will-change-transform sm:px-8 lg:px-12"
        >
          <h1 className="font-display text-3xl font-extrabold leading-[1.2] tracking-tight text-[#F8FAFC] [text-shadow:0_2px_20px_rgba(10,25,47,0.95),0_1px_4px_rgba(15,37,68,0.9)] sm:text-5xl lg:text-[3.35rem] dark:text-[#BFE8FF] dark:[text-shadow:0_2px_22px_rgba(23,37,84,0.98),0_0_32px_rgba(38,59,145,0.55)] text-balance">
            <span className="mb-2.5 block font-sans text-xs font-bold tracking-[0.2em] uppercase text-[#F8FAFC]/90 dark:text-[#BFE8FF]/90 sm:text-sm">
              ASA LEARN · আশা লার্ন
            </span>
            {language === 'bn'
              ? 'স্বাগতম! শিক্ষার্থী, অভিভাবক ও বন্ধুদের জানাই আন্তরিক শুভেচ্ছা'
              : 'Welcome! Warm Greetings to Students, Guardians & Friends'}
          </h1>
          <div
            aria-hidden="true"
            className="mt-5 h-[2px] w-24 rounded-full bg-gradient-to-r from-[#0F2544]/30 via-[#F8FAFC]/85 to-[#0F2544]/30 dark:from-[#172554]/40 dark:via-[#BFE8FF]/85 dark:to-[#172554]/40"
          />
        </motion.div>

        {/* Lightweight Bottom Scroll Indicator (Cleared Above Mobile Bottom Nav) */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  y: heroCueY,
                  scale: heroCueScale,
                  opacity: heroCueOpacity,
                }
          }
          className="relative z-10 flex shrink-0 justify-center px-4 pb-24 will-change-transform md:pb-8"
        >
          <button
            type="button"
            onClick={scrollToMainSections}
            className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#F8FAFC]/25 bg-[#0F2544]/85 px-4 py-2 text-xs font-semibold text-[#F8FAFC] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F8FAFC]/45 hover:bg-[#0A192F] active:scale-[0.98] dark:border-[#BFE8FF]/25 dark:bg-[#0F1736]/90 dark:text-[#BFE8FF] dark:hover:border-[#BFE8FF]/45 dark:hover:bg-[#172554]"
          >
            <span>
              {language === 'bn'
                ? 'নিচে স্ক্রল করে শ্রেণি, বিষয় ও ক্লাস দেখুন'
                : 'Scroll down to explore classes & subjects'}
            </span>
            <ChevronDown className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5" />
          </button>
        </motion.div>
      </section>

      {/* 2. Main Working & Learning Sections Below the Initial Hero View (Opaque Surface Covering Hero Video on Scroll) */}
      <div
        id="landing-main-sections"
        className="relative z-10 w-full scroll-mt-20 border-t border-[#172554]/8 bg-[#F5F9FF] shadow-[0_-18px_45px_rgba(23,37,84,0.08)] dark:border-white/10 dark:bg-[#070E24] dark:shadow-[0_-18px_45px_rgba(0,0,0,0.45)]"
      >
        <div className="mx-auto max-w-[1280px] px-4 pt-6 pb-20 sm:px-6 lg:px-8">
        {/* Subtle Single-Line Announcement (Crisp, Zero Blur) */}
        {appSettings.homepageSettings.showAnnouncementBanner && (
          <div className="mt-4 rounded-2xl border border-[#172554]/12 bg-[#E7F5FF] px-4 py-2 text-center text-xs font-medium text-[#172554] dark:border-[#BFE8FF]/18 dark:bg-[#0F1736] dark:text-[#BFE8FF]">
            {language === 'bn'
              ? appSettings.homepageSettings.announcementBannerBn
              : appSettings.homepageSettings.announcementBannerEn}
          </div>
        )}

      {/* Firebase-Connected Emergency / Warning / Media Notice Banners */}
      {priorityNotices.length > 0 && (
        <section aria-label="Important Notices" className="mt-4 space-y-3">
          {priorityNotices.map((notice) => {
            const isEmergency = notice.noticeLevel === 'emergency';
            const isWarning = notice.noticeLevel === 'warning';
            const ytId = notice.videoUrl ? extractYouTubeId(notice.videoUrl) : null;
            const embedUrl = notice.videoUrl && ytId ? getYouTubeEmbedUrl(notice.videoUrl) : '';
            const isVideoExpanded = expandedVideoNoticeId === notice.announcementId;
            const isDirectVideoFile = Boolean(
              notice.videoUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(notice.videoUrl.trim())
            );

            const containerClass = isEmergency
              ? 'border-red-500/40 bg-red-50 text-red-950 shadow-sm dark:border-red-500/35 dark:bg-red-950 dark:text-red-50'
              : isWarning
                ? 'border-amber-500/40 bg-amber-50 text-amber-950 shadow-sm dark:border-amber-500/35 dark:bg-amber-950 dark:text-amber-50'
                : 'border-[#263B91]/25 bg-white text-[#172033] shadow-sm dark:border-[#BFE8FF]/20 dark:bg-[#0F1736] dark:text-slate-100';

            const badgeClass = isEmergency
              ? 'bg-red-600 text-white'
              : isWarning
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#172554] text-white dark:bg-[#BFE8FF] dark:text-[#172554]';

            const badgeLabel = isEmergency
              ? language === 'bn'
                ? 'জরুরি নোটিশ'
                : 'EMERGENCY NOTICE'
              : isWarning
                ? language === 'bn'
                  ? 'সতর্কীকরণ'
                  : 'WARNING SIGN'
                : language === 'bn'
                  ? 'নোটিশ বোর্ড'
                  : 'NOTICE';

            const IconComponent = isEmergency ? AlertOctagon : isWarning ? AlertTriangle : Megaphone;

            return (
              <div
                key={notice.announcementId}
                className={`rounded-3xl border p-4 transition sm:p-5 ${containerClass}`}
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex flex-1 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${badgeClass}`}
                    >
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${badgeClass}`}>
                          {badgeLabel}
                        </span>
                        <h2 className="font-display text-sm font-extrabold sm:text-base">
                          {language === 'bn' ? notice.titleBn || notice.title : notice.title}
                        </h2>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed opacity-90 sm:text-sm">
                        {language === 'bn' ? notice.contentBn || notice.content : notice.content}
                      </p>

                      {notice.videoUrl && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {(embedUrl || isDirectVideoFile) && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedVideoNoticeId(isVideoExpanded ? null : notice.announcementId)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#263B91] dark:bg-[#BFE8FF] dark:text-[#172554]"
                            >
                              <Video className="h-3.5 w-3.5" />
                              <span>
                                {isVideoExpanded
                                  ? language === 'bn'
                                    ? 'ভিডিও বন্ধ করুন'
                                    : 'Hide Video'
                                  : language === 'bn'
                                    ? 'নোটিশ ভিডিও দেখুন'
                                    : 'Watch Notice Video'}
                              </span>
                            </button>
                          )}
                          <a
                            href={notice.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-current/20 px-3 py-1.5 text-xs font-semibold transition hover:bg-black/5 dark:hover:bg-white/10"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>{language === 'bn' ? 'ভিডিও লিংক খুলুন' : 'Open Video Link'}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-3 md:justify-end">
                    {notice.imageUrl && (
                      <a
                        href={notice.imageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block overflow-hidden rounded-2xl border border-black/10 shadow-xs dark:border-white/15"
                      >
                        <img
                          src={notice.imageUrl}
                          alt={language === 'bn' ? notice.titleBn || notice.title : notice.title}
                          className="h-32 w-full object-cover sm:w-52"
                        />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedNoticeIds((prev) => [...prev, notice.announcementId])
                      }
                      aria-label="Dismiss notice"
                      className="rounded-xl p-1.5 opacity-65 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {isVideoExpanded && notice.videoUrl && (
                  <div className="smooth-fade-in mt-4 overflow-hidden rounded-2xl border border-black/10 bg-black dark:border-white/15">
                    {embedUrl ? (
                      <div className="aspect-video w-full">
                        <iframe
                          src={embedUrl}
                          title={notice.title}
                          referrerPolicy="strict-origin-when-cross-origin"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full"
                        />
                      </div>
                    ) : isDirectVideoFile ? (
                      <video controls src={notice.videoUrl} className="max-h-80 w-full" />
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Compact Standard Notice Strip (Firebase-synced normal notices) */}
      {activeInfoNotice && (
        <ScrollReveal variant="soft" className="mt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#172554]/12 bg-white px-4 py-2.5 text-xs dark:border-white/12 dark:bg-[#0F1736]">
            <div key={activeInfoNotice.announcementId} className="smooth-fade-in flex min-w-0 flex-1 items-center gap-2.5">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#172554] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-[#BFE8FF] dark:text-[#172554]">
                <Megaphone className="h-3 w-3" />
                <span>{language === 'bn' ? 'নোটিশ' : 'NOTICE'}</span>
              </span>
              <p className="truncate font-semibold text-[#172033] dark:text-white">
                {language === 'bn'
                  ? `${activeInfoNotice.titleBn || activeInfoNotice.title}: ${activeInfoNotice.contentBn || activeInfoNotice.content}`
                  : `${activeInfoNotice.title}: ${activeInfoNotice.content}`}
              </p>
            </div>
          {standardNotices.length > 1 && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setInfoNoticeIndex((prev) => (prev - 1 + standardNotices.length) % standardNotices.length)
                }
                aria-label="Previous notice"
                className="rounded-lg p-1 text-[#172554] hover:bg-[#E7F5FF] dark:text-[#BFE8FF] dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono-nums text-[10px] text-[#64748B]">
                {(infoNoticeIndex % standardNotices.length) + 1}/{standardNotices.length}
              </span>
              <button
                type="button"
                onClick={() => setInfoNoticeIndex((prev) => (prev + 1) % standardNotices.length)}
                aria-label="Next notice"
                className="rounded-lg p-1 text-[#172554] hover:bg-[#E7F5FF] dark:text-[#BFE8FF] dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          </div>
        </ScrollReveal>
      )}

      {/* Calm Student Study Hub Bar */}
      <ScrollReveal variant="soft" delay={40} className="mt-4">
        <section className="glass-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#172554] text-white shadow-sm dark:bg-[#BFE8FF] dark:text-[#172554]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
              {activeStudentName
                ? language === 'bn'
                  ? `স্বাগতম, ${activeStudentName}`
                  : `Welcome, ${activeStudentName}`
                : language === 'bn'
                  ? 'শিক্ষার্থীর পাঠ্যক্রম কেন্দ্র'
                  : 'Student Study Hub'}
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              {activeClassObj ? (
                <span className="font-display text-base font-extrabold text-[#172033] dark:text-white">
                  {language === 'bn' ? activeClassObj.titleBn : activeClassObj.title}
                  {activeGroupMeta
                    ? ` (${language === 'bn' ? activeGroupMeta.titleBn : activeGroupMeta.titleEn.split(' / ')[0]})`
                    : ''}
                </span>
              ) : (
                <span className="font-display text-base font-extrabold text-[#172033] dark:text-white">
                  {language === 'bn' ? 'ষষ্ঠ থেকে দশম শ্রেণি · এনসিটিবি' : 'Class 6 to 10 · NCTB'}
                </span>
              )}
              {!userProfile && (
                <span className="text-xs text-[#64748B] dark:text-slate-400">
                  ·{' '}
                  {language === 'bn'
                    ? 'পাঠ অগ্রগতি ও নোট সংরক্ষণে প্রোফাইল খুলুন'
                    : 'Create a profile to save progress & notes'}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeStudentClassId && (
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/classes/${activeStudentClassId}${activeGroup ? `?group=${activeGroup}` : ''}`
                )
              }
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#172554]/15 bg-[#E7F5FF] px-3.5 py-2 text-xs font-bold text-[#172554] transition hover:bg-[#BFE8FF]/50 dark:border-[#BFE8FF]/20 dark:bg-slate-800 dark:text-[#BFE8FF]"
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {language === 'bn' ? 'আমার শ্রেণির বিষয়' : 'My Class Subjects'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={openOnboardingModal}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#172554]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#172554] transition hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>
              {activeClassObj
                ? language === 'bn'
                  ? 'শ্রেণি পরিবর্তন'
                  : 'Change Class'
                : language === 'bn'
                  ? 'শ্রেণি ও বিভাগ'
                  : 'Setup / Class'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => (userProfile ? navigate('/dashboard') : openStudentModal('create'))}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#263B91] dark:bg-[#BFE8FF] dark:text-[#172554]"
          >
            <UserCheck className="h-4 w-4" />
            <span>
              {userProfile
                ? language === 'bn'
                  ? 'আমার ড্যাশবোর্ড'
                  : 'My Dashboard'
                : language === 'bn'
                  ? 'প্রোফাইল তৈরি'
                  : 'Create Profile'}
            </span>
          </button>
        </div>
        </section>
      </ScrollReveal>

      {/* DEDICATED ACTIVE-CLASS HUB OR CLASS PICKER (Strict Class Isolation when activeClassObj is set) */}
      {activeClassObj ? (
        <section className="mt-6">
          <ScrollReveal variant="soft">
            <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-xl bg-[#E7F5FF] px-3 py-1 text-[11px] font-bold text-[#172554] dark:bg-slate-800 dark:text-[#BFE8FF]">
                <Layers className="h-3.5 w-3.5" />
                <span>
                  {language === 'bn'
                    ? `${activeClassObj.titleBn}-এর জন্য নির্ধারিত পাঠ্যক্রম`
                    : `Dedicated ${activeClassObj.title} Study Hub`}
                </span>
              </div>
              <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#172033] sm:text-3xl dark:text-white">
                {language === 'bn'
                  ? `${activeClassObj.titleBn} — বিষয় ও অধ্যায়সমূহ`
                  : `${activeClassObj.title} — Subject Categories & Sections`}
              </h2>
              <p className="mt-1 text-xs text-[#64748B] sm:text-sm dark:text-slate-400">
                {language === 'bn'
                  ? 'বিষয় নির্বাচন করে গদ্য, পদ্য, সহপাঠ বা অধ্যায়ভিত্তিক প্রতিটি ক্লাস দেখুন।'
                  : 'Choose a subject below to explore distinct sections, topics, and all individual classes.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openOnboardingModal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#172554]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#172554] transition hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{language === 'bn' ? 'শ্রেণি পরিবর্তন করুন' : 'Change Class'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/classes/${activeClassObj.classId}${activeGroup ? `?group=${activeGroup}` : ''}`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#263B91] dark:bg-[#BFE8FF] dark:text-[#172554]"
              >
                <span>{language === 'bn' ? 'সব বিষয় দেখুন' : 'All Subjects'}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            </div>
          </ScrollReveal>

          {/* Subject Category Filter Pills */}
          <div className="mt-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(
              [
                ['all', language === 'bn' ? 'সকল বিষয়' : 'All Subjects'],
                ['compulsory', language === 'bn' ? 'আবশ্যিক' : 'Compulsory'],
                ['optional', language === 'bn' ? 'ঐচ্ছিক' : 'Optional'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDedicatedFilter(id)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  dedicatedFilter === id
                    ? 'bg-[#172554] text-white shadow-xs dark:bg-[#BFE8FF] dark:text-[#172554]'
                    : 'border border-[#172554]/15 bg-white/80 text-[#64748B] hover:text-[#172554] dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
            {isActiveSenior &&
              GROUP_OPTIONS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setDedicatedFilter(grp.id)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    dedicatedFilter === grp.id
                      ? 'bg-[#172554] text-white shadow-xs dark:bg-[#BFE8FF] dark:text-[#172554]'
                      : 'border border-[#172554]/15 bg-white/80 text-[#64748B] hover:text-[#172554] dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-300'
                  }`}
                >
                  {language === 'bn' ? grp.titleBn : grp.titleEn}
                </button>
              ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {dedicatedSubjects.slice(0, 8).map((subj, idx) => {
              const { icon: Icon, badgeClass } = getSubjectVisual(subj.subjectId, subj.title);
              const subjTopics = topics.filter((tp) => tp.subjectId === subj.subjectId);
              const subjLessonsCount = lessons.filter((l) => l.subjectId === subj.subjectId).length;
              return (
                <ScrollReveal key={subj.subjectId} variant="card" delay={idx * 45} className="h-full">
                  <div className="glass-surface group flex h-full flex-col justify-between rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#263B91]/45 hover:shadow-md">
                  <button
                    type="button"
                    onClick={() => navigate(`/classes/${activeClassObj.classId}/${subj.subjectId}`)}
                    className="text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${badgeClass}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono-nums text-[11px] font-bold text-[#263B91] dark:text-[#BFE8FF]">
                        {subjLessonsCount} {language === 'bn' ? 'ক্লাস' : 'classes'}
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-base font-extrabold text-[#172033] group-hover:text-[#263B91] dark:text-white dark:group-hover:text-[#BFE8FF]">
                      {language === 'bn' ? subj.titleBn : subj.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                      {language === 'bn' ? subj.title : subj.titleBn}
                    </p>
                  </button>

                  {subjTopics.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {subjTopics.slice(0, 3).map((tp) => (
                        <button
                          key={tp.topicId}
                          type="button"
                          onClick={() =>
                            navigate(
                              `/classes/${activeClassObj.classId}/${subj.subjectId}?section=${encodeURIComponent(tp.topicId)}`
                            )
                          }
                          className="rounded-lg border border-[#172554]/12 bg-[#E7F5FF]/70 px-2 py-1 text-[10px] font-bold text-[#172554] hover:bg-[#BFE8FF] dark:border-white/10 dark:bg-slate-800 dark:text-[#BFE8FF]"
                        >
                          {language === 'bn' ? tp.titleBn : tp.title}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate(`/classes/${activeClassObj.classId}/${subj.subjectId}`)}
                    className="mt-3 flex items-center justify-between border-t border-[#172554]/10 pt-2.5 text-xs font-bold text-[#263B91] dark:border-white/10 dark:text-[#BFE8FF]"
                  >
                    <span>{language === 'bn' ? 'সেকশন ও ক্লাস দেখুন' : 'Explore Sections'}</span>
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="mt-6">
          <ScrollReveal variant="soft">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#172033] sm:text-3xl dark:text-white">
                  {language === 'bn' ? 'তোমার শ্রেণি নির্বাচন করো (৬ষ্ঠ – ১০ম)' : 'Select Your Class (Class 6 to 10)'}
                </h2>
                <p className="mt-1 text-xs text-[#64748B] sm:text-sm dark:text-slate-400">
                  {language === 'bn'
                    ? '২ ক্লিকে অধ্যায়ভিত্তিক বেসিক থেকে প্রো ক্লাস, ওয়ান-শট রিভিশন ও নোটস শুরু করো'
                    : 'Pick your class to browse all NCTB compulsory & optional subjects, chapter classes, and notes.'}
                </p>
              </div>
              <button
                type="button"
                onClick={openPopup}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#263B91] hover:underline dark:text-[#BFE8FF] whitespace-nowrap"
              >
                <span>{language === 'bn' ? 'দ্রুত শ্রেণি ও বিষয় পপআপ খুলুন' : 'Open Class & Subject Popup'}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </ScrollReveal>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {classes.map((cls, idx) => {
              const meta = getClassMeta(cls.classId);
              const subjCount = subjects.filter((s) => s.classId === cls.classId).length;
              const lesCount = lessons.filter((l) => l.classId === cls.classId).length;

              return (
                <ScrollReveal key={cls.classId} variant="card" delay={idx * 55} className="h-full">
                  <button
                    type="button"
                    onClick={() => navigate(`/classes/${cls.classId}`)}
                    className="glass-surface group flex h-full w-full flex-col justify-between rounded-3xl p-5 text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#263B91]/45 hover:shadow-lg active:scale-[0.98]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${meta.gradient} font-display font-mono-nums text-xl font-black text-white shadow-sm transition-transform group-hover:scale-105`}
                        >
                          {meta.numeral}
                        </span>
                        <span className="text-[11px] font-semibold text-[#263B91] dark:text-[#BFE8FF]">
                          {language === 'bn' ? meta.levelBn : meta.levelEn}
                        </span>
                      </div>

                      <h3 className="font-display mt-4 text-lg font-extrabold text-[#172033] transition-colors group-hover:text-[#263B91] dark:text-white dark:group-hover:text-[#BFE8FF]">
                        {language === 'bn' ? cls.titleBn : cls.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-[#64748B] dark:text-slate-400">
                        {language === 'bn' ? cls.title : cls.titleBn}
                      </p>
                      <p className="mt-2 font-mono-nums text-[11px] text-[#64748B] dark:text-slate-400">
                        {subjCount} {language === 'bn' ? 'বিষয়' : 'subjects'} · {lesCount}{' '}
                        {language === 'bn' ? 'টি ক্লাস' : 'lessons'}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#172554]/10 pt-3 text-xs font-bold text-[#172554] dark:border-white/10 dark:text-[#BFE8FF]">
                      <span>{language === 'bn' ? 'বিষয়সমূহ দেখুন' : 'Open Subjects'}</span>
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      )}

      {/* Calm Search, Direct Navigation & AI Tutor Spotlight */}
      <ScrollReveal variant="default" className="mt-8">
        <section className="glass-surface rounded-3xl p-6 sm:p-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-[#263B91] dark:text-[#BFE8FF]">
              {activeClassObj
                ? `${language === 'bn' ? activeClassObj.titleBn : activeClassObj.title} · ${language === 'bn' ? 'এনসিটিবি লার্নিং হাব' : 'NCTB Learning Hub'}`
                : t(language, 'heroBadge')}
            </p>
            <h2 className="font-display mt-2 text-2xl font-extrabold leading-[1.18] text-[#172033] sm:text-3xl dark:text-white text-balance">
              {language === 'bn'
                ? appSettings.homepageSettings.heroTitleBn
                : appSettings.homepageSettings.heroTitleEn}
            </h2>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#64748B] dark:text-slate-300">
              {activeClassObj
                ? language === 'bn'
                  ? `${activeClassObj.titleBn}-এর বিষয়, গদ্য-পদ্য-সহপাঠ ও অধ্যায়ভিত্তিক সকল ক্লাস ও AI টিউটর এখন এক জায়গায়।`
                  : `Fast, distraction-free ${activeClassObj.title} video classes organized by subject, section, and topic with AI support.`
                : language === 'bn'
                  ? appSettings.homepageSettings.heroSubtitleBn
                  : appSettings.homepageSettings.heroSubtitleEn}
            </p>

            {/* Instant Search */}
            <div className="relative mt-5 max-w-xl">
              <div className="flex items-center rounded-2xl border border-[#172554]/15 bg-white/95 px-4 py-2.5 shadow-xs focus-within:border-[#263B91] dark:border-white/15 dark:bg-slate-900/90">
                <Search className="mr-3 h-4 w-4 shrink-0 text-[#64748B]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeClassObj
                      ? language === 'bn'
                        ? `${activeClassObj.titleBn}-এর বিষয়, বিভাগ বা ক্লাস খুঁজুন...`
                        : `Search ${activeClassObj.title} subjects, sections, or classes...`
                      : t(language, 'searchPlaceholder')
                  }
                  className="w-full bg-transparent text-base sm:text-sm text-[#172033] placeholder:text-[#64748B] focus:outline-none dark:text-white"
                />
              </div>

              {searchQuery.trim().length > 0 && (
                <div className="smooth-fade-in absolute left-0 right-0 top-full z-30 mt-2 rounded-2xl border border-[#172554]/12 bg-white p-2 shadow-xl dark:border-white/15 dark:bg-[#0F1736]">
                  {searchResults.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[#64748B]">{t(language, 'noResults')}</p>
                  ) : (
                    searchResults.map((res) => (
                      <button
                        key={`${res.path}-${res.id}`}
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          navigate(res.path);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-[#E7F5FF] dark:hover:bg-slate-800"
                      >
                        <span className="font-medium text-[#172033] dark:text-white">{res.title}</span>
                        <span className="text-xs text-[#64748B] dark:text-slate-400">{res.subtitle}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  activeClassObj
                    ? navigate(
                        `/classes/${activeClassObj.classId}${activeGroup ? `?group=${activeGroup}` : ''}`
                      )
                    : openPopup()
                }
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#172554] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#263B91] dark:bg-[#BFE8FF] dark:text-[#172554]"
              >
                <span>
                  {activeClassObj
                    ? language === 'bn'
                      ? `${activeClassObj.titleBn} শুরু করুন`
                      : `Open ${activeClassObj.title} Learn`
                    : t(language, 'heroCtaPrimary')}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openAiWithLesson(null)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#172554]/20 bg-white/85 px-5 py-3 text-sm font-semibold text-[#172554] transition hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800/80 dark:text-white dark:hover:bg-slate-800"
              >
                <Bot className="h-4 w-4" />
                <span>{language === 'bn' ? 'AI টিউটর খুলুন' : 'Open AI Tutor'}</span>
              </button>
            </div>

            {/* Direct Navigation to Relevant Sections & Classes */}
            {heroQuickLinks.length > 0 && (
              <div className="mt-5 border-t border-[#172554]/10 pt-4 dark:border-white/10">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
                  {language === 'bn' ? 'সরাসরি বিভাগ ও ক্লাসে যান' : 'Direct Jump to Sections & Classes'}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {heroQuickLinks.map((ql) => (
                    <button
                      key={ql.id}
                      type="button"
                      onClick={() => navigate(ql.path)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#172554]/12 bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#172033] transition hover:border-[#263B91] hover:bg-[#E7F5FF] dark:border-white/12 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-[#263B91] dark:text-[#BFE8FF]" />
                      <span className="max-w-[200px] truncate">{ql.label}</span>
                      <span className="rounded bg-[#E7F5FF] px-1.5 py-0.5 text-[10px] font-bold text-[#172554] dark:bg-slate-900 dark:text-[#BFE8FF]">
                        {ql.badge}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Quick Study Highlight Card with Subtle Scroll Parallax */}
          <div ref={spotlightCardRef} className="lg:col-span-5">
            <button
              type="button"
              onClick={() => openAiWithLesson(null)}
              className="group relative block w-full overflow-hidden rounded-2xl border border-[#172554]/10 bg-[#091332] text-left shadow-md"
            >
              <motion.img
                src={HERO_WORKSPACE_IMAGE}
                alt="ASA,LEARN AI Personal Tutor"
                referrerPolicy="no-referrer"
                style={prefersReducedMotion ? undefined : { y: spotlightImageY }}
                className="h-60 w-full scale-110 object-cover opacity-80 transition duration-300 group-hover:scale-[1.14]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#091332] via-[#091332]/40 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#BFE8FF] px-2.5 py-1 text-[11px] font-bold text-[#172554]">
                  <Bot className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'বাংলা ও ইংরেজি AI টিউটর + স্টাডি নোট' : 'Bangla & English AI Tutor + Notes'}</span>
                </span>
                <p className="font-display mt-2 text-base font-bold">
                  {language === 'bn'
                    ? 'যেকোনো প্রশ্ন করুন এবং সাথে সাথে সংশ্লিষ্ট PDF ও নোটের লিংক পান'
                    : 'Ask Any Textbook Question & Get Direct Study Note Links Instantly'}
                </p>
              </div>
            </button>
          </div>
        </div>
        </section>
      </ScrollReveal>

      {/* Dynamic Categories Strip */}
      {categories.length > 0 && (
        <section className="mt-8" aria-labelledby="landing-categories-heading">
          <h2 id="landing-categories-heading" className="sr-only">
            {language === 'bn' ? 'পাঠ্যক্রম বিভাগসমূহ' : 'Learning Categories'}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {categories.map((cat, idx) => {
              const Icon = getCategoryIcon(cat.icon);
              const count = scopedLessons.filter((l) => l.category === cat.categoryId).length;
              return (
                <ScrollReveal
                  key={cat.categoryId}
                  variant="card"
                  delay={idx * 65}
                  className="h-full"
                >
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        activeClassId
                          ? `/classes/${activeClassId}?cat=${encodeURIComponent(cat.categoryId)}`
                          : `/classes?cat=${encodeURIComponent(cat.categoryId)}`
                      )
                    }
                    className="glass-surface flex h-full w-full items-start gap-3.5 rounded-2xl p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#263B91]/40"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F5FF] text-[#172554] dark:bg-slate-800 dark:text-[#BFE8FF]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#172033] dark:text-white">
                        {language === 'bn' ? cat.titleBn : cat.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[#64748B] dark:text-slate-400">
                        {language === 'bn' ? cat.descriptionBn || cat.description : cat.description}
                      </p>
                      <p className="mt-2 font-mono-nums text-[11px] font-semibold text-[#263B91] dark:text-[#BFE8FF]">
                        {count} {language === 'bn' ? 'টি পাঠ' : 'lessons'} →
                      </p>
                    </div>
                  </button>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Lessons */}
      {featuredLessons.length > 0 && (
        <section className="mt-10">
          <ScrollReveal variant="soft">
            <h2 className="font-display text-xl font-bold text-[#172033] sm:text-2xl dark:text-white">
              {t(language, 'featuredLessons')}
            </h2>
            <p className="mt-1 text-xs text-[#64748B] sm:text-sm dark:text-slate-400">{t(language, 'featuredLessonsSub')}</p>
          </ScrollReveal>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredLessons.map((les, idx) => {
              const cls = classes.find((c) => c.classId === les.classId);
              const subj = subjects.find((s) => s.subjectId === les.subjectId);
              return (
                <ScrollReveal key={les.lessonId} variant="card" delay={(idx % 6) * 55} className="h-full">
                  <button
                    type="button"
                    onClick={() => navigate(`/lesson/${les.lessonId}`)}
                    className="glass-surface group flex h-full w-full flex-col overflow-hidden rounded-2xl text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#091332]">
                      <img
                        src={getYouTubeThumbnail(les.youtubeUrl, les.thumbnailUrl)}
                        alt={language === 'bn' ? les.titleBn : les.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover opacity-90 transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                      <div className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-xl bg-white/95 text-[#172554] shadow-md transition-transform duration-200 group-hover:scale-105">
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </div>
                    </div>
                    <div className="flex-1 p-4">
                      <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                        <span>{cls ? (language === 'bn' ? cls.titleBn : cls.title) : les.classId}</span>
                        <span aria-hidden="true">·</span>
                        <span>{subj ? (language === 'bn' ? subj.titleBn : subj.title) : ''}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{les.durationMinutes || 15} {t(language, 'minutes')}</span>
                      </div>
                      <h3 className="font-display mt-1.5 line-clamp-2 text-sm font-bold text-[#172033] dark:text-white">
                        {language === 'bn' ? les.titleBn : les.title}
                      </h3>
                    </div>
                  </button>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      )}

      {/* Minimal AI Tutor Strip */}
      {appSettings.homepageSettings.showAiIntro && (
        <ScrollReveal variant="default" className="mt-10">
          <section className="glass-surface flex flex-col items-start justify-between gap-6 rounded-3xl p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#263B91] dark:text-[#BFE8FF]">
                {language === 'bn' ? 'এআই পার্সোনাল টিউটর' : 'AI Personal Tutor'}
              </p>
              <h2 className="font-display mt-1 text-xl font-bold text-[#172033] sm:text-2xl dark:text-white">
                {t(language, 'aiTutorIntroTitle')}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#64748B] sm:text-sm dark:text-slate-300">
                {t(language, 'aiTutorIntroSub')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAiWithLesson(null)}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#172554] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#263B91] dark:bg-[#BFE8FF] dark:text-[#172554]"
            >
              <Bot className="h-4 w-4" />
              <span>{t(language, 'openAiTutor')}</span>
            </button>
          </section>
        </ScrollReveal>
      )}

      {/* AEO & GEO Platform Overview + Frequently Asked Questions (FAQ) */}
      <ScrollReveal variant="default" className="mt-10">
        <section
          aria-labelledby="landing-faq-heading"
          className="glass-surface rounded-3xl p-6 sm:p-8"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Concise Informative Overview for Search & Generative Engines */}
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
                {language === 'bn'
                  ? 'ASA LEARN (আশা লার্ন) পরিচিতি ও সাধারণ জিজ্ঞাসা'
                  : 'About ASA LEARN (আশা লার্ন) & FAQ'}
              </p>
              <h2
                id="landing-faq-heading"
                className="font-display mt-1.5 text-xl font-extrabold text-[#172033] sm:text-2xl dark:text-white"
              >
                {language === 'bn'
                  ? 'ASA LEARN (আশা লার্ন) কী এবং সাধারণ জিজ্ঞাসা'
                  : 'What is ASA LEARN (আশা লার্ন) & FAQ'}
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-[#64748B] sm:text-sm dark:text-slate-300">
                {language === 'bn'
                  ? 'ASA LEARN (আশা লার্ন) হলো বাংলাদেশের ASA LEARN Education Team কর্তৃক নির্মিত ষষ্ঠ থেকে দশম শ্রেণির (NCTB) শিক্ষার্থীদের জন্য একটি সম্পূর্ণ ফ্রি অনলাইন শিক্ষা প্ল্যাটফর্ম। এখানে শ্রেণি ও বিষয়ভিত্তিক ইউটিউব ক্লাস (Basic to Pro ও One-Shot রিভিশন), অধ্যায়ভিত্তিক কুইজ, পিডিএফ নোট এবং বাংলা ও ইংরেজি AI পার্সোনাল টিউটর রয়েছে—যা স্কুল শিক্ষার্থী, SSC পরীক্ষার্থী, অভিভাবক ও শিক্ষকদের জন্য উপযোগী।'
                  : 'ASA LEARN (আশা লার্ন) is a 100% free online educational platform built by the ASA LEARN Education Team for Bangladeshi NCTB Class 6–10 students, SSC candidates, parents, and teachers—combining Basic to Pro and One-Shot YouTube classes, chapter quizzes, PDF notes, and a bilingual Bangla-English AI Tutor.'}
              </p>

              <div className="mt-5 space-y-2.5">
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#172554]/10 bg-white/75 p-3.5 dark:border-white/10 dark:bg-slate-900/50">
                  <Video className="mt-0.5 h-4 w-4 shrink-0 text-[#263B91] dark:text-[#BFE8FF]" />
                  <div>
                    <h3 className="font-display text-xs font-bold text-[#172033] dark:text-white">
                      {language === 'bn'
                        ? '৬ষ্ঠ–১০ম শ্রেণির ফ্রি ভিডিও ক্লাস ও কুইজ'
                        : 'Free Class 6–10 Video Classes & Quizzes'}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                      {language === 'bn'
                        ? 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, আইসিটি ও উচ্চতর গণিতের Basic to Pro ক্লাস, One-Shot রিভিশন এবং MCQ অনুশীলন।'
                        : 'NCTB Bangla, English, Math, Science, Physics, Chemistry, Biology, ICT & Higher Math Basic to Pro lessons, One-Shot revisions, and MCQs.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#172554]/10 bg-white/75 p-3.5 dark:border-white/10 dark:bg-slate-900/50">
                  <Bot className="mt-0.5 h-4 w-4 shrink-0 text-[#263B91] dark:text-[#BFE8FF]" />
                  <div>
                    <h3 className="font-display text-xs font-bold text-[#172033] dark:text-white">
                      {language === 'bn'
                        ? 'বাংলা ও ইংরেজি AI টিউটর ও কারা উপকৃত হবেন'
                        : 'Bilingual AI Tutor & Who Benefits'}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                      {language === 'bn'
                        ? 'শিক্ষার্থী, SSC পরীক্ষার্থী, অভিভাবক ও শিক্ষকদের জন্য তাৎক্ষণিক গণিত সমাধান, PDF প্রশ্নোত্তর ও ১০০% ফ্রি স্টাডি নোট সহায়তা।'
                        : 'Instant step-by-step math help, PDF Q&A, and free study support tailored for students, SSC candidates, parents, and teachers.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Semantic <details> FAQ Accordion (All Answers Always Crawlable in DOM) */}
            <div className="space-y-2.5 lg:col-span-7">
              {[
                {
                  q:
                    language === 'bn'
                      ? 'ASA LEARN (আশা লার্ন) কী?'
                      : 'What is ASA LEARN (আশা লার্ন)?',
                  a:
                    language === 'bn'
                      ? 'ASA LEARN (আশা লার্ন) হলো বাংলাদেশের ষষ্ঠ থেকে দশম শ্রেণির (Class 6–10) শিক্ষার্থীদের জন্য একটি সম্পূর্ণ ফ্রি ও আধুনিক অনলাইন লার্নিং প্ল্যাটফর্ম। এখানে শ্রেণি ও বিষয়ভিত্তিক ইউটিউব ক্লাস (Basic to Pro ও One-Shot), অধ্যায়ভিত্তিক ইন্টারেক্টিভ কুইজ, পিডিএফ নোট এবং বাংলা ও ইংরেজি AI পার্সোনাল টিউটর চ্যাটবট পাওয়া যায়।'
                      : 'ASA LEARN (আশা লার্ন) is a 100% free, modern online learning platform for Class 6 to Class 10 students in Bangladesh featuring class and subject-wise YouTube classes (Basic to Pro and One-Shot), interactive chapter quizzes, PDF notes, and a bilingual AI Personal Tutor chatbot.',
                },
                {
                  q:
                    language === 'bn'
                      ? 'ASA LEARN (আশা লার্ন) কারা তৈরি করেছে এবং এর লক্ষ্য কী?'
                      : 'Who created ASA LEARN (আশা লার্ন) and what is its mission?',
                  a:
                    language === 'bn'
                      ? 'ASA LEARN (আশা লার্ন) তৈরি করেছে বাংলাদেশের শিক্ষার্থী-বান্ধব এড-টেক উদ্যোগ ASA LEARN Education Team। দেশের প্রতিটি প্রান্তের শিক্ষার্থীরা যাতে কোনো সাবস্ক্রিপশন ফি বা বিজ্ঞাপনের ঝামেলা ছাড়াই পাঠ্যবইভিত্তিক মানসম্মত ডিজিটাল শিক্ষা ও এআই সহায়তা পায়, সেটিই এর মূল লক্ষ্য।'
                      : 'ASA LEARN (আশা লার্ন) was created by the ASA LEARN Education Team, an educational technology initiative in Bangladesh dedicated to giving students free, distraction-free access to NCTB lessons, quizzes, and AI tutoring.',
                },
                {
                  q:
                    language === 'bn'
                      ? 'এখানে কোন কোন শ্রেণি ও বিষয়ের ক্লাস, কুইজ ও AI টিউটর পাওয়া যায়?'
                      : 'Which classes, subjects, quizzes, and AI Tutor features are available?',
                  a:
                    language === 'bn'
                      ? 'এখানে এনসিটিবি (NCTB) পাঠ্যক্রম অনুযায়ী ষষ্ঠ, সপ্তম, অষ্টম, নবম ও দশম শ্রেণির বাংলা, ইংরেজি, গণিত, সাধারণ বিজ্ঞান, পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, আইসিটি, উচ্চতর গণিত ও অন্যান্য আবশ্যিক ও ঐচ্ছিক বিষয়ের Basic to Pro ও One-Shot ক্লাস, অধ্যায়ভিত্তিক কুইজ, PDF নোট এবং বাংলা ও ইংরেজি AI পার্সোনাল টিউটর পাওয়া যায়।'
                      : 'It covers NCTB Class 6, 7, 8, 9, and 10 compulsory and optional subjects—Bangla, English, Mathematics, General Science, Physics, Chemistry, Biology, ICT, and Higher Mathematics—with Basic to Pro & One-Shot classes, chapter quizzes, PDF sheets, and a bilingual AI Tutor.',
                },
                {
                  q:
                    language === 'bn'
                      ? 'ASA LEARN ব্যবহার করা কি সম্পূর্ণ ফ্রি?'
                      : 'Is ASA LEARN completely free to use?',
                  a:
                    language === 'bn'
                      ? 'হ্যাঁ, ASA LEARN (আশা লার্ন) ১০০% ফ্রি। কোনো পেমেন্ট বা সাবস্ক্রিপশন ছাড়াই সব শ্রেণির ভিডিও ক্লাস, অধ্যায়ভিত্তিক কুইজ, পিডিএফ নোট এবং এআই টিউটর ব্যবহার করা যায়।'
                      : 'Yes, ASA LEARN (আশা লার্ন) is 100% free. Students can access every video class, chapter quiz, PDF resource, and AI Personal Tutor feature with zero subscription fees.',
                },
                {
                  q:
                    language === 'bn'
                      ? 'ASA LEARN (আশা লার্ন) থেকে কারা উপকৃত হবে?'
                      : 'Who benefits from ASA LEARN (আশা লার্ন)?',
                  a:
                    language === 'bn'
                      ? 'ষষ্ঠ থেকে দশম শ্রেণির (Class 6–10) স্কুল শিক্ষার্থী, এসএসসি (SSC) পরীক্ষার্থী, ঘরে বসে সন্তানের পড়াশোনা পর্যবেক্ষণ করতে চাওয়া অভিভাবক এবং শিক্ষকবৃন্দ সরাসরি ASA LEARN থেকে উপকৃত হবেন।'
                      : 'Class 6 to Class 10 school students, SSC exam candidates, parents supporting home study, and teachers seeking structured bilingual lessons and chapter practice benefit directly from ASA LEARN.',
                },
                {
                  q:
                    language === 'bn'
                      ? 'শিক্ষার্থী প্রোফাইল খুলতে কি ইমেইল বা ফোন নম্বর লাগে?'
                      : 'Do students need an email or phone number to create a profile?',
                  a:
                    language === 'bn'
                      ? 'না, ইমেইল বা মোবাইল নম্বর ছাড়াই শিক্ষার্থীরা কেবল নিজের নাম, শ্রেণি ও পাসওয়ার্ড দিয়ে প্রোফাইল তৈরি করতে পারেন এবং দেখা ক্লাস, বুকমার্ক ও ব্যক্তিগত নোট সংরক্ষণ করতে পারেন।'
                      : 'No. Students can create a persistent profile using only their Name, Class, and Password—no email or phone number is required—to save watched lessons, bookmarks, and notes.',
                },
              ].map((item, idx) => (
                <details
                  key={idx}
                  open={idx === 0}
                  className="group rounded-2xl border border-[#172554]/12 bg-white/80 px-4 py-3.5 transition-colors open:border-[#263B91]/30 open:bg-white dark:border-white/12 dark:bg-slate-900/60 dark:open:border-[#BFE8FF]/30 dark:open:bg-slate-900/90"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-left text-xs font-bold text-[#172033] sm:text-sm dark:text-white [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#263B91] transition-transform duration-200 group-open:rotate-180 dark:text-[#BFE8FF]" />
                  </summary>
                  <p className="mt-2.5 border-t border-[#172554]/8 pt-2.5 text-xs leading-relaxed text-[#64748B] dark:border-white/10 dark:text-slate-300">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>
        </div>
      </div>

      {/* Quick Class & Subject Onboarding Popup Modal */}
      {showClassPopup && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 sm:items-center sm:p-4">
          <div className="smooth-fade-in glass-surface flex max-h-[90dvh] w-full max-w-3xl flex-col rounded-t-3xl p-5 pb-safe shadow-2xl sm:rounded-3xl sm:p-7">
            <div className="flex items-center justify-between gap-3 border-b border-[#172554]/10 pb-4 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                {popupClassId && !activeClassId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPopupClassId(null);
                      setPopupFilter('all');
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#172554]/15 bg-white text-[#172554] hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
                    aria-label="Back to classes"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#172554] text-white dark:bg-[#BFE8FF] dark:text-[#172554]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#172033] dark:text-white">
                    {popupClassId
                      ? `${language === 'bn' ? popupClassObj?.titleBn || popupClassId : popupClassObj?.title || popupClassId} · ${language === 'bn' ? 'বিষয় বাছাই করুন' : 'Choose a Subject'}`
                      : language === 'bn'
                        ? 'আপনার শ্রেণি নির্বাচন করুন (৬ষ্ঠ – ১০ম)'
                        : 'Select Your Class (Class 6 – 10)'}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {popupClassId
                      ? language === 'bn'
                        ? 'আবশ্যিক ও ঐচ্ছিক যেকোনো বিষয় এক ক্লিকে খুলুন'
                        : 'Jump directly into any compulsory or optional NCTB subject'
                      : language === 'bn'
                        ? 'শ্রেণি বাছাই করলেই সকল আবশ্যিক ও ঐচ্ছিক বিষয় দেখতে পাবেন'
                        : 'Pick your class to see all compulsory & optional NCTB subjects'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closePopup}
                aria-label="Close class picker"
                className="rounded-xl p-2 text-[#64748B] hover:bg-[#E7F5FF] hover:text-[#172554] dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!popupClassId ? (
              <div className="mt-5 grid grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
                {classes.map((cls) => {
                  const meta = getClassMeta(cls.classId);
                  const subjCount = subjects.filter((s) => s.classId === cls.classId).length;
                  return (
                    <button
                      key={cls.classId}
                      type="button"
                      onClick={() => {
                        setPopupClassId(cls.classId);
                        setPopupFilter('all');
                      }}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#172554]/10 bg-white/85 p-4 text-left transition hover:border-[#263B91] hover:bg-[#E7F5FF]/70 dark:border-white/10 dark:bg-slate-800/80 dark:hover:bg-slate-800"
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${meta.gradient} font-display font-mono-nums text-lg font-black text-white`}
                        >
                          {meta.numeral}
                        </span>
                        <div>
                          <p className="font-display text-sm font-bold text-[#172033] dark:text-white">
                            {language === 'bn' ? cls.titleBn : cls.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                            {language === 'bn' ? meta.levelBn : meta.levelEn} · {subjCount}{' '}
                            {language === 'bn' ? 'টি বিষয়' : 'subjects'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#263B91] dark:text-[#BFE8FF]" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 flex min-h-0 flex-1 flex-col">
                {/* Non-blocking Filter Pills + View Full Class Directory */}
                <div className="flex flex-col gap-2 pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
                    {(
                      [
                        ['all', language === 'bn' ? 'সকল বিষয়' : 'All'],
                        ['compulsory', language === 'bn' ? 'আবশ্যিক' : 'Compulsory'],
                        ['optional', language === 'bn' ? 'ঐচ্ছিক' : 'Optional'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPopupFilter(id)}
                        className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                          popupFilter === id
                            ? 'bg-[#172554] text-white dark:bg-[#BFE8FF] dark:text-[#172554]'
                            : 'border border-[#172554]/15 bg-white/80 text-[#64748B] hover:text-[#172554] dark:border-white/10 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    {isPopupSenior &&
                      GROUP_OPTIONS.map((grp) => (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => setPopupFilter(grp.id)}
                          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                            popupFilter === grp.id
                              ? 'bg-[#172554] text-white dark:bg-[#BFE8FF] dark:text-[#172554]'
                              : 'border border-[#172554]/15 bg-white/80 text-[#64748B] hover:text-[#172554] dark:border-white/10 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {language === 'bn' ? grp.titleBn : grp.titleEn}
                        </button>
                      ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const target = popupClassId;
                      closePopup();
                      navigate(`/classes/${target}`);
                    }}
                    className="text-xs font-bold text-[#263B91] hover:underline dark:text-[#BFE8FF]"
                  >
                    {language === 'bn' ? 'সব বিষয় পেজে দেখুন →' : 'View Full Page →'}
                  </button>
                </div>

                {/* All Subjects Grid for Selected Class */}
                <div className="grid grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {popupSubjects.map((subj) => {
                    const { icon: Icon, badgeClass } = getSubjectVisual(subj.subjectId, subj.title);
                    return (
                      <button
                        key={subj.subjectId}
                        type="button"
                        onClick={() => {
                          const targetClass = popupClassId;
                          closePopup();
                          navigate(`/classes/${targetClass}/${subj.subjectId}`);
                        }}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#172554]/10 bg-white/85 p-3.5 text-left transition hover:border-[#263B91] hover:bg-[#E7F5FF]/70 dark:border-white/10 dark:bg-slate-800/80 dark:hover:bg-slate-800"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-[#172033] dark:text-white">
                              {language === 'bn' ? subj.titleBn : subj.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
                              <span className="truncate">{language === 'bn' ? subj.title : subj.titleBn}</span>
                              {subj.isOptional && (
                                <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                  {language === 'bn' ? 'ঐচ্ছিক' : 'Optional'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#263B91] dark:text-[#BFE8FF]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
