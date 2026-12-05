import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  formatUsersCsv,
  isBootstrappedAdmin,
  PRIMARY_ADMIN_EMAIL,
  validateAdminEntryDraft,
  type LoginAuthMethod,
} from '../lib/loginModel.ts';
import { checkIsAdminUser } from '../lib/loginTracker.ts';

interface UserAccountRecord {
  id: string;
  uid: string;
  displayName: string;
  authMethod: LoginAuthMethod;
  email?: string;
  phoneNumber?: string;
  loginCount: number;
  firstLoginAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

interface LoginEventRecord {
  id: string;
  uid: string;
  displayName: string;
  authMethod: LoginAuthMethod;
  contactHandle: string;
  userAgent?: string;
  loggedInAt?: Timestamp | null;
}

interface AdminComplaintRecord {
  id: string;
  ownerId: string;
  authMethod: LoginAuthMethod;
  reporterName: string;
  contactHandle: string;
  scamCategory: string;
  channel: string;
  incidentCity: string;
  scammerIdentifier?: string;
  amountLostInr: number;
  description: string;
  status: 'submitted' | 'under_review' | 'resolved';
  createdAt?: Timestamp | null;
}

interface AdminEntryRecord {
  id: string;
  uid: string;
  email: string;
  label: string;
  addedByUid: string;
  createdAt?: Timestamp | null;
}

type AdminSection = 'users' | 'activity' | 'complaints' | 'admins';

interface AdminConsoleProps {
  user: User | null;
  authReady: boolean;
}

function formatDateTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ts.toDate());
}

function toIsoString(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  return ts.toDate().toISOString();
}

function formatGoogleError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before finishing. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not yet authorized in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  return err instanceof Error ? err.message : 'Admin sign-in could not be completed.';
}

export function AdminConsole({ user, authReady }: AdminConsoleProps) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [section, setSection] = useState<AdminSection>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | LoginAuthMethod>('all');
  const [copiedUid, setCopiedUid] = useState(false);

  const [userAccounts, setUserAccounts] = useState<UserAccountRecord[]>([]);
  const [loginEvents, setLoginEvents] = useState<LoginEventRecord[]>([]);
  const [complaints, setComplaints] = useState<AdminComplaintRecord[]>([]);
  const [adminEntries, setAdminEntries] = useState<AdminEntryRecord[]>([]);
  const [dataLoaded, setDataLoaded] = useState(false);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [adminFormErrors, setAdminFormErrors] = useState<string[]>([]);
  const [adminSaveNotice, setAdminSaveNotice] = useState<string | null>(null);
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!authReady) return;
    if (!user) {
      setIsAdmin(false);
      setCheckingAdmin(false);
      return;
    }

    setCheckingAdmin(true);
    checkIsAdminUser(user)
      .then((allowed) => {
        if (!cancelled) {
          setIsAdmin(allowed);
          setCheckingAdmin(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setUserAccounts([]);
      setLoginEvents([]);
      setComplaints([]);
      setAdminEntries([]);
      setDataLoaded(false);
      return;
    }

    const unsubUsers = onSnapshot(
      query(collection(db, 'userAccounts'), limit(100)),
      (snap) => {
        const list: UserAccountRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserAccountRecord, 'id'>),
        }));
        list.sort(
          (a, b) =>
            (b.lastLoginAt?.toMillis?.() ?? 0) - (a.lastLoginAt?.toMillis?.() ?? 0)
        );
        setUserAccounts(list);
        setDataLoaded(true);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'userAccounts')
    );

    const unsubEvents = onSnapshot(
      query(collection(db, 'loginEvents'), limit(100)),
      (snap) => {
        const list: LoginEventRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LoginEventRecord, 'id'>),
        }));
        list.sort(
          (a, b) =>
            (b.loggedInAt?.toMillis?.() ?? 0) - (a.loggedInAt?.toMillis?.() ?? 0)
        );
        setLoginEvents(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'loginEvents')
    );

    const unsubComplaints = onSnapshot(
      query(collection(db, 'complaints'), limit(100)),
      (snap) => {
        const list: AdminComplaintRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdminComplaintRecord, 'id'>),
        }));
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
        );
        setComplaints(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'complaints')
    );

    const unsubAdmins = onSnapshot(
      query(collection(db, 'admins'), limit(50)),
      (snap) => {
        const list: AdminEntryRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdminEntryRecord, 'id'>),
        }));
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
        );
        setAdminEntries(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'admins')
    );

    return () => {
      unsubUsers();
      unsubEvents();
      unsubComplaints();
      unsubAdmins();
    };
  }, [authReady, user, isAdmin]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return userAccounts.filter((item) => {
      if (methodFilter !== 'all' && item.authMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        (item.email ?? '').toLowerCase().includes(q) ||
        (item.phoneNumber ?? '').toLowerCase().includes(q) ||
        item.uid.toLowerCase().includes(q)
      );
    });
  }, [userAccounts, searchQuery, methodFilter]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return loginEvents.filter((item) => {
      if (methodFilter !== 'all' && item.authMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.contactHandle.toLowerCase().includes(q) ||
        item.uid.toLowerCase().includes(q)
      );
    });
  }, [loginEvents, searchQuery, methodFilter]);

  const totalSignIns = useMemo(
    () => userAccounts.reduce((acc, u) => acc + (u.loginCount || 0), 0),
    [userAccounts]
  );

  const openComplaintsCount = useMemo(
    () => complaints.filter((c) => c.status !== 'resolved').length,
    [complaints]
  );

  const handleGoogleAdminSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(formatGoogleError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleExportCsv = () => {
    const csv = formatUsersCsv(
      filteredUsers.map((u) => ({
        uid: u.uid,
        displayName: u.displayName,
        authMethod: u.authMethod,
        email: u.email,
        phoneNumber: u.phoneNumber,
        loginCount: u.loginCount,
        firstLoginIso: toIsoString(u.firstLoginAt),
        lastLoginIso: toIsoString(u.lastLoginAt),
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fraud-shield-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleComplaintStatusChange = async (
    complaintId: string,
    nextStatus: AdminComplaintRecord['status']
  ) => {
    const docPath = `complaints/${complaintId}`;
    try {
      await updateDoc(doc(db, 'complaints', complaintId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAdminFormErrors([]);
    setAdminSaveNotice(null);

    const validation = validateAdminEntryDraft({
      uid: newAdminUid,
      email: newAdminEmail,
      label: newAdminLabel,
    });

    if (!validation.valid) {
      setAdminFormErrors(validation.errors);
      return;
    }

    setIsAddingAdmin(true);
    const adminPath = `admins/${validation.sanitized.uid}`;
    try {
      await setDoc(doc(db, 'admins', validation.sanitized.uid), {
        uid: validation.sanitized.uid,
        email: validation.sanitized.email,
        label: validation.sanitized.label,
        addedByUid: user.uid,
        createdAt: serverTimestamp(),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminLabel('');
      setAdminSaveNotice(`Added admin entry for ${validation.sanitized.email}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, adminPath);
    } finally {
      setIsAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (targetUid: string) => {
    if (!user || targetUid === user.uid) return;
    const adminPath = `admins/${targetUid}`;
    try {
      await deleteDoc(doc(db, 'admins', targetUid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, adminPath);
    }
  };

  if (!authReady || checkingAdmin) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Verifying administrator session...</span>
      </div>
    );
  }

  // Unauthenticated Admin Entry Sign-In Screen
  if (!user) {
    return (
      <div className="mx-auto max-w-4xl">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#0B1324] p-6 text-white sm:p-8 lg:col-span-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#F59E0B]">
                Restricted Admin Entry
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white text-balance sm:text-3xl">
                Fraud Shield Administrator Console
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Sign in with an authorized administrator Google account to view every logged-in user, audit sign-in activity, review lodged complaints, and manage admin access.
              </p>
            </div>

            <ul className="mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span>Server-verified role enforcement backed by Firestore Security Rules.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span>Only authorized administrators can list user login records or export CSV reports.</span>
              </li>
            </ul>
          </section>

          <section
            aria-labelledby="admin-login-title"
            className="flex flex-col justify-center rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7"
          >
            <h2 id="admin-login-title" className="text-xl font-bold text-[#0B1324]">
              Admin Sign-In
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Authenticate with your authorized Google account (<span className="font-mono text-xs">{PRIMARY_ADMIN_EMAIL}</span> or an added admin UID).
            </p>

            {authError && (
              <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                {authError}
              </div>
            )}

            <div className="mt-6 space-y-4">
              <button
                type="button"
                onClick={() => void handleGoogleAdminSignIn()}
                disabled={isSigningIn}
                className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-lg bg-[#0B1324] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
              >
                {isSigningIn ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                    <span>Sign in with Google Admin Account</span>
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Signed in, but not authorized as Admin
  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#DC2626]">
          Access Restricted
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#0B1324]">
          Administrator permissions required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          You are currently signed in as{' '}
          <span className="font-mono font-semibold text-[#0B1324]">
            {user.email || user.phoneNumber || user.uid}
          </span>
          , which does not have administrator access. Sign in with the primary admin account (
          <span className="font-mono text-xs">{PRIMARY_ADMIN_EMAIL}</span>) or ask an existing admin to add your UID below.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Your Firebase UID</p>
            <p className="font-mono text-xs text-[#0B1324]">{user.uid}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyUid(user.uid)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1324] hover:bg-slate-100"
          >
            {copiedUid ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                <span>Copied UID</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy UID</span>
              </>
            )}
          </button>
        </div>

        {authError && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {authError}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleGoogleAdminSignIn()}
            disabled={isSigningIn}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B1324] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
          >
            <ShieldCheck className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <span>Switch Google Account</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    );
  }

  const isPrimary = isBootstrappedAdmin(user.email, user.emailVerified);

  return (
    <div className="space-y-6">
      {/* Admin Top Header */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">
            {isPrimary ? 'Primary Administrator' : 'Authorized Administrator'} · Verified Session
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0B1324]">
            Admin Console &amp; Login Directory
          </h1>
          <p className="mt-0.5 font-mono text-xs text-slate-600">
            {user.email || user.phoneNumber || user.uid}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredUsers.length === 0}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Users CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] hover:bg-slate-50 whitespace-nowrap"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>

      {/* Compact Summary Strip */}
      <section aria-label="Platform summary" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Logged-In Users</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0B1324] tabular-nums">
            {userAccounts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Unique verified Google and Phone accounts
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Total Sign-In Sessions</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0B1324] tabular-nums">
            {totalSignIns}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {loginEvents.length} recent audit events loaded
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Lodged Complaints</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0B1324] tabular-nums">
            {complaints.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {openComplaintsCount} awaiting resolution
          </p>
        </div>
      </section>

      {/* Main Console Container */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-1.5 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'users', label: `Logged-In Users (${userAccounts.length})` },
                { id: 'activity', label: `Login Activity (${loginEvents.length})` },
                { id: 'complaints', label: `Complaints (${complaints.length})` },
                { id: 'admins', label: 'Admin Access' },
              ] as { id: AdminSection; label: string }[]
            ).map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSection(tab.id)}
                  className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap sm:text-sm ${
                    active
                      ? 'bg-white text-[#0B1324] font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-[#0B1324]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {(section === 'users' || section === 'activity') && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'google', label: 'Google' },
                    { id: 'phone', label: 'Phone OTP' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMethodFilter(f.id)}
                    className={`min-h-[34px] rounded-md px-2.5 font-medium whitespace-nowrap ${
                      methodFilter === f.id
                        ? 'bg-white text-[#0B1324] font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1324]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <label htmlFor="admin-user-search" className="sr-only">
                  Search users by name, email, phone, or UID
                </label>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  id="admin-user-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, email, phone..."
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-[#0B1324] placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Section 1: Logged-In Users Directory */}
        {section === 'users' && (
          <div className="mt-6">
            {!dataLoaded ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Loading logged-in user records...</span>
              </div>
            ) : filteredUsers.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-600">
                No matching logged-in users recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 pr-4">User</th>
                      <th className="py-3 pr-4">Method</th>
                      <th className="py-3 pr-4">Email / Phone</th>
                      <th className="py-3 pr-4 text-right">Logins</th>
                      <th className="py-3 pr-4">First Login</th>
                      <th className="py-3">Last Login</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((account) => (
                      <tr key={account.id} className="align-top">
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold text-[#0B1324]">{account.displayName}</p>
                          <p className="font-mono text-xs text-slate-500">{account.uid}</p>
                        </td>
                        <td className="py-3.5 pr-4 text-xs font-semibold text-[#0B1324] whitespace-nowrap">
                          {account.authMethod === 'phone' ? 'Phone OTP' : 'Google'}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-slate-700">
                          {account.email || account.phoneNumber || '—'}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono font-semibold text-[#0B1324] tabular-nums">
                          {account.loginCount}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateTime(account.firstLoginAt)}
                        </td>
                        <td className="py-3.5 font-mono text-xs text-[#0B1324] tabular-nums whitespace-nowrap">
                          {formatDateTime(account.lastLoginAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Section 2: Sign-In Audit Activity */}
        {section === 'activity' && (
          <div className="mt-6">
            {filteredEvents.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-600">
                No sign-in activity matches your filter.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0B1324]">
                        {evt.displayName}
                        <span className="ml-2 font-mono text-xs font-normal text-slate-600">
                          {evt.contactHandle}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span>{evt.authMethod === 'phone' ? 'Phone OTP' : 'Google'}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">{evt.uid}</span>
                      </p>
                    </div>
                    <p className="font-mono text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateTime(evt.loggedInAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 3: All Complaints Moderation */}
        {section === 'complaints' && (
          <div className="mt-6">
            {complaints.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-600">
                No complaints have been lodged yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {complaints.map((item) => (
                  <article key={item.id} className="py-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="text-base font-bold text-[#0B1324]">
                          {item.scamCategory}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-slate-500">
                          <span className="font-mono">{item.id}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.reporterName}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono">{item.contactHandle}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.incidentCity}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            INR {item.amountLostInr.toLocaleString('en-IN')}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {formatDateTime(item.createdAt)}
                          </span>
                        </p>
                      </div>

                      <div className="shrink-0">
                        <label
                          htmlFor={`status-${item.id}`}
                          className="sr-only"
                        >
                          Complaint status for {item.id}
                        </label>
                        <select
                          id={`status-${item.id}`}
                          value={item.status}
                          onChange={(e) =>
                            void handleComplaintStatusChange(
                              item.id,
                              e.target.value as AdminComplaintRecord['status']
                            )
                          }
                          className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0B1324]"
                        >
                          <option value="submitted">submitted</option>
                          <option value="under_review">under_review</option>
                          <option value="resolved">resolved</option>
                        </select>
                      </div>
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                      {item.description}
                    </p>
                    {item.scammerIdentifier && (
                      <p className="mt-1 font-mono text-xs text-slate-500">
                        Suspect handle: {item.scammerIdentifier}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 4: Admin Allowlist Management */}
        {section === 'admins' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#B45309]">
                Bootstrapped Primary Admin
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#0B1324]">
                {PRIMARY_ADMIN_EMAIL}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Always authorized via verified Google sign-in. Add extra team administrators below by their Firebase UID.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleAddAdmin(e)}
              className="space-y-4 rounded-lg border border-slate-200 p-5"
            >
              <h3 className="text-sm font-bold text-[#0B1324]">
                Grant Admin Access to Another User
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="admin-uid" className="block text-xs font-semibold text-[#0B1324]">
                    Firebase User UID
                  </label>
                  <input
                    id="admin-uid"
                    type="text"
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Paste user's UID from Logged-In Users"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-[#0B1324]"
                  />
                </div>

                <div>
                  <label htmlFor="admin-email" className="block text-xs font-semibold text-[#0B1324]">
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="officer@example.com"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
                  />
                </div>

                <div>
                  <label htmlFor="admin-label" className="block text-xs font-semibold text-[#0B1324]">
                    Role / Label
                  </label>
                  <input
                    id="admin-label"
                    type="text"
                    value={newAdminLabel}
                    onChange={(e) => setNewAdminLabel(e.target.value)}
                    placeholder="e.g. Incident Reviewer"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
                  />
                </div>
              </div>

              {adminFormErrors.length > 0 && (
                <ul role="alert" className="list-disc pl-5 text-xs font-medium text-[#DC2626]">
                  {adminFormErrors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              )}

              {adminSaveNotice && (
                <p role="status" className="text-xs font-semibold text-[#15803D]">
                  {adminSaveNotice}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAddingAdmin}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B1324] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{isAddingAdmin ? 'Adding...' : 'Add Admin Entry'}</span>
                </button>
              </div>
            </form>

            <div>
              <h3 className="text-sm font-bold text-[#0B1324]">
                Additional Admin Entries ({adminEntries.length})
              </h3>
              {adminEntries.length === 0 ? (
                <p className="mt-2 text-xs text-slate-600">
                  No additional admin entries added yet.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {adminEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0B1324]">
                          {entry.label} · <span className="font-mono text-xs">{entry.email}</span>
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          UID: {entry.uid} · Added {formatDateTime(entry.createdAt)}
                        </p>
                      </div>
                      {entry.uid !== user.uid && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveAdmin(entry.uid)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
