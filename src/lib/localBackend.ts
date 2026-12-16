import { buildInitialSeedData, DEFAULT_APP_SETTINGS } from './defaultCurriculum';
import { createClientId } from './utils';
import type {
  AccountStatus,
  ActivityLog,
  AdminAccount,
  Announcement,
  AppSettings,
  BookmarkItem,
  CategoryItem,
  ChapterItem,
  ClassItem,
  Language,
  LessonItem,
  MatchedStudyResource,
  QuizAttempt,
  QuizItem,
  ResourceItem,
  StudentNote,
  StudentProgress,
  StudentSignupNotification,
  SubjectItem,
  TopicItem,
  UserProfile,
  ViewerStatus,
  VisitorDeviceType,
  VisitorRecord,
} from '../types';

const STUDENTS_STORAGE_KEY = 'asa_local_students_v1';
const ACTIVE_STUDENT_UID_KEY = 'asa_local_student_uid_v1';
const STUDENT_NOTIFICATIONS_STORAGE_KEY = 'asa_local_student_notifications_v1';
const ADMIN_AUTH_STORAGE_KEY = 'asa_local_admin_auth_v1';
const ADMIN_SESSION_STORAGE_KEY = 'asa_local_admin_session_v1';
const CO_ADMINS_STORAGE_KEY = 'asa_local_co_admins_v1';
const CONTENT_OVERRIDES_KEY = 'asa_local_content_v1';
const VISITORS_STORAGE_KEY = 'asa_local_visitors_v1';

const DEFAULT_ADMIN_ACCESS_PASSWORD = 'ASA@Admin2026!';

interface LocalStudentBundle {
  passcodeKey: string;
  profile: UserProfile;
  progressList: StudentProgress[];
  bookmarks: BookmarkItem[];
  notes: StudentNote[];
  quizAttempts: QuizAttempt[];
}

interface LocalCoAdminRecord extends AdminAccount {
  passcodeKey: string;
}

interface LocalContentOverrides {
  settings?: AppSettings;
  upserts: Record<string, Record<string, Record<string, unknown>>>;
  deletes: Record<string, string[]>;
  activityLogs: ActivityLog[];
}

async function sha256Hex(input: string): Promise<string> {
  const clean = input.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(`asa-learn-v1:${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

export function normalizeStudentName(name: string): string {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function loadStudentsMap(): Record<string, LocalStudentBundle> {
  return readJson<Record<string, LocalStudentBundle>>(STUDENTS_STORAGE_KEY, {});
}

function saveStudentsMap(map: Record<string, LocalStudentBundle>): void {
  writeJson(STUDENTS_STORAGE_KEY, map);
}

export function localListStudentNotifications(): StudentSignupNotification[] {
  return readJson<StudentSignupNotification[]>(STUDENT_NOTIFICATIONS_STORAGE_KEY, []);
}

export function localRecordStudentNotification(profile: UserProfile, source = 'student_registration'): void {
  const existing = localListStudentNotifications();
  if (existing.some((n) => n.studentUid === profile.uid)) return;
  const notif: StudentSignupNotification = {
    notifId: `notif_${profile.uid}`,
    studentUid: profile.uid,
    studentId: profile.studentId,
    fullName: profile.fullName,
    classId: profile.classId,
    ...(profile.email ? { email: profile.email } : {}),
    source,
    read: false,
    createdAt: new Date().toISOString(),
  };
  writeJson(STUDENT_NOTIFICATIONS_STORAGE_KEY, [notif, ...existing].slice(0, 200));
}

export function localMarkStudentNotificationsRead(notifId?: string): StudentSignupNotification[] {
  const existing = localListStudentNotifications();
  const next =
    !notifId || notifId === 'all'
      ? existing.map((n) => ({ ...n, read: true }))
      : existing.map((n) => (n.notifId === notifId ? { ...n, read: true } : n));
  writeJson(STUDENT_NOTIFICATIONS_STORAGE_KEY, next);
  return next;
}

// ============================================================================
// STUDENT PROFILE PERSISTENCE (ZERO BILLING / ZERO OTP)
// ============================================================================
export async function localMirrorStudentState(
  payload: {
    profile: UserProfile;
    progressList?: StudentProgress[];
    bookmarks?: BookmarkItem[];
    notes?: StudentNote[];
    quizAttempts?: QuizAttempt[];
  },
  rawPassword?: string
): Promise<void> {
  if (!payload.profile?.uid) return;
  const map = loadStudentsMap();
  const isLegacyPasscodeProfile = !payload.profile.authProvider || payload.profile.authProvider === 'passcode';
  const targetNameKey = normalizeStudentName(payload.profile.fullName);
  if (isLegacyPasscodeProfile && targetNameKey) {
    for (const [uidKey, entry] of Object.entries(map)) {
      const entryIsPasscode = !entry.profile?.authProvider || entry.profile.authProvider === 'passcode';
      if (
        uidKey !== payload.profile.uid &&
        entryIsPasscode &&
        normalizeStudentName(entry.profile?.fullName || '') === targetNameKey
      ) {
        delete map[uidKey];
      }
    }
  }
  const existing = map[payload.profile.uid];
  const passcodeKey = rawPassword
    ? await sha256Hex(rawPassword)
    : existing?.passcodeKey || '';

  map[payload.profile.uid] = {
    passcodeKey,
    profile: payload.profile,
    progressList: payload.progressList ?? existing?.progressList ?? [],
    bookmarks: payload.bookmarks ?? existing?.bookmarks ?? [],
    notes: payload.notes ?? existing?.notes ?? [],
    quizAttempts: payload.quizAttempts ?? existing?.quizAttempts ?? [],
  };
  saveStudentsMap(map);
  try {
    localStorage.setItem(ACTIVE_STUDENT_UID_KEY, payload.profile.uid);
    if (!existing) {
      const overrides = loadContentOverrides();
      const nowIso = new Date().toISOString();
      overrides.activityLogs = [
        {
          logId: createClientId('log'),
          actorId: payload.profile.uid,
          actorName: payload.profile.fullName,
          action: payload.profile.authProvider && payload.profile.authProvider !== 'passcode' ? 'STUDENT_LOGIN' : 'STUDENT_LOGIN',
          target: `${payload.profile.studentId} (${payload.profile.classId})`,
          timestamp: nowIso,
        },
        ...(overrides.activityLogs || []),
      ].slice(0, 120);
      saveContentOverrides(overrides);
    }
  } catch {
    // ignore
  }
}

export async function localCreateStudentProfile(payload: {
  fullName: string;
  classId: string;
  preferredLanguage: Language;
  password: string;
}) {
  const cleanName = payload.fullName.trim().replace(/\s+/g, ' ');
  const cleanPass = payload.password.trim();
  if (cleanName.length < 2 || cleanPass.length < 4) {
    throw new Error('Name (min 2 characters) and a password (min 4 characters) are required.');
  }

  const nameKey = normalizeStudentName(cleanName);
  const passcodeKey = await sha256Hex(cleanPass);
  const map = loadStudentsMap();
  const duplicateName = Object.values(map).find(
    (s) => normalizeStudentName(s.profile?.fullName || '') === nameKey
  );
  if (duplicateName) {
    throw new Error(
      'An account with this exact name already exists. Please log in instead with your Name and Password.'
    );
  }

  const uid = createClientId('stu');
  const studentNum = Math.floor(1000 + Math.random() * 9000);
  const now = new Date().toISOString();

  const bundle: LocalStudentBundle = {
    passcodeKey,
    profile: {
      uid,
      studentId: `ASA-${studentNum}`,
      fullName: cleanName.slice(0, 120),
      classId: payload.classId || 'class-9',
      preferredLanguage: payload.preferredLanguage === 'bn' ? 'bn' : 'en',
      preferredTheme: 'light',
      role: 'student',
      accountStatus: 'active',
      dailyGoalMinutes: 45,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      lastActiveAt: now,
    },
    progressList: [],
    bookmarks: [],
    notes: [],
    quizAttempts: [],
  };

  map[uid] = bundle;
  saveStudentsMap(map);
  localStorage.setItem(ACTIVE_STUDENT_UID_KEY, uid);
  localRecordStudentNotification(bundle.profile, 'student_registration');

  return {
    profile: bundle.profile,
    progressList: bundle.progressList,
    bookmarks: bundle.bookmarks,
    notes: bundle.notes,
    quizAttempts: bundle.quizAttempts,
  };
}

export async function localUnlockStudentProfile(fullName: string, password: string) {
  const cleanName = fullName.trim().replace(/\s+/g, ' ');
  const cleanPass = password.trim();
  if (!cleanName || !cleanPass) {
    throw new Error('Please enter both your Name and Password.');
  }
  const nameKey = normalizeStudentName(cleanName);
  const passcodeKey = await sha256Hex(cleanPass);
  const map = loadStudentsMap();
  const match = Object.values(map).find(
    (s) => normalizeStudentName(s.profile?.fullName || '') === nameKey
  );

  if (!match) {
    throw new Error(
      'No student account found with this exact name. Please check your spelling or create a new account.'
    );
  }

  if (match.passcodeKey !== passcodeKey) {
    throw new Error('Incorrect password for this student account.');
  }

  if (match.profile.accountStatus === 'banned') {
    throw new Error('Your account has been banned by an administrator and cannot access ASA,LEARN.');
  }

  if (match.profile.accountStatus === 'suspended') {
    throw new Error('This student account has been suspended by an administrator.');
  }

  const now = new Date().toISOString();
  match.profile.lastLoginAt = now;
  match.profile.lastActiveAt = now;
  match.profile.updatedAt = now;
  map[match.profile.uid] = match;
  saveStudentsMap(map);
  localStorage.setItem(ACTIVE_STUDENT_UID_KEY, match.profile.uid);

  const overrides = loadContentOverrides();
  overrides.activityLogs.unshift({
    logId: createClientId('log'),
    actorId: match.profile.uid,
    actorName: match.profile.fullName,
    action: 'STUDENT_LOGIN',
    target: `${match.profile.studentId} (${match.profile.classId})`,
    timestamp: now,
  });
  overrides.activityLogs = overrides.activityLogs.slice(0, 120);
  saveContentOverrides(overrides);

  return {
    profile: match.profile,
    progressList: match.progressList,
    bookmarks: match.bookmarks,
    notes: match.notes,
    quizAttempts: match.quizAttempts,
  };
}

export function localGetCurrentStudent() {
  const activeUid = localStorage.getItem(ACTIVE_STUDENT_UID_KEY);
  if (!activeUid) return null;
  const map = loadStudentsMap();
  const bundle = map[activeUid];
  if (!bundle) return null;
  return {
    profile: bundle.profile,
    progressList: bundle.progressList,
    bookmarks: bundle.bookmarks,
    notes: bundle.notes,
    quizAttempts: bundle.quizAttempts,
  };
}

export function localLogoutStudent(): void {
  try {
    localStorage.removeItem(ACTIVE_STUDENT_UID_KEY);
  } catch {
    // ignore
  }
}

export function localUpdateStudentProfile(
  patch: Partial<
    Pick<
      UserProfile,
      'fullName' | 'classId' | 'preferredLanguage' | 'preferredTheme' | 'dailyGoalMinutes' | 'preferredGroup'
    >
  >
): UserProfile | null {
  const activeUid = localStorage.getItem(ACTIVE_STUDENT_UID_KEY);
  if (!activeUid) return null;
  const map = loadStudentsMap();
  const bundle = map[activeUid];
  if (!bundle || bundle.profile.accountStatus === 'banned') return null;

  const cleanNextName = patch.fullName !== undefined ? patch.fullName.trim().replace(/\s+/g, ' ') : undefined;
  if (cleanNextName && cleanNextName.length >= 2) {
    const isPasscodeAccount = !bundle.profile.authProvider || bundle.profile.authProvider === 'passcode';
    if (isPasscodeAccount) {
      const nextKey = normalizeStudentName(cleanNextName);
      const dup = Object.values(map).find(
        (s) =>
          s.profile.uid !== activeUid &&
          (!s.profile.authProvider || s.profile.authProvider === 'passcode') &&
          normalizeStudentName(s.profile.fullName) === nextKey
      );
      if (dup) {
        throw new Error('Another student account already uses this exact name.');
      }
    }
  }

  const now = new Date().toISOString();
  const nextProfile: UserProfile = {
    ...bundle.profile,
    ...(cleanNextName && cleanNextName.length >= 2 ? { fullName: cleanNextName.slice(0, 120) } : {}),
    ...(patch.classId !== undefined ? { classId: patch.classId } : {}),
    ...(patch.preferredLanguage !== undefined ? { preferredLanguage: patch.preferredLanguage } : {}),
    ...(patch.preferredTheme !== undefined ? { preferredTheme: patch.preferredTheme } : {}),
    ...(patch.dailyGoalMinutes !== undefined ? { dailyGoalMinutes: patch.dailyGoalMinutes } : {}),
    ...(patch.preferredGroup !== undefined && patch.preferredGroup !== null
      ? { preferredGroup: patch.preferredGroup }
      : {}),
    lastActiveAt: now,
    updatedAt: now,
  };
  if (
    patch.preferredGroup === null ||
    (patch.classId !== undefined && patch.classId !== 'class-9' && patch.classId !== 'class-10')
  ) {
    delete nextProfile.preferredGroup;
  }
  bundle.profile = nextProfile;
  map[activeUid] = bundle;
  saveStudentsMap(map);
  return bundle.profile;
}

export function localRecordProgress(payload: {
  lessonId: string;
  classId: string;
  subjectId: string;
  chapterId: string;
  completed: boolean;
}) {
  const activeUid = localStorage.getItem(ACTIVE_STUDENT_UID_KEY);
  if (!activeUid) return null;
  const map = loadStudentsMap();
  const bundle = map[activeUid];
  if (!bundle || bundle.profile.accountStatus === 'banned') return null;

  const now = new Date().toISOString();
  const existingIdx = bundle.progressList.findIndex((p) => p.lessonId === payload.lessonId);
  const existing = existingIdx >= 0 ? bundle.progressList[existingIdx] : undefined;
  const wasCompleted = Boolean(existing?.completed);
  const nextCompleted = typeof payload.completed === 'boolean' ? payload.completed : wasCompleted;

  const progressId = `${activeUid}_${payload.lessonId}`;
  const entry: StudentProgress = {
    progressId,
    studentId: activeUid,
    lessonId: payload.lessonId,
    classId: payload.classId,
    subjectId: payload.subjectId,
    chapterId: payload.chapterId,
    completed: nextCompleted,
    ...(nextCompleted ? { completedAt: existing?.completedAt || now } : {}),
    lastViewedAt: now,
  };

  if (existingIdx >= 0) {
    bundle.progressList[existingIdx] = entry;
  } else {
    bundle.progressList.unshift(entry);
  }

  bundle.profile.lastActiveAt = now;
  bundle.profile.updatedAt = now;
  map[activeUid] = bundle;
  saveStudentsMap(map);
  return { profile: bundle.profile, progressList: bundle.progressList };
}

export function localToggleBookmark(itemId: string, itemType: BookmarkItem['itemType'], title: string) {
  const activeUid = localStorage.getItem(ACTIVE_STUDENT_UID_KEY);
  if (!activeUid) return null;
  const map = loadStudentsMap();
  const bundle = map[activeUid];
  if (!bundle || bundle.profile.accountStatus === 'banned') return null;

  const exists = bundle.bookmarks.find((b) => b.itemId === itemId && b.itemType === itemType);
  if (exists) {
    bundle.bookmarks = bundle.bookmarks.filter((b) => !(b.itemId === itemId && b.itemType === itemType));
  } else {
    bundle.bookmarks.unshift({
      bookmarkId: createClientId('bmk'),
      studentId: activeUid,
      itemId,
      itemType,
      title: title.slice(0, 200),
      createdAt: new Date().toISOString(),
    });
  }
  const now = new Date().toISOString();
  bundle.profile.lastActiveAt = now;
  bundle.profile.updatedAt = now;
  map[activeUid] = bundle;
  saveStudentsMap(map);
  return bundle.bookmarks;
}

export function localSaveNote(note: {
  noteId?: string;
  lessonId?: string;
  subjectId?: string;
  title: string;
  content: string;
}) {
  const activeUid = localStorage.getItem(ACTIVE_STUDENT_UID_KEY);
  if (!activeUid) return null;
  const map = loadStudentsMap();
  const bundle = map[activeUid];
  if (!bundle || bundle.profile.accountStatus === 'banned') return null;

  const now = new Date().toISOString();
  const noteId = note.noteId || createClientId('note');
  const idx = bundle.notes.findIndex((n) => n.noteId === noteId);
  const rec: StudentNote = {
    noteId,
    studentId: activeUid,
    lessonId: note.lessonId,
    subjectId: note.subjectId,
    title: note.title.trim().slice(0, 200) || 'Study Note',
    content: note.content.slice(0, 10000),
    createdAt: idx >= 0 ? bundle.notes[idx]!.createdAt : now,
    updatedAt: now,
  };
  if (idx >= 0) {
    bundle.notes[idx] = rec;
  } else {
    bundle.notes.unshift(rec);
  }
  bundle.profile.lastActiveAt = now;
  bundle.profile.updatedAt = now;
  map[activeUid] = bundle;
  saveStudentsMap(map);
  return bundle.notes;
}

export function localDeleteNote(noteId: string) {
  const activeUid = localStorage.getItem(ACTIVE_STUDENT_UID_KEY);
  if (!activeUid) return null;
  const map = loadStudentsMap();
  const bundle = map[activeUid];
  if (!bundle || bundle.profile.accountStatus === 'banned') return null;

  bundle.notes = bundle.notes.filter((n) => n.noteId !== noteId);
  map[activeUid] = bundle;
  saveStudentsMap(map);
  return bundle.notes;
}

export function localRecordQuizAttempt(quizId: string, lessonId: string, score: number, totalQuestions: number) {
  const activeUid = localStorage.getItem(ACTIVE_STUDENT_UID_KEY);
  if (!activeUid) return null;
  const map = loadStudentsMap();
  const bundle = map[activeUid];
  if (!bundle || bundle.profile.accountStatus === 'banned') return null;

  const numericScore = Number(score || 0);
  const now = new Date().toISOString();
  bundle.quizAttempts.unshift({
    attemptId: createClientId('qa'),
    studentId: activeUid,
    quizId,
    lessonId,
    score: numericScore,
    totalQuestions: Number(totalQuestions || 1),
    completedAt: now,
  });
  bundle.profile.lastActiveAt = now;
  bundle.profile.updatedAt = now;
  map[activeUid] = bundle;
  saveStudentsMap(map);
  return { profile: bundle.profile, quizAttempts: bundle.quizAttempts };
}

// ============================================================================
// ADMIN AUTH, PASSWORD & MULTI-ADMIN PERSISTENCE
// ============================================================================
interface LocalAdminAuthMeta {
  passwordHash: string;
  updatedAt: string;
}

async function getAdminAuthMeta(): Promise<LocalAdminAuthMeta> {
  const stored = readJson<LocalAdminAuthMeta | null>(ADMIN_AUTH_STORAGE_KEY, null);
  if (stored?.passwordHash) return stored;
  const defaultHash = await sha256Hex(DEFAULT_ADMIN_ACCESS_PASSWORD);
  const initial: LocalAdminAuthMeta = {
    passwordHash: defaultHash,
    updatedAt: new Date().toISOString(),
  };
  writeJson(ADMIN_AUTH_STORAGE_KEY, initial);
  return initial;
}

function getCoAdmins(): LocalCoAdminRecord[] {
  return readJson<LocalCoAdminRecord[]>(CO_ADMINS_STORAGE_KEY, []);
}

function saveCoAdmins(list: LocalCoAdminRecord[]): void {
  writeJson(CO_ADMINS_STORAGE_KEY, list);
}

export async function localAdminLogin(password: string) {
  const cleanPass = password.trim();
  if (!cleanPass) throw new Error('Enter the Admin Access Password.');

  const candidateHash = await sha256Hex(cleanPass);
  const meta = await getAdminAuthMeta();
  const defaultHash = await sha256Hex(DEFAULT_ADMIN_ACCESS_PASSWORD);

  let matchedAdmin: AdminAccount | null = null;
  if (candidateHash === meta.passwordHash || (cleanPass === DEFAULT_ADMIN_ACCESS_PASSWORD && meta.passwordHash === defaultHash)) {
    matchedAdmin = {
      uid: 'admin-primary',
      name: 'ASA,LEARN Owner Admin',
      email: 'stt117969@gmail.com',
      role: 'owner',
      active: true,
      isPrimary: true,
      createdAt: meta.updatedAt,
    };
  } else {
    const coAdmin = getCoAdmins().find((a) => a.active && a.passcodeKey === candidateHash);
    if (coAdmin) {
      matchedAdmin = {
        uid: coAdmin.uid,
        name: coAdmin.name,
        email: coAdmin.email,
        role: coAdmin.role,
        active: coAdmin.active,
        isPrimary: false,
        createdAt: coAdmin.createdAt,
        createdBy: coAdmin.createdBy,
      };
    }
  }

  if (!matchedAdmin) {
    throw new Error('Incorrect Admin Access Password.');
  }

  writeJson(ADMIN_SESSION_STORAGE_KEY, {
    authenticated: true,
    admin: matchedAdmin,
    passwordUpdatedAt: meta.updatedAt,
  });

  return {
    authenticated: true,
    admin: matchedAdmin,
    passwordUpdatedAt: meta.updatedAt,
  };
}

export function localGetAdminSession(): {
  authenticated: boolean;
  admin: AdminAccount | null;
  passwordUpdatedAt: string | null;
} {
  return readJson(ADMIN_SESSION_STORAGE_KEY, {
    authenticated: false,
    admin: null,
    passwordUpdatedAt: null,
  });
}

export function localAdminLogout(): void {
  try {
    localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function localChangeAdminPassword(currentPassword: string, newPassword: string) {
  const curClean = currentPassword.trim();
  const nextClean = newPassword.trim();
  if (nextClean.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const meta = await getAdminAuthMeta();
  const curHash = await sha256Hex(curClean);
  if (curHash !== meta.passwordHash) {
    throw new Error('Current Admin password is incorrect.');
  }
  const nextHash = await sha256Hex(nextClean);
  const updatedAt = new Date().toISOString();
  writeJson(ADMIN_AUTH_STORAGE_KEY, { passwordHash: nextHash, updatedAt });
  return { ok: true, updatedAt };
}

export function localListAdmins(): AdminAccount[] {
  const primary: AdminAccount = {
    uid: 'admin-primary',
    name: 'ASA,LEARN Owner Admin',
    email: 'stt117969@gmail.com',
    role: 'owner',
    active: true,
    isPrimary: true,
    createdAt: new Date().toISOString(),
  };
  const coAdmins = getCoAdmins().map(({ passcodeKey: _pk, ...rest }) => rest);
  return [primary, ...coAdmins];
}

export async function localAddAdmin(payload: {
  name: string;
  email?: string;
  password: string;
  role: 'admin' | 'owner';
}) {
  const passcodeKey = await sha256Hex(payload.password.trim());
  const list = getCoAdmins();
  const newRec: LocalCoAdminRecord = {
    uid: createClientId('adm'),
    name: payload.name.trim(),
    email: payload.email?.trim() || undefined,
    role: payload.role,
    active: true,
    isPrimary: false,
    createdAt: new Date().toISOString(),
    createdBy: 'Admin Console',
    passcodeKey,
  };
  list.push(newRec);
  saveCoAdmins(list);
  const { passcodeKey: _pk, ...sanitized } = newRec;
  return sanitized;
}

export function localToggleAdminActive(uid: string): AdminAccount {
  const list = getCoAdmins();
  const idx = list.findIndex((a) => a.uid === uid);
  if (idx < 0) throw new Error('Admin account not found.');
  list[idx]!.active = !list[idx]!.active;
  saveCoAdmins(list);
  const { passcodeKey: _pk, ...sanitized } = list[idx]!;
  return sanitized;
}

export function localRemoveAdmin(uid: string): void {
  const next = getCoAdmins().filter((a) => a.uid !== uid);
  saveCoAdmins(next);
}

export function localAdminListStudents() {
  const map = loadStudentsMap();
  const students = Object.values(map)
    .map((b) => ({
      ...b.profile,
      completedLessonsCount: b.progressList.filter((pr) => pr.completed).length,
      quizAttemptsCount: b.quizAttempts.length,
      progressList: b.progressList,
      quizAttempts: b.quizAttempts,
      notesCount: b.notes.length,
      bookmarksCount: b.bookmarks.length,
    }))
    .sort((a, b) => Number(b.completedLessonsCount || 0) - Number(a.completedLessonsCount || 0) || a.fullName.localeCompare(b.fullName));
  const overrides = loadContentOverrides();
  return { students, logs: overrides.activityLogs || [] };
}

export function localAdminToggleStudentStatus(uid: string) {
  const map = loadStudentsMap();
  const bundle = map[uid];
  if (!bundle) throw new Error('Student profile not found.');
  bundle.profile.accountStatus = bundle.profile.accountStatus === 'suspended' ? 'active' : 'suspended';
  bundle.profile.updatedAt = new Date().toISOString();
  saveStudentsMap(map);
  return { ok: true, accountStatus: bundle.profile.accountStatus };
}

export function localAdminSetStudentBan(uid: string, ban: boolean) {
  const map = loadStudentsMap();
  const bundle = map[uid];
  if (!bundle) throw new Error('Student profile not found.');
  bundle.profile.accountStatus = ban ? 'banned' : 'active';
  bundle.profile.updatedAt = new Date().toISOString();
  saveStudentsMap(map);
  return { ok: true, accountStatus: bundle.profile.accountStatus };
}

export function localSyncStudentAccountStatus(uid: string, status: AccountStatus): void {
  const map = loadStudentsMap();
  const bundle = map[uid];
  if (!bundle) return;
  bundle.profile.accountStatus = status;
  bundle.profile.updatedAt = new Date().toISOString();
  saveStudentsMap(map);
}

export function localAdminRemoveStudent(uid: string) {
  const map = loadStudentsMap();
  const target = map[uid];
  if (target) {
    delete map[uid];
    saveStudentsMap(map);
  }
  try {
    if (localStorage.getItem(ACTIVE_STUDENT_UID_KEY) === uid) {
      localStorage.removeItem(ACTIVE_STUDENT_UID_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return { ok: true, uid };
}

// ============================================================================
// CURRICULUM OVERRIDES & BUILT-IN PRACTICE FALLBACKS
// ============================================================================
function loadContentOverrides(): LocalContentOverrides {
  return readJson<LocalContentOverrides>(CONTENT_OVERRIDES_KEY, {
    upserts: {},
    deletes: {},
    activityLogs: [],
  });
}

function saveContentOverrides(ov: LocalContentOverrides): void {
  writeJson(CONTENT_OVERRIDES_KEY, ov);
}

function mergeCollection<T extends object>(
  baseItems: T[],
  idField: keyof T | string,
  upserts: Record<string, Record<string, unknown>> = {},
  deletes: string[] = []
): T[] {
  const deletedSet = new Set(deletes);
  const map = new Map<string, T>();
  for (const item of baseItems) {
    const id = String((item as Record<string, unknown>)[String(idField)] || '');
    if (id && !deletedSet.has(id)) {
      map.set(id, item);
    }
  }
  for (const [id, raw] of Object.entries(upserts)) {
    if (!deletedSet.has(id)) {
      const prev = map.get(id) || ({} as T);
      map.set(id, { ...prev, ...raw } as T);
    }
  }
  return Array.from(map.values());
}

export function localGetMergedCurriculum(isAdminView = false) {
  const seed = buildInitialSeedData();
  const ov = loadContentOverrides();
  const isVisible = (status: unknown) => {
    const normalized = String(status ?? 'published').trim().toLowerCase();
    return normalized !== 'draft' && normalized !== 'archived' && normalized !== 'hidden';
  };

  const categories = mergeCollection<CategoryItem>(
    seed.categories as unknown as CategoryItem[],
    'categoryId',
    ov.upserts.categories,
    ov.deletes.categories
  )
    .filter((c) => isAdminView || isVisible(c.status))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

  const classes = mergeCollection<ClassItem>(
    seed.classes as unknown as ClassItem[],
    'classId',
    ov.upserts.classes,
    ov.deletes.classes
  )
    .filter((c) => isAdminView || isVisible(c.status))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

  const subjects = mergeCollection<SubjectItem>(
    seed.subjects as unknown as SubjectItem[],
    'subjectId',
    ov.upserts.subjects,
    ov.deletes.subjects
  )
    .filter((s) => isAdminView || isVisible(s.status))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

  const chapters = mergeCollection<ChapterItem>(
    seed.chapters as unknown as ChapterItem[],
    'chapterId',
    ov.upserts.chapters,
    ov.deletes.chapters
  )
    .filter((ch) => isAdminView || isVisible(ch.status))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

  const topics = mergeCollection<TopicItem>(
    seed.topics as unknown as TopicItem[],
    'topicId',
    ov.upserts.topics,
    ov.deletes.topics
  )
    .filter((tp) => isAdminView || isVisible(tp.status))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

  const lessons = mergeCollection<LessonItem>(
    seed.lessons as unknown as LessonItem[],
    'lessonId',
    ov.upserts.lessons,
    ov.deletes.lessons
  )
    .filter((l) => isAdminView || isVisible(l.status))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

  const resources = mergeCollection<ResourceItem>(
    seed.resources as unknown as ResourceItem[],
    'resourceId',
    ov.upserts.resources,
    ov.deletes.resources
  );

  const quizzes = mergeCollection<QuizItem>(
    seed.quizzes as unknown as QuizItem[],
    'quizId',
    ov.upserts.quizzes,
    ov.deletes.quizzes
  ).filter((q) => isAdminView || isVisible(q.status));

  const announcements = mergeCollection<Announcement>(
    seed.announcements as unknown as Announcement[],
    'announcementId',
    ov.upserts.announcements,
    ov.deletes.announcements
  ).filter((a) => isAdminView || a.published !== false);

  return {
    settings: ov.settings || DEFAULT_APP_SETTINGS,
    categories,
    classes,
    subjects,
    chapters,
    topics,
    lessons,
    resources,
    quizzes,
    announcements,
  };
}

export function localSaveContentItem(
  collectionName: string,
  idField: string,
  item: Record<string, unknown>
): { ok: true; item: Record<string, unknown> } {
  const ov = loadContentOverrides();
  const now = new Date().toISOString();
  if (collectionName === 'appSettings') {
    ov.settings = {
      ...(ov.settings || DEFAULT_APP_SETTINGS),
      ...(item as Partial<AppSettings>),
      settingId: 'global',
      updatedAt: now,
    } as AppSettings;
    saveContentOverrides(ov);
    return { ok: true, item: ov.settings as unknown as Record<string, unknown> };
  }

  const id = String(item[idField] || createClientId(collectionName.slice(0, 3)));
  const savedItem = { ...item, [idField]: id, updatedAt: now };
  ov.upserts[collectionName] = { ...(ov.upserts[collectionName] || {}), [id]: savedItem };
  if (Array.isArray(ov.deletes[collectionName])) {
    ov.deletes[collectionName] = ov.deletes[collectionName]!.filter((x) => x !== id);
  }
  ov.activityLogs.unshift({
    logId: createClientId('log'),
    actorId: 'admin',
    actorName: 'Admin Console',
    action: `SAVED_${collectionName.toUpperCase()}`,
    target: String(item.title || id),
    timestamp: now,
  });
  ov.activityLogs = ov.activityLogs.slice(0, 50);
  saveContentOverrides(ov);
  return { ok: true, item: savedItem };
}

export function localDeleteContentItem(collectionName: string, id: string) {
  const ov = loadContentOverrides();
  if (ov.upserts[collectionName]) {
    delete ov.upserts[collectionName]![id];
  }
  const curDeletes = new Set(ov.deletes[collectionName] || []);
  curDeletes.add(id);
  ov.deletes[collectionName] = Array.from(curDeletes);
  ov.activityLogs.unshift({
    logId: createClientId('log'),
    actorId: 'admin',
    actorName: 'Admin Console',
    action: `DELETED_${collectionName.toUpperCase()}`,
    target: id,
    timestamp: new Date().toISOString(),
  });
  saveContentOverrides(ov);
  return { ok: true };
}

export function localClearAllDemos() {
  const ov = loadContentOverrides();
  const demoPairs: Array<[string, string]> = [
    ['lessons', 'les-sample-3d-demo'],
    ['lessons', 'les-newton-gravity'],
    ['lessons', 'les-6-math-ratios'],
    ['lessons', 'les-8-atom-3d'],
    ['lessons', 'les-10-trigonometry-oneshot'],
    ['quizzes', 'quiz-trig-intro'],
    ['resources', 'res-trig-sheet'],
    ['announcements', 'ann-welcome'],
  ];
  for (const [col, id] of demoPairs) {
    const s = new Set(ov.deletes[col] || []);
    s.add(id);
    ov.deletes[col] = Array.from(s);
    if (ov.upserts[col]) delete ov.upserts[col]![id];
  }
  saveContentOverrides(ov);
  return { ok: true };
}

export function localAiTutorReply(payload: {
  message: string;
  language: Language;
  classContext: string;
  subjectContext: string;
  lessonContext?: string;
}): { reply: string; matchedResources: MatchedStudyResource[] } {
  const wantsResources =
    /\b(pdf|notes?|sheet|book|books|link|links|file|download|resource|resources)\b|পিডিএফ|নোট|বই|শিট|লিংক|ডাউনলোড/i.test(
      payload.message
    );

  let matchedResources: MatchedStudyResource[] = [];
  if (wantsResources) {
    const curriculum = localGetMergedCurriculum(false);
    const qLower = payload.message.toLowerCase();
    matchedResources = curriculum.resources
      .filter((r) => {
        const hay = `${r.title} ${r.titleBn || ''} ${r.fileType}`.toLowerCase();
        return hay.includes(payload.subjectContext.toLowerCase()) || qLower.split(/\s+/).some((w) => w.length > 3 && hay.includes(w));
      })
      .slice(0, 3)
      .map((r) => ({
        resourceId: r.resourceId,
        lessonId: r.lessonId,
        title: r.title,
        titleBn: r.titleBn,
        fileUrl: r.fileUrl,
        fileType: r.fileType,
      }));
  }

  const reply = `এই মুহূর্তে তোমার ডিভাইসটি অফলাইনে আছে, তাই লাইভ **আশা লার্নিং এআই টিউটর** সার্ভারের সাথে সংযুক্ত হতে পারছি না। ইন্টারনেট সংযোগ চালু করে আবার প্রশ্ন করো—আমি সাথে সাথে সঠিক উত্তর দিয়ে দেবো।`;

  return { reply, matchedResources };
}

const FEEDBACK_STORAGE_KEY = 'asa_local_feedback_v1';

export function localSubmitFeedback(payload: {
  feedbackId?: string;
  studentId?: string;
  studentName?: string;
  rating: number;
  message: string;
}) {
  const list = readJson<Array<Record<string, unknown>>>(FEEDBACK_STORAGE_KEY, []);
  const item = {
    feedbackId: payload.feedbackId || createClientId('fb'),
    studentId: payload.studentId || localStorage.getItem(ACTIVE_STUDENT_UID_KEY) || 'guest',
    studentName: payload.studentName || 'Student',
    rating: Math.min(5, Math.max(1, Number(payload.rating) || 5)),
    message: payload.message.trim().slice(0, 1500),
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  writeJson(FEEDBACK_STORAGE_KEY, list.slice(0, 50));
  return item;
}

// ============================================================================
// SITE VISITOR / VIEWER TRACKING FALLBACK & ADMIN CONTROLS
// ============================================================================
function loadVisitorsMap(): Record<string, VisitorRecord> {
  return readJson<Record<string, VisitorRecord>>(VISITORS_STORAGE_KEY, {});
}

function saveVisitorsMap(map: Record<string, VisitorRecord>): void {
  const entries = Object.values(map)
    .sort((a, b) => new Date(String(b.lastActiveAt || 0)).getTime() - new Date(String(a.lastActiveAt || 0)).getTime())
    .slice(0, 500);
  const pruned: Record<string, VisitorRecord> = {};
  for (const item of entries) {
    pruned[item.visitorId] = item;
  }
  writeJson(VISITORS_STORAGE_KEY, pruned);
}

export function localTrackVisitor(payload: {
  visitorId: string;
  lastPath: string;
  deviceType: VisitorDeviceType;
  browser: string;
  language: Language;
  viewerStatus: ViewerStatus;
  linkedUid?: string;
  linkedStudentId?: string;
  linkedName?: string;
  isNewSession?: boolean;
  isNewPage?: boolean;
  source?: string;
}): VisitorRecord {
  const map = loadVisitorsMap();
  const now = new Date().toISOString();
  const existing = map[payload.visitorId];

  if (!existing) {
    const created: VisitorRecord = {
      visitorId: payload.visitorId,
      firstSeenAt: now,
      lastActiveAt: now,
      visitCount: 1,
      pageViews: 1,
      lastPath: payload.lastPath.slice(0, 240) || '/',
      deviceType: payload.deviceType,
      browser: payload.browser.slice(0, 80) || 'Browser',
      language: payload.language === 'en' ? 'en' : 'bn',
      viewerStatus: payload.viewerStatus === 'student' ? 'student' : 'guest',
      ...(payload.linkedUid ? { linkedUid: payload.linkedUid } : {}),
      ...(payload.linkedStudentId ? { linkedStudentId: payload.linkedStudentId } : {}),
      ...(payload.linkedName ? { linkedName: payload.linkedName } : {}),
      source: payload.source || 'web',
    };
    map[payload.visitorId] = created;
    saveVisitorsMap(map);
    return created;
  }

  const updated: VisitorRecord = {
    ...existing,
    lastActiveAt: now,
    visitCount: Math.max(1, Number(existing.visitCount || 1)) + (payload.isNewSession ? 1 : 0),
    pageViews: Math.max(1, Number(existing.pageViews || 1)) + (payload.isNewPage ? 1 : 0),
    lastPath: payload.lastPath.slice(0, 240) || existing.lastPath || '/',
    deviceType: payload.deviceType || existing.deviceType,
    browser: (payload.browser || existing.browser || 'Browser').slice(0, 80),
    language: payload.language === 'en' ? 'en' : 'bn',
    viewerStatus: payload.viewerStatus === 'student' ? 'student' : 'guest',
    ...(payload.linkedUid ? { linkedUid: payload.linkedUid } : existing.linkedUid ? { linkedUid: existing.linkedUid } : {}),
    ...(payload.linkedStudentId
      ? { linkedStudentId: payload.linkedStudentId }
      : existing.linkedStudentId
        ? { linkedStudentId: existing.linkedStudentId }
        : {}),
    ...(payload.linkedName ? { linkedName: payload.linkedName } : existing.linkedName ? { linkedName: existing.linkedName } : {}),
  };
  map[payload.visitorId] = updated;
  saveVisitorsMap(map);
  return updated;
}

export function localAdminListVisitors(): VisitorRecord[] {
  const map = loadVisitorsMap();
  return Object.values(map).sort(
    (a, b) => new Date(String(b.lastActiveAt || 0)).getTime() - new Date(String(a.lastActiveAt || 0)).getTime()
  );
}

export function localAdminClearVisitors(
  mode: 'single' | 'older_than_7d' | 'guest_only' | 'all',
  visitorId?: string
): VisitorRecord[] {
  const map = loadVisitorsMap();
  if (mode === 'all') {
    writeJson(VISITORS_STORAGE_KEY, {});
    return [];
  }
  if (mode === 'single' && visitorId) {
    delete map[visitorId];
    saveVisitorsMap(map);
    return localAdminListVisitors();
  }
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const [id, rec] of Object.entries(map)) {
    if (mode === 'guest_only' && rec.viewerStatus === 'guest') {
      delete map[id];
    } else if (mode === 'older_than_7d') {
      const ts = new Date(String(rec.lastActiveAt || rec.firstSeenAt || 0)).getTime();
      if (Number.isFinite(ts) && ts < cutoff) {
        delete map[id];
      }
    }
  }
  saveVisitorsMap(map);
  return localAdminListVisitors();
}

