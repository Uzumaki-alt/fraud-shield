import { useEffect, useState, type FormEvent } from 'react';
import { signOut, type User } from 'firebase/auth';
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
  where,
  type Timestamp,
} from 'firebase/firestore';
import { LogOut, CheckCircle2, Copy, Check, Trash2, Edit3, Loader2 } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  buildComplaintId,
  COMPLAINT_CATEGORIES,
  COMPLAINT_CHANNELS,
  validateComplaintDraft,
} from '../lib/complaintValidation.ts';
import type { CommunityReport, ScamCategory } from '../lib/types.ts';

interface StoredComplaint {
  id: string;
  ownerId: string;
  authMethod: 'google' | 'phone';
  reporterName: string;
  contactHandle: string;
  scamCategory: Exclude<ScamCategory, 'Likely Legitimate'>;
  channel: CommunityReport['channel'];
  incidentCity: string;
  scammerIdentifier?: string;
  amountLostInr: number;
  description: string;
  status: 'submitted' | 'under_review' | 'resolved';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface LodgeComplaintProps {
  user: User;
  authReady: boolean;
}

export function LodgeComplaint({ user, authReady }: LodgeComplaintProps) {
  const isPhoneAuth = Boolean(user.phoneNumber && !user.email);
  const authMethod: 'google' | 'phone' = isPhoneAuth ? 'phone' : 'google';
  const contactHandle = user.email || user.phoneNumber || user.uid;

  const [reporterName, setReporterName] = useState(user.displayName || (isPhoneAuth ? 'Verified Mobile User' : ''));
  const [scamCategory, setScamCategory] = useState<Exclude<ScamCategory, 'Likely Legitimate'>>('Digital Arrest');
  const [channel, setChannel] = useState<CommunityReport['channel']>('Phone Call');
  const [incidentCity, setIncidentCity] = useState('');
  const [scammerIdentifier, setScammerIdentifier] = useState('');
  const [amountLostInput, setAmountLostInput] = useState('0');
  const [description, setDescription] = useState('');

  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [complaints, setComplaints] = useState<StoredComplaint[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAmount, setEditAmount] = useState('0');
  const [editError, setEditError] = useState<string | null>(null);

  // Sync user's private profile once when signed in
  useEffect(() => {
    if (!authReady || !user.uid) return;
    const profilePath = `users/${user.uid}/private/profile`;
    const syncProfile = async () => {
      try {
        await setDoc(
          doc(db, 'users', user.uid, 'private', 'profile'),
          {
            uid: user.uid,
            displayName: (user.displayName || (isPhoneAuth ? 'Verified Mobile User' : 'Fraud Shield User')).slice(0, 80),
            ...(user.email ? { email: user.email.slice(0, 120) } : {}),
            ...(user.phoneNumber ? { phoneNumber: user.phoneNumber.slice(0, 32) } : {}),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, profilePath);
      }
    };
    void syncProfile();
  }, [authReady, user.uid, user.displayName, user.email, user.phoneNumber, isPhoneAuth]);

  // Listen strictly to complaints owned by current user
  useEffect(() => {
    if (!authReady || !user.uid) return;
    const pathForList = 'complaints';
    const q = query(
      collection(db, pathForList),
      where('ownerId', '==', user.uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: StoredComplaint[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<StoredComplaint, 'id'>),
        }));
        items.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setComplaints(items);
        setIsLoadingList(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, pathForList);
      }
    );

    return unsubscribe;
  }, [authReady, user.uid]);

  const handleSubmitComplaint = async (e: FormEvent) => {
    e.preventDefault();
    setFormErrors([]);
    setSubmittedRefId(null);

    const parsedAmount = Number(amountLostInput === '' ? 0 : amountLostInput);
    const validation = validateComplaintDraft({
      reporterName,
      contactHandle,
      scamCategory,
      channel,
      incidentCity,
      scammerIdentifier,
      amountLostInr: parsedAmount,
      description,
    });

    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    setIsSubmitting(true);
    const complaintId = buildComplaintId();
    const docPath = `complaints/${complaintId}`;

    try {
      await setDoc(doc(db, 'complaints', complaintId), {
        ownerId: user.uid,
        authMethod,
        reporterName: validation.sanitized.reporterName,
        contactHandle: validation.sanitized.contactHandle,
        scamCategory: validation.sanitized.scamCategory,
        channel: validation.sanitized.channel,
        incidentCity: validation.sanitized.incidentCity,
        ...(validation.sanitized.scammerIdentifier
          ? { scammerIdentifier: validation.sanitized.scammerIdentifier }
          : {}),
        amountLostInr: validation.sanitized.amountLostInr,
        description: validation.sanitized.description,
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedRefId(complaintId);
      setIncidentCity('');
      setScammerIdentifier('');
      setAmountLostInput('0');
      setDescription('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (item: StoredComplaint) => {
    setEditingId(item.id);
    setEditDescription(item.description);
    setEditCity(item.incidentCity);
    setEditAmount(String(item.amountLostInr));
    setEditError(null);
  };

  const handleSaveEdit = async (item: StoredComplaint) => {
    setEditError(null);
    const cleanCity = editCity.trim().slice(0, 60);
    const cleanDesc = editDescription.trim().slice(0, 1500);
    const numAmount = Number(editAmount || 0);

    if (cleanCity.length < 2) {
      setEditError('City must be at least 2 characters.');
      return;
    }
    if (cleanDesc.length < 15) {
      setEditError('Description must be at least 15 characters.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount < 0) {
      setEditError('Amount lost must be 0 or greater.');
      return;
    }

    const docPath = `complaints/${item.id}`;
    try {
      await updateDoc(doc(db, 'complaints', item.id), {
        incidentCity: cleanCity,
        description: cleanDesc,
        amountLostInr: Math.round(numAmount),
        updatedAt: serverTimestamp(),
      });
      setEditingId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const handleDeleteComplaint = async (id: string) => {
    const docPath = `complaints/${id}`;
    try {
      await deleteDoc(doc(db, 'complaints', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const handleCopyRef = async (item: StoredComplaint) => {
    const summary = `Fraud Shield Complaint Ref: ${item.id}\nCategory: ${item.scamCategory}\nChannel: ${item.channel}\nCity: ${item.incidentCity}\nAmount Lost: INR ${item.amountLostInr}\nSuspect Handle: ${item.scammerIdentifier || 'Not provided'}\nDetails: ${item.description}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const formatTimestamp = (ts?: Timestamp | null) => {
    if (!ts || typeof ts.toDate !== 'function') return 'Just now';
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(ts.toDate());
  };

  return (
    <div className="space-y-8">
      {/* Authenticated Identity Bar */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">
            Verified Account · Signed in via {authMethod === 'phone' ? 'Phone OTP' : 'Google'}
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#0B1324]">Lodge a Formal Scam Complaint</h1>
          <p className="mt-0.5 font-mono text-xs text-slate-600">{contactHandle}</p>
        </div>

        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </section>

      {/* Lodge Complaint Form */}
      <section aria-labelledby="lodge-form-title" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="border-b border-slate-100 pb-4">
          <h2 id="lodge-form-title" className="text-lg font-bold text-[#0B1324]">
            Incident Details
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Save a timestamped record of what happened. Keep your reference ID ready when calling 1930 or filing on cybercrime.gov.in.
          </p>
        </div>

        {submittedRefId && (
          <div role="status" className="mt-5 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold">Complaint lodged successfully</p>
              <p className="mt-0.5 text-sm">
                Reference ID: <span className="font-mono font-semibold">{submittedRefId}</span>. For immediate police help dial <strong>112</strong> (or <strong>100</strong>); if money was lost, dial <strong>1930</strong> immediately.
              </p>
            </div>
          </div>
        )}

        {formErrors.length > 0 && (
          <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">Please fix the following before submitting:</p>
            <ul className="mt-1.5 list-disc pl-5">
              {formErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmitComplaint} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="cmp-name" className="block text-sm font-semibold text-[#0B1324]">
                Your Full Name
              </label>
              <input
                id="cmp-name"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Enter your full name"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-[#0B1324]"
              />
            </div>

            <div>
              <label htmlFor="cmp-category" className="block text-sm font-semibold text-[#0B1324]">
                Scam Category
              </label>
              <select
                id="cmp-category"
                value={scamCategory}
                onChange={(e) => setScamCategory(e.target.value as Exclude<ScamCategory, 'Likely Legitimate'>)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
              >
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cmp-channel" className="block text-sm font-semibold text-[#0B1324]">
                Contact Channel
              </label>
              <select
                id="cmp-channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as CommunityReport['channel'])}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
              >
                {COMPLAINT_CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cmp-city" className="block text-sm font-semibold text-[#0B1324]">
                City &amp; State
              </label>
              <input
                id="cmp-city"
                type="text"
                value={incidentCity}
                onChange={(e) => setIncidentCity(e.target.value)}
                placeholder="e.g. Bengaluru, Karnataka"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-[#0B1324]"
              />
            </div>

            <div>
              <label htmlFor="cmp-suspect" className="block text-sm font-semibold text-[#0B1324]">
                Scammer Phone, UPI ID, or Link <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <input
                id="cmp-suspect"
                type="text"
                value={scammerIdentifier}
                onChange={(e) => setScammerIdentifier(e.target.value)}
                placeholder="+855... or fraud@okaxis"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm text-[#0B1324]"
              />
            </div>

            <div>
              <label htmlFor="cmp-amount" className="block text-sm font-semibold text-[#0B1324]">
                Amount Lost in INR <span className="font-normal text-slate-500">(0 if prevented)</span>
              </label>
              <input
                id="cmp-amount"
                type="number"
                min={0}
                value={amountLostInput}
                onChange={(e) => setAmountLostInput(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm text-[#0B1324] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cmp-description" className="block text-sm font-semibold text-[#0B1324]">
              What happened? Include caller claims, threats, or transaction details
            </label>
            <textarea
              id="cmp-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: Caller claimed to be from Mumbai CBI and threatened digital arrest over WhatsApp video..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1324]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#0B1324] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Submitting Complaint...</span>
                </>
              ) : (
                <span>Lodge Complaint</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* User's Saved Complaints */}
      <section aria-labelledby="my-complaints-title" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 id="my-complaints-title" className="text-lg font-bold text-[#0B1324]">
            Your Lodged Complaints
          </h2>
          <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
            {complaints.length} {complaints.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        {isLoadingList ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading your complaints...</span>
          </div>
        ) : complaints.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-600">
            You have not lodged any complaints yet. Use the form above to record an incident.
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {complaints.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <article key={item.id} className="py-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="text-base font-bold text-[#0B1324]">{item.scamCategory}</h3>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        <span className="font-mono">{item.id}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{item.channel}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{item.incidentCity}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">INR {item.amountLostInr.toLocaleString('en-IN')}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Status: {item.status}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{formatTimestamp(item.createdAt)}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyRef(item)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0B1324] hover:bg-slate-50"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy Summary</span>
                          </>
                        )}
                      </button>

                      {item.status === 'submitted' && !isEditing && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            aria-label={`Edit complaint ${item.id}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0B1324] hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteComplaint(item.id)}
                            aria-label={`Withdraw complaint ${item.id}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Withdraw</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {!isEditing ? (
                    <div className="mt-3 space-y-1 text-sm text-slate-700">
                      <p className="leading-relaxed">{item.description}</p>
                      {item.scammerIdentifier && (
                        <p className="font-mono text-xs text-slate-600">
                          Suspect handle: {item.scammerIdentifier}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1324]">City &amp; State</label>
                          <input
                            type="text"
                            value={editCity}
                            onChange={(e) => setEditCity(e.target.value)}
                            className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1324]">Amount Lost (INR)</label>
                          <input
                            type="number"
                            min={0}
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1324]">Incident Description</label>
                        <textarea
                          rows={3}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      {editError && <p className="text-xs font-medium text-[#DC2626]">{editError}</p>}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(item)}
                          className="min-h-[38px] rounded-md bg-[#0B1324] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
