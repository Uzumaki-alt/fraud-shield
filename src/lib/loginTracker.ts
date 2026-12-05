import type { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  buildLoginEventDraft,
  buildLoginEventId,
  buildUserAccountDraft,
  isBootstrappedAdmin,
} from './loginModel.ts';

const recordedSessions = new Set<string>();

function getSessionKey(user: User): string {
  const signInStamp = user.metadata?.lastSignInTime || 'active';
  return `fraud_shield_login_${user.uid}_${signInStamp}`;
}

function isAlreadyRecorded(key: string): boolean {
  if (recordedSessions.has(key)) return true;
  try {
    return window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function markRecorded(key: string): void {
  recordedSessions.add(key);
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function unmarkRecorded(key: string): void {
  recordedSessions.delete(key);
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function isVerifiedAuthUser(user: User): boolean {
  return Boolean(
    user.emailVerified ||
      (user.phoneNumber && user.phoneNumber.trim().length >= 7)
  );
}

export async function recordUserLoginOnce(user: User): Promise<void> {
  if (!user.uid || !isVerifiedAuthUser(user)) return;

  const sessionKey = getSessionKey(user);
  if (isAlreadyRecorded(sessionKey)) return;
  markRecorded(sessionKey);

  const providerIds = user.providerData.map((p) => p.providerId);
  const accountDraft = buildUserAccountDraft({
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    providerIds,
  });

  const accountPath = `userAccounts/${user.uid}`;
  const accountRef = doc(db, 'userAccounts', user.uid);

  try {
    let existingSnap;
    try {
      existingSnap = await getDoc(accountRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, accountPath);
    }

    if (!existingSnap.exists()) {
      try {
        await setDoc(accountRef, {
          ...accountDraft,
          loginCount: 1,
          firstLoginAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, accountPath);
      }
    } else {
      const prevCount =
        typeof existingSnap.data()?.loginCount === 'number'
          ? existingSnap.data().loginCount
          : 1;
      try {
        await updateDoc(accountRef, {
          displayName: accountDraft.displayName,
          authMethod: accountDraft.authMethod,
          ...(accountDraft.email ? { email: accountDraft.email } : {}),
          ...(accountDraft.phoneNumber
            ? { phoneNumber: accountDraft.phoneNumber }
            : {}),
          loginCount: prevCount + 1,
          lastLoginAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, accountPath);
      }
    }

    const eventId = buildLoginEventId();
    const eventPath = `loginEvents/${eventId}`;
    const eventDraft = buildLoginEventDraft({
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      providerIds,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    });

    try {
      await setDoc(doc(db, 'loginEvents', eventId), {
        ...eventDraft,
        loggedInAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, eventPath);
    }
  } catch (err) {
    unmarkRecorded(sessionKey);
    throw err;
  }
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (isBootstrappedAdmin(user.email, user.emailVerified)) {
    return true;
  }
  if (!isVerifiedAuthUser(user)) {
    return false;
  }

  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, adminPath);
  }
}
