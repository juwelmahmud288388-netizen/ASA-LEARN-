import { doc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { localTrackVisitor } from './localBackend';
import { safeJsonFetch } from './safeFetch';
import type { Language, UserProfile, ViewerStatus, VisitorDeviceType } from '../types';

const VISITOR_ID_KEY = 'asa_visitor_id_v1';
const VISITOR_SESSION_KEY = 'asa_visitor_session_counted_v1';
const VISITOR_FS_CREATED_KEY = 'asa_visitor_fs_created_v1';
const VISITOR_LAST_PATH_KEY = 'asa_visitor_last_path_v1';

let lastTrackedSignature = '';
let lastTrackedTimestamp = 0;

function generateSafeVisitorId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `vis_${crypto.randomUUID().replace(/-/g, '')}`;
    }
  } catch {
    // Fallback below
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const rand2 = Math.random().toString(36).slice(2, 10);
  return `vis_${Date.now().toString(36)}_${rand}${rand2}`;
}

export function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{6,120}$/.test(existing)) {
      return existing;
    }
    const next = generateSafeVisitorId();
    localStorage.setItem(VISITOR_ID_KEY, next);
    return next;
  } catch {
    return generateSafeVisitorId();
  }
}

export function detectVisitorDeviceInfo(): { deviceType: VisitorDeviceType; browser: string } {
  if (typeof navigator === 'undefined') {
    return { deviceType: 'desktop', browser: 'Web Browser' };
  }
  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();

  let deviceType: VisitorDeviceType = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(uaLower)) {
    deviceType = 'mobile';
  }

  let browserName = 'Browser';
  if (/edg\//i.test(ua)) browserName = 'Edge';
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browserName = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browserName = 'Samsung Internet';
  else if (/firefox|fxios/i.test(ua)) browserName = 'Firefox';
  else if (/chrome|crios/i.test(ua)) browserName = 'Chrome';
  else if (/safari/i.test(ua)) browserName = 'Safari';

  let osName = '';
  if (/android/i.test(ua)) osName = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) osName = 'iOS';
  else if (/windows/i.test(ua)) osName = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) osName = 'macOS';
  else if (/linux/i.test(ua)) osName = 'Linux';

  const label = osName ? `${browserName} · ${osName}` : browserName;
  return { deviceType, browser: label.slice(0, 80) };
}

export async function trackSiteVisit(params: {
  path: string;
  language: Language;
  student: UserProfile | null;
}): Promise<void> {
  try {
    const cleanPath = (params.path || '/').split('?')[0].slice(0, 240) || '/';
    if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
      return;
    }

    const visitorId = getOrCreateVisitorId();
    const currentStudentUid = params.student?.role === 'student' ? params.student.uid : '';
    const signature = `${visitorId}|${cleanPath}|${currentStudentUid}|${params.language}`;
    const nowMs = Date.now();
    if (signature === lastTrackedSignature && nowMs - lastTrackedTimestamp < 1500) {
      return;
    }
    lastTrackedSignature = signature;
    lastTrackedTimestamp = nowMs;

    let isNewSession = false;
    try {
      if (!sessionStorage.getItem(VISITOR_SESSION_KEY)) {
        isNewSession = true;
        sessionStorage.setItem(VISITOR_SESSION_KEY, '1');
      }
    } catch {
      isNewSession = false;
    }

    let isNewPage = true;
    try {
      const prevPath = sessionStorage.getItem(VISITOR_LAST_PATH_KEY);
      if (prevPath === cleanPath && !isNewSession) {
        isNewPage = false;
      }
      sessionStorage.setItem(VISITOR_LAST_PATH_KEY, cleanPath);
    } catch {
      isNewPage = true;
    }

    const { deviceType, browser } = detectVisitorDeviceInfo();
    const lang: Language = params.language === 'en' ? 'en' : 'bn';
    const isLocalStudent = Boolean(params.student && params.student.role === 'student');
    const localViewerStatus: ViewerStatus = isLocalStudent ? 'student' : 'guest';

    // 1. Update local mirror immediately
    localTrackVisitor({
      visitorId,
      lastPath: cleanPath,
      deviceType,
      browser,
      language: lang,
      viewerStatus: localViewerStatus,
      ...(isLocalStudent && params.student
        ? {
            linkedUid: params.student.uid,
            linkedStudentId: params.student.studentId,
            linkedName: params.student.fullName.slice(0, 120),
          }
        : {}),
      isNewSession,
      isNewPage,
      source: 'web',
    });

    // 2. Sync to Express API (non-blocking)
    void safeJsonFetch('/api/visitors/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId,
        lastPath: cleanPath,
        deviceType,
        browser,
        language: lang,
        viewerStatus: localViewerStatus,
        ...(isLocalStudent && params.student
          ? {
              linkedUid: params.student.uid,
              linkedStudentId: params.student.studentId,
              linkedName: params.student.fullName.slice(0, 120),
            }
          : {}),
        isNewSession,
        isNewPage,
        source: 'web',
      }),
    }).catch(() => undefined);

    // 3. Sync to Firestore `visitors/{visitorId}` without reading any doc (write-only for non-admins)
    const firebaseAuthUid = auth.currentUser?.uid || '';
    const isFirebaseVerifiedStudent = Boolean(
      isLocalStudent && params.student && firebaseAuthUid && firebaseAuthUid === params.student.uid
    );
    const fsViewerStatus: ViewerStatus = isFirebaseVerifiedStudent ? 'student' : 'guest';

    const visitorDocRef = doc(db, 'visitors', visitorId);

    const writeNewVisitorDoc = async () => {
      await setDoc(visitorDocRef, {
        visitorId,
        firstSeenAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
        visitCount: 1,
        pageViews: 1,
        lastPath: cleanPath,
        deviceType,
        browser,
        language: lang,
        viewerStatus: fsViewerStatus,
        ...(isFirebaseVerifiedStudent && params.student
          ? {
              linkedUid: firebaseAuthUid,
              linkedStudentId: params.student.studentId.slice(0, 40),
              linkedName: params.student.fullName.slice(0, 120),
            }
          : {}),
        source: 'web',
      });
      try {
        localStorage.setItem(VISITOR_FS_CREATED_KEY, '1');
      } catch {
        // ignore storage errors
      }
    };

    const updateExistingVisitorDoc = async () => {
      await updateDoc(visitorDocRef, {
        lastActiveAt: serverTimestamp(),
        visitCount: increment(isNewSession ? 1 : 0),
        pageViews: increment(isNewPage ? 1 : 0),
        lastPath: cleanPath,
        deviceType,
        browser,
        language: lang,
        viewerStatus: fsViewerStatus,
        ...(isFirebaseVerifiedStudent && params.student
          ? {
              linkedUid: firebaseAuthUid,
              linkedStudentId: params.student.studentId.slice(0, 40),
              linkedName: params.student.fullName.slice(0, 120),
            }
          : {}),
      });
    };

    let alreadyCreated = false;
    try {
      alreadyCreated = localStorage.getItem(VISITOR_FS_CREATED_KEY) === '1';
    } catch {
      alreadyCreated = false;
    }

    if (alreadyCreated) {
      try {
        await updateExistingVisitorDoc();
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        const msg = err instanceof Error ? err.message : '';
        if (code === 'not-found' || msg.includes('No document to update')) {
          try {
            localStorage.removeItem(VISITOR_FS_CREATED_KEY);
          } catch {
            // ignore
          }
          await writeNewVisitorDoc().catch(() => undefined);
        }
      }
    } else {
      try {
        await writeNewVisitorDoc();
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        const msg = err instanceof Error ? err.message : '';
        if (code === 'permission-denied' || msg.includes('PERMISSION_DENIED')) {
          try {
            localStorage.setItem(VISITOR_FS_CREATED_KEY, '1');
          } catch {
            // ignore
          }
          await updateExistingVisitorDoc().catch(() => undefined);
        }
      }
    }
  } catch {
    // Non-blocking: never interrupt rendering or user flows
  }
}
