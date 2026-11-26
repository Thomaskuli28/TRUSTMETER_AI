import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  FollowedEntityDoc,
  MonitoringAlertDoc,
  SavedAnalysisDoc,
  ShortlistDoc,
  ShortlistItemSummary,
} from './types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const isFirebaseConfigured = Boolean(
  firebaseConfig?.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    firebaseConfig?.firestoreDatabaseId
);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connection validation check
async function testConnection() {
  if (!isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

function timestampToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserProfileDoc(cred.user);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      try {
        await ensureUserProfileDoc(user);
      } catch (err) {
        console.error('Profile bootstrap warning:', err);
      }
    }
    cb(user);
  });
}

export async function ensureUserProfileDoc(user: User): Promise<void> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'TrustMeter User').slice(0, 120);
    const email = (user.email || 'user@example.com').slice(0, 254);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserWorkspaceFromFirestore(uidRaw: string): Promise<{
  shortlists: ShortlistDoc[];
  followed: FollowedEntityDoc[];
  alerts: MonitoringAlertDoc[];
  analyses: SavedAnalysisDoc[];
}> {
  const uid = sanitizeId(uidRaw);

  const loadCol = async <T>(subcol: string): Promise<T[]> => {
    const colPath = `users/${uid}/${subcol}`;
    try {
      const q = query(collection(db, 'users', uid, subcol), where('ownerId', '==', uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          ...data,
          id: d.id,
          createdAt: timestampToIso(data.createdAt),
          updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
        } as T;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  };

  const [shortlists, followed, alerts, analyses] = await Promise.all([
    loadCol<ShortlistDoc>('shortlists'),
    loadCol<FollowedEntityDoc>('followedEntities'),
    loadCol<MonitoringAlertDoc>('alerts'),
    loadCol<SavedAnalysisDoc>('analyses'),
  ]);

  return { shortlists, followed, alerts, analyses };
}

export async function saveShortlistToFirestore(
  uidRaw: string,
  shortlist: ShortlistDoc,
  isNew: boolean
): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(shortlist.id);
  const path = `users/${uid}/shortlists/${id}`;
  const boundedItems: ShortlistItemSummary[] = shortlist.items.slice(0, 25);
  try {
    const ref = doc(db, 'users', uid, 'shortlists', id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        name: shortlist.name.trim().slice(0, 100) || 'Untitled Shortlist',
        category: shortlist.category,
        notes: shortlist.notes.slice(0, 2000),
        items: boundedItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: shortlist.name.trim().slice(0, 100) || 'Untitled Shortlist',
        category: shortlist.category,
        notes: shortlist.notes.slice(0, 2000),
        items: boundedItems,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteShortlistFromFirestore(uidRaw: string, shortlistId: string): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(shortlistId);
  const path = `users/${uid}/shortlists/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'shortlists', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveFollowedToFirestore(uidRaw: string, item: FollowedEntityDoc): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(item.id);
  const path = `users/${uid}/followedEntities/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'followedEntities', id), {
      ownerId: uid,
      entityId: sanitizeId(item.entityId),
      entityName: item.entityName.slice(0, 160),
      category: item.category.slice(0, 60),
      baselineTrustRating: Math.max(0, Math.min(5, item.baselineTrustRating)),
      baselinePublicRating: Math.max(0, Math.min(5, item.baselinePublicRating)),
      baselinePrice: Math.max(0, item.baselinePrice),
      currency: item.currency.slice(0, 10),
      alertThresholdDrop: Math.max(0.05, Math.min(3, item.alertThresholdDrop)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFollowedFromFirestore(uidRaw: string, followId: string): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(followId);
  const path = `users/${uid}/followedEntities/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'followedEntities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAlertToFirestore(uidRaw: string, alert: MonitoringAlertDoc): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(alert.id);
  const path = `users/${uid}/alerts/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'alerts', id), {
      ownerId: uid,
      entityId: sanitizeId(alert.entityId),
      entityName: alert.entityName.slice(0, 160),
      alertType: alert.alertType,
      severity: alert.severity,
      message: alert.message.slice(0, 500),
      read: Boolean(alert.read),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markAlertReadInFirestore(uidRaw: string, alertId: string): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(alertId);
  const path = `users/${uid}/alerts/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'alerts', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAnalysisHistoryToFirestore(
  uidRaw: string,
  record: SavedAnalysisDoc
): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(record.id);
  const path = `users/${uid}/analyses/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'analyses', id), {
      ownerId: uid,
      entityId: sanitizeId(record.entityId),
      entityName: record.entityName.slice(0, 160),
      category: record.category.slice(0, 60),
      sourceType: record.sourceType,
      publicRating: Math.max(0, Math.min(5, record.publicRating)),
      trustAdjustedRating: Math.max(0, Math.min(5, record.trustAdjustedRating)),
      confidenceLevel: record.confidenceLevel,
      totalReviews: Math.max(0, record.totalReviews),
      priceAmount: Math.max(0, record.priceAmount),
      currency: record.currency.slice(0, 10),
      summary: record.summary.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnalysisFromFirestore(uidRaw: string, analysisId: string): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const id = sanitizeId(analysisId);
  const path = `users/${uid}/analyses/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'analyses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
