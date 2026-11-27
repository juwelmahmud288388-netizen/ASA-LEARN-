import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  FolderOpen,
  Layers,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Video,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScrollReveal } from '../components/ScrollReveal';
import { t } from '../i18n/translations';
import { getSavedOfflineMetaMap } from '../lib/offlineVideo';
import { getClassMeta, getSubjectVisual, GROUP_OPTIONS } from '../lib/subjectIcons';
import { getYouTubeThumbnail } from '../lib/utils';
import type { LessonItem, SubjectGroup, SubjectItem } from '../types';

type TrackFilter = 'all' | 'basic_to_pro' | 'one_shot';
type SubjectFilter = 'all' | 'compulsory' | 'optional' | Exclude<SubjectGroup, 'common'>;

interface SectionBucket {
  key: string;
  kind: 'topic' | 'chapter' | 'oneshot' | 'core';
  chapterId?: string;
  topicId?: string;
  label: string;
  title: string;
  titleBn: string;
  description?: string;
  descriptionBn?: string;
  lessons: LessonItem[];
}

export const ClassDirectoryPage: React.FC = () => {
  const {
    route,
    navigate,
    language,
    firebaseUser,
    userProfile,
    activeClassId: studentScopedClassId,
    activeClass: studentScopedClass,
    preferredGroup,
    switchStudentClass,
    openOnboardingModal,
    classes,
    subjects,
    chapters,
    topics,
    lessons,
    quizzes,
    resources,
    progressList,
    bookmarks,
    toggleBookmark,
    openAiWithLesson,
  } = useApp();

  const [pathOnly, queryStr] = route.split('?');
  const segments = pathOnly.replace(/^\/+/, '').split('/').filter(Boolean);
  const routeClassId = segments[1] || '';
  const selectedSubjectId = segments[2] || '';

  const urlParams = useMemo(() => new URLSearchParams(queryStr || ''), [queryStr]);
  const urlGroup = urlParams.get('group') as SubjectGroup | null;
  const urlCat = urlParams.get('cat');
  const urlSection = urlParams.get('section') || '';

  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [selectedSectionKey, setSelectedSectionKey] = useState<string>('');
  const [savedOfflineMap] = useState<Record<string, boolean>>(() => {
    const map = getSavedOfflineMetaMap();
    return Object.fromEntries(Object.keys(map).map((k) => [k, true]));
  });

  const hasStudentAccess = Boolean(userProfile?.uid || firebaseUser?.uid);

  // Determine effective class: if student has a dedicated class scope, root `/classes` resolves directly to it
  const effectiveClassId = routeClassId || studentScopedClassId || '';

  useEffect(() => {
    if (urlCat === 'one_shot') {
      setTrackFilter('one_shot');
    } else if (urlCat === 'basic_to_pro') {
      setTrackFilter('basic_to_pro');
    } else {
      setTrackFilter('all');
    }
  }, [urlCat, route]);

  useEffect(() => {
    const isSenior = effectiveClassId === 'class-9' || effectiveClassId === 'class-10';
    if (urlGroup === 'science' || urlGroup === 'arts' || urlGroup === 'commerce') {
      setSubjectFilter(urlGroup);
    } else if (isSenior && preferredGroup) {
      setSubjectFilter(preferredGroup);
    } else {
      setSubjectFilter('all');
    }
  }, [urlGroup, effectiveClassId, preferredGroup]);

  const activeClass = useMemo(
    () => (effectiveClassId ? classes.find((c) => c.classId === effectiveClassId) : undefined),
    [classes, effectiveClassId]
  );

  // Content Isolation Guard: if student has a dedicated class and navigated to another class URL
  const isBlockedOtherClass = Boolean(
    studentScopedClassId && routeClassId && routeClassId !== studentScopedClassId
  );

  const isGroupClass = activeClass?.classId === 'class-9' || activeClass?.classId === 'class-10';

  const allClassSubjects = useMemo(
    () => (activeClass ? subjects.filter((s) => s.classId === activeClass.classId) : []),
    [subjects, activeClass]
  );

  const activeSubject = useMemo(
    () => (selectedSubjectId ? allClassSubjects.find((s) => s.subjectId === selectedSubjectId) : undefined),
    [allClassSubjects, selectedSubjectId]
  );

  const filteredSubjects = useMemo(() => {
    let base = allClassSubjects;
    if (subjectFilter === 'compulsory') {
      base = base.filter((s) => !s.isOptional);
    } else if (subjectFilter === 'optional') {
      base = base.filter((s) => Boolean(s.isOptional));
    } else if (subjectFilter === 'science' || subjectFilter === 'arts' || subjectFilter === 'commerce') {
      base = base.filter((s) => {
        const groups = s.groups && s.groups.length > 0 ? s.groups : ['common'];
        return groups.includes('common') || groups.includes(subjectFilter);
      });
    }

    const q = subjectSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) => s.title.toLowerCase().includes(q) || s.titleBn.toLowerCase().includes(q)
    );
  }, [allClassSubjects, subjectFilter, subjectSearch]);

  // Organize subjects into clear Subject Category groups when viewing All
  const categorizedSubjectGroups = useMemo(() => {
    if (subjectFilter !== 'all' || subjectSearch.trim().length > 0) {
      return null;
    }
    const compulsory: SubjectItem[] = [];
    const streamSpecific: SubjectItem[] = [];
    const optional: SubjectItem[] = [];

    for (const s of filteredSubjects) {
      if (s.isOptional) {
        optional.push(s);
      } else if (
        isGroupClass &&
        s.groups &&
        s.groups.length > 0 &&
        !s.groups.includes('common')
      ) {
        streamSpecific.push(s);
      } else {
        compulsory.push(s);
      }
    }

    const groups: Array<{ id: string; titleEn: string; titleBn: string; items: SubjectItem[] }> = [];
    if (compulsory.length > 0) {
      groups.push({
        id: 'compulsory',
        titleEn: 'Compulsory Subjects',
        titleBn: 'আবশ্যিক বিষয়সমূহ',
        items: compulsory,
      });
    }
    if (streamSpecific.length > 0) {
      groups.push({
        id: 'group',
        titleEn: 'Group / Stream Subjects (Science, Humanities & Commerce)',
        titleBn: 'বিভাগীয় বিষয়সমূহ (বিজ্ঞান, মানবিক ও ব্যবসায় শিক্ষা)',
        items: streamSpecific,
      });
    }
    if (optional.length > 0) {
      groups.push({
        id: 'optional',
        titleEn: 'Optional & Co-Curricular Subjects',
        titleBn: 'ঐচ্ছিক ও সহশিক্ষা বিষয়সমূহ',
        items: optional,
      });
    }
    return groups.length > 1 ? groups : null;
  }, [filteredSubjects, subjectFilter, subjectSearch, isGroupClass]);

  const subjectChapters = useMemo(
    () => (activeSubject ? chapters.filter((ch) => ch.subjectId === activeSubject.subjectId) : []),
    [chapters, activeSubject]
  );

  const subjectTopics = useMemo(
    () => (activeSubject ? topics.filter((tp) => tp.subjectId === activeSubject.subjectId) : []),
    [topics, activeSubject]
  );

  const subjectLessons = useMemo(
    () => (activeSubject ? lessons.filter((l) => l.subjectId === activeSubject.subjectId) : []),
    [lessons, activeSubject]
  );

  // Build distinct Sections / Topics inside the Subject (e.g. গদ্য, পদ্য, সহপাঠ, Chapters, One-Shot)
  const sectionBuckets = useMemo<SectionBucket[]>(() => {
    if (!activeSubject) return [];

    const filteredByTrack =
      trackFilter === 'basic_to_pro'
        ? subjectLessons.filter((l) => l.category !== 'one_shot')
        : trackFilter === 'one_shot'
          ? subjectLessons.filter((l) => l.category === 'one_shot')
          : subjectLessons;

    const assignedLessonIds = new Set<string>();
    const buckets: SectionBucket[] = [];

    // 1. Explicit Sections / Topics (e.g. গদ্য, পদ্য, সহপাঠ, or concept topics)
    subjectTopics.forEach((tp, idx) => {
      const matching = filteredByTrack.filter((l) => l.topicId === tp.topicId);
      matching.forEach((l) => assignedLessonIds.add(l.lessonId));
      // When in One-Shot-only filter, omit empty basic topics
      if (trackFilter === 'one_shot' && matching.length === 0) return;

      buckets.push({
        key: tp.topicId,
        kind: 'topic',
        topicId: tp.topicId,
        chapterId: tp.chapterId !== 'general' ? tp.chapterId : undefined,
        label: language === 'bn' ? `বিভাগ ${idx + 1}` : `Section ${String(idx + 1).padStart(2, '0')}`,
        title: tp.title,
        titleBn: tp.titleBn,
        description: tp.description,
        descriptionBn: tp.descriptionBn,
        lessons: matching,
      });
    });

    // 2. Chapters whose lessons aren't all covered by explicit topics above
    subjectChapters.forEach((ch, idx) => {
      const remainingInChapter = filteredByTrack.filter(
        (l) => l.chapterId === ch.chapterId && !assignedLessonIds.has(l.lessonId)
      );
      const hasChildTopics = subjectTopics.some((tp) => tp.chapterId === ch.chapterId);
      if (remainingInChapter.length === 0 && hasChildTopics) return;
      if (trackFilter === 'one_shot' && remainingInChapter.length === 0) return;

      remainingInChapter.forEach((l) => assignedLessonIds.add(l.lessonId));
      buckets.push({
        key: ch.chapterId,
        kind: 'chapter',
        chapterId: ch.chapterId,
        label: language === 'bn' ? `অধ্যায় ${idx + 1}` : `Chapter ${String(idx + 1).padStart(2, '0')}`,
        title: ch.title,
        titleBn: ch.titleBn,
        description: ch.description,
        descriptionBn: ch.descriptionBn,
        lessons: remainingInChapter,
      });
    });

    // 3. Remaining One-Shot Revision classes
    const remainingOneShots = filteredByTrack.filter(
      (l) => l.category === 'one_shot' && !assignedLessonIds.has(l.lessonId)
    );
    if (remainingOneShots.length > 0) {
      remainingOneShots.forEach((l) => assignedLessonIds.add(l.lessonId));
      buckets.push({
        key: '__oneshot',
        kind: 'oneshot',
        label: language === 'bn' ? 'রিভিশন বিভাগ' : 'Exam Revision',
        title: 'One-Shot Revision Classes',
        titleBn: 'ওয়ান-শট রিভিশন ক্লাসসমূহ',
        description: 'Complete chapter & exam-night revision lectures in one session.',
        descriptionBn: 'পরীক্ষার আগে দ্রুত ও সম্পূর্ণ অধ্যায় রিভিশনের বিশেষ ক্লাস।',
        lessons: remainingOneShots,
      });
    }

    // 4. Standalone Core & Practice classes
    const standalone = filteredByTrack.filter((l) => !assignedLessonIds.has(l.lessonId));
    if (standalone.length > 0) {
      buckets.push({
        key: '__core',
        kind: 'core',
        label: language === 'bn' ? 'মূল বিভাগ' : 'Core Section',
        title: `${activeSubject.title} — Core Classes`,
        titleBn: `${activeSubject.titleBn} — মূল ও অনুশীলন ক্লাস`,
        description: 'Direct subject classes and guided problem solving.',
        descriptionBn: 'বিষয়ভিত্তিক মূল পাঠ ও অনুশীলন ক্লাস।',
        lessons: standalone,
      });
    }

    return buckets;
  }, [activeSubject, subjectTopics, subjectChapters, subjectLessons, trackFilter, language]);

  // Keep selectedSectionKey synced with URL `?section=` or sensible default when subject changes
  useEffect(() => {
    if (!activeSubject) return;
    if (urlSection && sectionBuckets.some((b) => b.key === urlSection)) {
      setSelectedSectionKey(urlSection);
      return;
    }
    if (!sectionBuckets.some((b) => b.key === selectedSectionKey)) {
      const firstWithLessons = sectionBuckets.find((b) => b.lessons.length > 0) || sectionBuckets[0];
      setSelectedSectionKey(firstWithLessons?.key || '');
    }
  }, [activeSubject?.subjectId, urlSection, sectionBuckets, selectedSectionKey]);

  const activeSection = useMemo(
    () => sectionBuckets.find((b) => b.key === selectedSectionKey) || sectionBuckets[0],
    [sectionBuckets, selectedSectionKey]
  );

  // ============================================================================
  // GUARD: Blocked cross-class route when a student's profile is class-scoped
  // ============================================================================
  if (isBlockedOtherClass && studentScopedClass) {
    const requestedCls = classes.find((c) => c.classId === routeClassId);
    return (
      <div className="mx-auto max-w-[780px] px-4 py-14 sm:px-6">
        <div className="glass-surface rounded-3xl p-7 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7F5FF] text-[#172554] dark:bg-slate-800 dark:text-[#BFE8FF]">
            <Layers className="h-7 w-7" />
          </div>
          <h1 className="font-display mt-4 text-xl font-extrabold text-[#172033] sm:text-2xl dark:text-white">
            {language === 'bn'
              ? `আপনার প্রোফাইল বর্তমানে ${studentScopedClass.titleBn}-এর জন্য নির্ধারিত`
              : `Your Profile is Scoped to ${studentScopedClass.title}`}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#64748B] sm:text-sm dark:text-slate-300">
            {language === 'bn'
              ? `বিভ্রান্তি এড়াতে কেবল ${studentScopedClass.titleBn}-এর বিষয় ও ক্লাস দেখানো হচ্ছে। চাইলে শ্রেণি পরিবর্তন করতে পারেন।`
              : `To keep your learning focused, only ${studentScopedClass.title} subjects and lessons are shown. You can return to your class or switch your profile class anytime.`}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/classes/${studentScopedClass.classId}`)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#172554] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#263B91] dark:bg-[#BFE8FF] dark:text-[#172554]"
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {language === 'bn'
                  ? `${studentScopedClass.titleBn}-এ ফিরে যান`
                  : `Go to ${studentScopedClass.title}`}
              </span>
            </button>
            {requestedCls && (
              <button
                type="button"
                onClick={() =>
                  void switchStudentClass(requestedCls.classId).then(() =>
                    navigate(`/classes/${requestedCls.classId}`)
                  )
                }
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#172554]/20 bg-white px-5 py-2.5 text-xs font-bold text-[#172554] hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>
                  {language === 'bn'
                    ? `${requestedCls.titleBn}-এ শ্রেণি পরিবর্তন করুন`
                    : `Switch to ${requestedCls.title}`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VIEW 0: CLASS PICKER (/classes only when no dedicated student class is active)
  // ============================================================================
  if (!activeClass) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 pb-16 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#172554]/15 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t(language, 'navHome')}</span>
        </button>

        <div className="mt-5">
          <h1 className="font-display text-2xl font-extrabold text-[#172033] sm:text-3xl dark:text-white">
            {language === 'bn' ? 'তোমার শ্রেণি নির্বাচন করো (৬ষ্ঠ – ১০ম)' : 'Select Your Class (Class 6 – 10)'}
          </h1>
          <p className="mt-1 text-xs text-[#64748B] sm:text-sm dark:text-slate-400">
            {language === 'bn'
              ? 'যেকোনো শ্রেণি বাছাই করলেই সকল আবশ্যিক ও ঐচ্ছিক বিষয় দেখা যাবে'
              : 'Pick your class to directly access all compulsory and optional NCTB subjects.'}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {classes.map((cls, idx) => {
            const meta = getClassMeta(cls.classId);
            const subjCount = subjects.filter((s) => s.classId === cls.classId).length;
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
                        className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${meta.gradient} font-display font-mono-nums text-xl font-black text-white shadow-sm`}
                      >
                        {meta.numeral}
                      </span>
                      <span className="text-[11px] font-semibold text-[#263B91] dark:text-[#BFE8FF]">
                        {language === 'bn' ? meta.levelBn : meta.levelEn}
                      </span>
                    </div>
                    <h2 className="font-display mt-4 text-lg font-extrabold text-[#172033] dark:text-white">
                      {language === 'bn' ? cls.titleBn : cls.title}
                    </h2>
                    <p className="mt-1 font-mono-nums text-xs text-[#64748B] dark:text-slate-400">
                      {subjCount} {language === 'bn' ? 'টি বিষয়' : 'subjects'}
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
      </div>
    );
  }

  // Helper to render Subject Card cleanly
  const renderSubjectCard = (subj: SubjectItem, idx: number) => {
    const { icon: Icon, badgeClass } = getSubjectVisual(subj.subjectId, subj.title);
    const lessonCount = lessons.filter((l) => l.subjectId === subj.subjectId).length;
    const subjTopics = topics.filter((tp) => tp.subjectId === subj.subjectId);
    const subjChapters = chapters.filter((ch) => ch.subjectId === subj.subjectId);
    const sectionCount = subjTopics.length > 0 ? subjTopics.length : subjChapters.length;
    const targetHref = `/classes/${activeClass.classId}/${subj.subjectId}${
      trackFilter !== 'all' ? `?cat=${trackFilter}` : ''
    }`;

    return (
      <ScrollReveal key={subj.subjectId} variant="card" delay={(idx % 8) * 45} className="h-full">
        <button
          type="button"
          onClick={() => navigate(targetHref)}
          className="glass-surface group flex h-full w-full flex-col justify-between rounded-2xl p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#263B91]/45 hover:shadow-md active:scale-[0.98]"
        >
        <div className="flex items-start justify-between gap-2">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105 ${badgeClass}`}
          >
            <Icon className="h-6 w-6" />
          </div>
          <div className="flex flex-col items-end gap-1">
            {subj.isOptional && (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                {language === 'bn' ? 'ঐচ্ছিক' : 'Optional'}
              </span>
            )}
            <span className="font-mono-nums text-[11px] font-bold text-[#263B91] dark:text-[#BFE8FF]">
              {lessonCount} {language === 'bn' ? 'ক্লাস' : lessonCount === 1 ? 'class' : 'classes'}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <h2 className="font-display text-base font-extrabold text-[#172033] transition-colors group-hover:text-[#263B91] dark:text-white dark:group-hover:text-[#BFE8FF]">
            {language === 'bn' ? subj.titleBn : subj.title}
          </h2>
          <p className="mt-0.5 text-xs font-medium text-[#64748B] dark:text-slate-400">
            {language === 'bn' ? subj.title : subj.titleBn}
          </p>
          {subjTopics.length > 0 && (
            <p className="mt-2 line-clamp-1 text-[11px] font-medium text-[#263B91] dark:text-[#BFE8FF]">
              {subjTopics.map((tp) => (language === 'bn' ? tp.titleBn : tp.title)).join(' · ')}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#172554]/10 pt-3 text-xs font-bold text-[#64748B] group-hover:text-[#172554] dark:border-white/10 dark:text-slate-400 dark:group-hover:text-[#BFE8FF]">
          <span>
            {sectionCount > 0
              ? language === 'bn'
                ? `${sectionCount}টি বিভাগ/অধ্যায়`
                : `${sectionCount} Sections / Chapters`
              : language === 'bn'
                ? 'ক্লাসসমূহ দেখুন'
                : 'Explore Classes'}
          </span>
          <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </div>
        </button>
      </ScrollReveal>
    );
  };

  // ============================================================================
  // VIEW 1: SUBJECT CATEGORIES GRID (Organized by Category, Scoped to Class)
  // ============================================================================
  if (!activeSubject) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-6 pb-16 sm:px-6 lg:px-8">
        {/* Back + Breadcrumbs + Search */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(studentScopedClassId ? '/' : '/classes')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#172554]/15 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#172554] shadow-xs hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>
                {studentScopedClassId
                  ? t(language, 'navHome')
                  : language === 'bn'
                    ? 'সকল শ্রেণি'
                    : 'Classes'}
              </span>
            </button>

            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#263B91] dark:text-[#BFE8FF]">
                <span>{language === 'bn' ? activeClass.titleBn : activeClass.title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">
                  {filteredSubjects.length} {language === 'bn' ? 'বিষয়' : 'subjects'}
                </span>
              </div>
              <h1 className="font-display mt-0.5 text-xl font-extrabold text-[#172033] sm:text-2xl dark:text-white">
                {language === 'bn'
                  ? 'বিষয়ের ক্যাটাগরি থেকে বিষয় বাছাই করো'
                  : 'Browse Subjects by Category'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
              <input
                type="search"
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                placeholder={language === 'bn' ? 'বিষয় খুঁজুন...' : 'Search subject...'}
                className="w-full rounded-xl border border-[#172554]/15 bg-white/90 py-2.5 pl-9 pr-3.5 text-base sm:text-xs text-[#172033] placeholder:text-[#64748B] focus:border-[#263B91] focus:outline-none dark:border-white/15 dark:bg-slate-900/85 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Category Filter Pills + Class Scope Indicator / Switcher */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(
              [
                ['all', language === 'bn' ? 'সকল বিষয়' : 'All Categories'],
                ['compulsory', language === 'bn' ? 'আবশ্যিক' : 'Compulsory'],
                ['optional', language === 'bn' ? 'ঐচ্ছিক' : 'Optional'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubjectFilter(id)}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                  subjectFilter === id
                    ? 'bg-[#172554] text-white shadow-xs dark:bg-[#BFE8FF] dark:text-[#172554]'
                    : 'border border-[#172554]/15 bg-white/80 text-[#64748B] hover:text-[#172554] dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}

            {isGroupClass &&
              GROUP_OPTIONS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSubjectFilter(grp.id)}
                  className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                    subjectFilter === grp.id
                      ? 'bg-[#172554] text-white shadow-xs dark:bg-[#BFE8FF] dark:text-[#172554]'
                      : 'border border-[#172554]/15 bg-white/80 text-[#64748B] hover:text-[#172554] dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-300'
                  }`}
                >
                  {language === 'bn' ? grp.titleBn : grp.titleEn}
                </button>
              ))}
          </div>

          {studentScopedClassId ? (
            <div className="inline-flex items-center gap-2 self-start rounded-2xl border border-[#172554]/12 bg-white px-3.5 py-1.5 dark:border-white/10 dark:bg-[#0F1736]">
              <span className="text-xs font-bold text-[#172554] dark:text-[#BFE8FF]">
                {language === 'bn' ? activeClass.titleBn : activeClass.title}
              </span>
              <button
                type="button"
                onClick={openOnboardingModal}
                className="inline-flex items-center gap-1 rounded-xl bg-[#E7F5FF] px-2.5 py-1 text-[11px] font-bold text-[#263B91] hover:bg-[#BFE8FF] dark:bg-slate-800 dark:text-[#BFE8FF]"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{language === 'bn' ? 'শ্রেণি পরিবর্তন' : 'Change Class'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-nowrap gap-1 overflow-x-auto no-scrollbar rounded-2xl border border-[#172554]/10 bg-white p-1 sm:flex-wrap dark:border-white/10 dark:bg-[#0F1736]">
              {classes.map((cls) => (
                <button
                  key={cls.classId}
                  type="button"
                  onClick={() => navigate(`/classes/${cls.classId}`)}
                  className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition whitespace-nowrap active:scale-95 ${
                    activeClass.classId === cls.classId
                      ? 'bg-[#172554] text-white dark:bg-[#BFE8FF] dark:text-[#172554]'
                      : 'text-[#64748B] hover:text-[#172554] dark:text-slate-300'
                  }`}
                >
                  {language === 'bn' ? cls.titleBn : cls.title}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Subjects Organized by Categories */}
        <div key={`${activeClass.classId}-${subjectFilter}`} className="tab-panel-enter">
        {filteredSubjects.length === 0 ? (
          <div className="glass-surface mt-6 rounded-3xl p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
            {language === 'bn' ? 'কোনো বিষয় পাওয়া যায়নি।' : 'No subjects matched your filter.'}
          </div>
        ) : categorizedSubjectGroups ? (
          <div className="mt-6 space-y-8">
            {categorizedSubjectGroups.map((group) => (
              <section key={group.id}>
                <ScrollReveal variant="soft">
                  <div className="mb-3 flex items-center justify-between border-b border-[#172554]/10 pb-2 dark:border-white/10">
                    <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#263B91] dark:text-[#BFE8FF]">
                      {language === 'bn' ? group.titleBn : group.titleEn}
                    </h2>
                    <span className="font-mono-nums text-xs font-semibold text-[#64748B] dark:text-slate-400">
                      {group.items.length}
                    </span>
                  </div>
                </ScrollReveal>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {group.items.map((subj, idx) => renderSubjectCard(subj, idx))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredSubjects.map((subj, idx) => renderSubjectCard(subj, idx))}
          </div>
        )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // VIEW 2: INSIDE SUBJECT — DISTINCT SECTIONS / TOPICS -> INDIVIDUAL CLASSES
  // Clicking any section/topic shows all individual classes in that section.
  // Clicking any specific class opens /lesson/:lessonId (Class View + Related Classes).
  // ============================================================================
  const { icon: SubjectIcon, badgeClass: subjectBadgeClass } = getSubjectVisual(
    activeSubject.subjectId,
    activeSubject.title
  );

  const sectionLessons = activeSection?.lessons || [];

  return (
    <div key={activeSubject.subjectId} className="tab-panel-enter mx-auto max-w-[1280px] px-4 py-6 pb-16 sm:px-6 lg:px-8">
      {/* Top Subject Header + Track Filter */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => navigate(`/classes/${activeClass.classId}`)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#172554]/15 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#172554] shadow-xs hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{language === 'bn' ? 'বিষয়সমূহ' : 'Subjects'}</span>
          </button>

          <div className="flex items-center gap-3">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${subjectBadgeClass}`}>
              <SubjectIcon className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#263B91] dark:text-[#BFE8FF]">
                <span>{language === 'bn' ? activeClass.titleBn : activeClass.title}</span>
                {activeSubject.isOptional && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      {language === 'bn' ? 'ঐচ্ছিক বিষয়' : 'Optional'}
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-display mt-0.5 text-xl font-extrabold text-[#172033] sm:text-2xl dark:text-white">
                {language === 'bn' ? activeSubject.titleBn : activeSubject.title}{' '}
                <span className="text-sm font-medium text-[#64748B] dark:text-slate-400">
                  ({language === 'bn' ? activeSubject.title : activeSubject.titleBn})
                </span>
              </h1>
            </div>
          </div>
        </div>

        {/* Track Filter Switcher */}
        <div className="inline-flex self-start rounded-2xl border border-[#172554]/10 bg-white p-1.5 sm:self-auto dark:border-white/10 dark:bg-[#0F1736]">
          {(
            [
              ['all', language === 'bn' ? 'সকল বিভাগ' : 'All Sections', Layers],
              ['basic_to_pro', language === 'bn' ? 'বেসিক থেকে প্রো' : 'Basic to Pro', BookOpen],
              ['one_shot', language === 'bn' ? 'ওয়ান-শট' : 'One-Shot', Zap],
            ] as const
          ).map(([id, label, IconComp]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTrackFilter(id)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                trackFilter === id
                  ? 'bg-[#172554] text-white shadow-xs dark:bg-[#BFE8FF] dark:text-[#172554]'
                  : 'text-[#64748B] hover:text-[#172554] dark:text-slate-300'
              }`}
            >
              <IconComp className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 1 inside Subject: Distinct Sections / Topics Grid */}
      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
            {language === 'bn'
              ? `বিভাগ ও টপিকসমূহ (${sectionBuckets.length}) — যেকোনো একটি নির্বাচন করুন`
              : `Sections & Topics (${sectionBuckets.length}) — Click Any Section to View Classes`}
          </h2>
          <button
            type="button"
            onClick={() => openAiWithLesson(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#263B91] hover:underline dark:text-[#BFE8FF]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{language === 'bn' ? 'এই বিষয়ে AI টিউটর' : 'Ask AI Tutor'}</span>
          </button>
        </div>

        {sectionBuckets.length === 0 ? (
          <div className="glass-surface mt-4 rounded-3xl p-8 text-center">
            <Video className="mx-auto mb-3 h-10 w-10 text-[#263B91]/40 dark:text-[#BFE8FF]/40" />
            <p className="font-display text-base font-bold text-[#172033] dark:text-white">
              {language === 'bn'
                ? 'এই বিষয়ে এখনো কোনো বিভাগ বা ক্লাস যুক্ত হয়নি'
                : 'No sections or classes published for this subject yet'}
            </p>
            <button
              type="button"
              onClick={() => openAiWithLesson(null)}
              className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-bold text-white dark:bg-[#BFE8FF] dark:text-[#172554]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{language === 'bn' ? 'AI টিউটরের সাথে শিখুন' : 'Learn with AI Tutor'}</span>
            </button>
          </div>
        ) : (
          <div key={trackFilter} className="tab-panel-enter mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sectionBuckets.map((sec, idx) => {
              const isSelected = activeSection?.key === sec.key;
              const isBookmarked =
                sec.chapterId &&
                bookmarks.some((b) => b.itemId === sec.chapterId && b.itemType === 'chapter');
              return (
                <ScrollReveal key={sec.key} variant="card" delay={(idx % 6) * 45} className="h-full">
                  <div
                    className={`flex h-full items-start justify-between gap-2 rounded-2xl border p-4 transition-all duration-200 ${
                      isSelected
                        ? 'border-[#172554] bg-[#E7F5FF] shadow-sm ring-2 ring-[#263B91]/25 dark:border-[#BFE8FF] dark:bg-slate-800/95'
                        : 'border-[#172554]/12 bg-white/85 hover:-translate-y-0.5 hover:border-[#263B91]/45 dark:border-white/10 dark:bg-slate-900/70'
                    }`}
                  >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSectionKey(sec.key);
                      navigate(
                        `/classes/${activeClass.classId}/${activeSubject.subjectId}?section=${encodeURIComponent(sec.key)}`
                      );
                    }}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#263B91] dark:text-[#BFE8FF]">
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>{sec.label}</span>
                      </span>
                      <span className="font-mono-nums rounded-lg bg-white/90 px-2 py-0.5 text-[11px] font-bold text-[#172554] dark:bg-slate-900 dark:text-[#BFE8FF]">
                        {sec.lessons.length}{' '}
                        {language === 'bn' ? 'ক্লাস' : sec.lessons.length === 1 ? 'Class' : 'Classes'}
                      </span>
                    </div>
                    <h3 className="font-display mt-2 text-base font-extrabold text-[#172033] dark:text-white">
                      {language === 'bn' ? sec.titleBn || sec.title : sec.title}
                    </h3>
                    {(sec.description || sec.descriptionBn) && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#64748B] dark:text-slate-400">
                        {language === 'bn' ? sec.descriptionBn || sec.description : sec.description}
                      </p>
                    )}
                  </button>

                  {sec.chapterId && (
                    <button
                      type="button"
                      onClick={() =>
                        void toggleBookmark(
                          sec.chapterId!,
                          'chapter',
                          language === 'bn' ? sec.titleBn : sec.title
                        )
                      }
                      aria-label="Bookmark section"
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                        isBookmarked
                          ? 'bg-[#172554] text-white dark:bg-[#BFE8FF] dark:text-[#172554]'
                          : 'text-[#64748B] hover:bg-white dark:text-slate-400'
                      }`}
                    >
                    <Bookmark className="h-3.5 w-3.5" />
                    </button>
                  )}
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        )}
      </section>

      {/* Step 2 inside Subject: All Individual Classes Belonging to Selected Section/Topic */}
      {activeSection && (
        <section className="mt-8">
          <div key={activeSection.key} className="smooth-fade-in glass-surface rounded-3xl p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172554]/10 pb-4 dark:border-white/10">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#263B91] dark:text-[#BFE8FF]">
                  {activeSection.label} ·{' '}
                  {language === 'bn' ? activeSubject.titleBn : activeSubject.title}
                </p>
                <h2 className="font-display mt-1 text-xl font-extrabold text-[#172033] dark:text-white">
                  {language === 'bn'
                    ? `${activeSection.titleBn || activeSection.title} — সকল ক্লাস (${sectionLessons.length})`
                    : `${activeSection.title} — Individual Classes (${sectionLessons.length})`}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => openAiWithLesson(sectionLessons[0] || null)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#172554]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#172554] hover:bg-[#E7F5FF] dark:border-white/15 dark:bg-slate-800 dark:text-[#BFE8FF]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{language === 'bn' ? 'এই বিভাগ নিয়ে AI-কে জিজ্ঞাসা করুন' : 'Ask AI About Section'}</span>
              </button>
            </div>

            {sectionLessons.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[#172554]/20 p-8 text-center dark:border-white/15">
                <Video className="mx-auto mb-2.5 h-9 w-9 text-[#263B91]/40 dark:text-[#BFE8FF]/40" />
                <p className="text-sm font-semibold text-[#172033] dark:text-white">
                  {language === 'bn'
                    ? 'এই বিভাগে এখনো ভিডিও ক্লাস আপলোড হয়নি'
                    : 'No individual classes uploaded in this section yet'}
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  {language === 'bn'
                    ? 'অন্য কোনো বিভাগ নির্বাচন করুন অথবা AI টিউটরের মাধ্যমে এই টপিক বুঝে নিন।'
                    : 'Choose another section above or ask our AI Tutor to explain this topic.'}
                </p>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sectionLessons.map((les, idx) => {
                  const isCompleted = progressList.some(
                    (p) => p.lessonId === les.lessonId && p.completed
                  );
                  const isBookmarked = bookmarks.some(
                    (b) => b.itemId === les.lessonId && b.itemType === 'lesson'
                  );
                  const matchedQuiz = quizzes.find(
                    (q) => q.lessonId === les.lessonId && !q.quizId.startsWith('quiz_ai_')
                  );
                  const quizCount = matchedQuiz?.questions?.length || 0;
                  const pdfCount = resources.filter((r) => r.lessonId === les.lessonId).length;
                  const isOfflineReady = Boolean(savedOfflineMap[les.lessonId]);

                  return (
                    <ScrollReveal key={les.lessonId} variant="card" delay={(idx % 6) * 50} className="h-full">
                      <div className="group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#172554]/12 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#263B91]/45 hover:shadow-md dark:border-white/10 dark:bg-slate-900/75">
                      <button
                        type="button"
                        onClick={() => navigate(`/lesson/${les.lessonId}`)}
                        className="flex flex-1 flex-col text-left"
                      >
                        <div className="relative aspect-video w-full overflow-hidden bg-[#091332]">
                          <img
                            src={getYouTubeThumbnail(les.youtubeUrl, les.thumbnailUrl)}
                            alt={language === 'bn' ? les.titleBn : les.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover opacity-90 transition duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                          <span className="absolute left-3 top-3 rounded-lg bg-[#172554]/90 px-2.5 py-1 font-mono-nums text-[10px] font-bold text-white">
                            {language === 'bn' ? `ক্লাস ${idx + 1}` : `Class ${idx + 1}`}
                          </span>
                          {les.category === 'one_shot' && (
                            <span className="absolute right-3 top-3 rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#172554]">
                              One-Shot
                            </span>
                          )}
                          <div className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-[#172554] shadow-md transition group-hover:scale-105">
                            <Play className="h-4 w-4 fill-current" />
                          </div>
                          {isCompleted && (
                            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{t(language, 'completed')}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex-1 p-4">
                          <h3 className="font-display line-clamp-2 text-sm font-extrabold text-[#172033] group-hover:text-[#263B91] dark:text-white dark:group-hover:text-[#BFE8FF]">
                            {language === 'bn' ? les.titleBn || les.title : les.title}
                          </h3>
                          {(les.description || les.descriptionBn) && (
                            <p className="mt-1.5 line-clamp-2 text-xs text-[#64748B] dark:text-slate-400">
                              {language === 'bn'
                                ? les.descriptionBn || les.description
                                : les.description}
                            </p>
                          )}
                          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {les.durationMinutes || 15} {t(language, 'minutes')}
                            </span>
                            {quizCount > 0 && (
                              <span>· {quizCount} MCQ</span>
                            )}
                            {pdfCount > 0 && (
                              <span>· {pdfCount} PDF</span>
                            )}
                            {isOfflineReady && (
                              <span className="text-emerald-600 dark:text-emerald-400">· Offline Ready</span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center justify-between border-t border-[#172554]/10 px-4 py-2.5 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => navigate(`/lesson/${les.lessonId}`)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172554] hover:text-[#263B91] dark:text-[#BFE8FF]"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>{language === 'bn' ? 'ক্লাস দেখুন' : 'Watch Class'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            hasStudentAccess
                              ? void toggleBookmark(
                                  les.lessonId,
                                  'lesson',
                                  language === 'bn' ? les.titleBn : les.title
                                )
                              : navigate('/login')
                          }
                          aria-label="Bookmark class"
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
                            isBookmarked
                              ? 'bg-[#172554] text-white dark:bg-[#BFE8FF] dark:text-[#172554]'
                              : 'text-[#64748B] hover:bg-[#E7F5FF] dark:text-slate-400'
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      </div>
                    </ScrollReveal>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
