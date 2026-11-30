import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createDemoStudentData, DEMO_OPPORTUNITIES } from '../data/demoSeed';
import type {
  ActivityLog,
  ApplicationRecord,
  EvidenceItem,
  Experience,
  InterviewSimulation,
  MobilityPlan,
  MobilityPlanTask,
  Opportunity,
  SavedOpportunity,
  StudentProfile,
  StudentSkill,
  UserAccount,
  UserRole,
} from '../types/mobility';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function ensureUserAccount(params: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  isBootstrapAdmin: boolean;
}): Promise<UserAccount> {
  const userPath = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  const role: UserRole = params.isBootstrapAdmin ? 'admin' : 'student';

  try {
    const snap = await getDocs(query(collection(db, 'users'), where('uid', '==', params.uid)));
    if (snap.empty) {
      const payload: UserAccount = {
        uid: params.uid,
        displayName: params.displayName || 'Estudante UniFECAF',
        email: params.email,
        photoURL: params.photoURL || '',
        role,
        lgpdConsent: true,
        lgpdConsentAt: new Date().toISOString(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return payload;
    } else {
      const existing = snap.docs[0].data() as UserAccount;
      if (params.isBootstrapAdmin && existing.role !== 'admin') {
        await updateDoc(ref, { role: 'admin', updatedAt: serverTimestamp() });
        return { ...existing, role: 'admin' };
      }
      return existing;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateLgpdConsent(uid: string, consent: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      lgpdConsent: consent,
      lgpdConsentAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedDemoOpportunitiesIfAdmin(adminUid: string): Promise<number> {
  const path = 'opportunities';
  try {
    const existing = await getDocs(collection(db, path));
    if (!existing.empty) return 0;

    const batch = writeBatch(db);
    for (const item of DEMO_OPPORTUNITIES) {
      const ref = doc(db, path, item.id);
      batch.set(ref, {
        ...item,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return DEMO_OPPORTUNITIES.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadDemoProfileIntoStudent(
  uid: string,
  name?: string,
  email?: string
): Promise<void> {
  const demo = createDemoStudentData(uid, name, email);
  const basePath = `studentProfiles/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'studentProfiles', uid), {
      ...demo.profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const sk of demo.skills) {
      batch.set(doc(db, 'studentProfiles', uid, 'skills', sk.id), {
        ...sk,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const exp of demo.experiences) {
      batch.set(doc(db, 'studentProfiles', uid, 'experiences', exp.id), {
        ...exp,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'studentProfiles', uid, 'mobilityPlans', demo.plan.id), {
      ...demo.plan,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const task of demo.tasks) {
      batch.set(
        doc(db, 'studentProfiles', uid, 'mobilityPlans', demo.plan.id, 'tasks', task.id),
        {
          ...task,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }
      );
    }
    for (const ev of demo.evidences) {
      batch.set(doc(db, 'studentProfiles', uid, 'evidences', ev.id), {
        ...ev,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const oppId of demo.savedOppIds) {
      batch.set(doc(db, 'studentProfiles', uid, 'savedOpportunities', oppId), {
        id: oppId,
        userId: uid,
        opportunityId: oppId,
        savedAt: serverTimestamp(),
      });
    }
    for (const app of demo.applications) {
      batch.set(doc(db, 'studentProfiles', uid, 'applications', app.id), {
        ...app,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'studentProfiles', uid, 'interviews', demo.interview.id), {
      ...demo.interview,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, basePath);
  }
}

export async function saveStudentProfile(
  uid: string,
  data: Omit<StudentProfile, 'userId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `studentProfiles/${uid}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'studentProfiles', uid), {
        ...data,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'studentProfiles', uid), {
        ...data,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertSkill(
  uid: string,
  skill: Omit<StudentSkill, 'userId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `studentProfiles/${uid}/skills/${skill.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'studentProfiles', uid, 'skills', skill.id), {
        ...skill,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'studentProfiles', uid, 'skills', skill.id), {
        name: skill.name,
        category: skill.category,
        selfDeclaredLevel: skill.selfDeclaredLevel,
        evidenceStatus: skill.evidenceStatus,
        wantsToDevelop: skill.wantsToDevelop,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteSkill(uid: string, skillId: string): Promise<void> {
  const path = `studentProfiles/${uid}/skills/${skillId}`;
  try {
    await deleteDoc(doc(db, 'studentProfiles', uid, 'skills', skillId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addExperience(
  uid: string,
  exp: Omit<Experience, 'userId' | 'createdAt'>
): Promise<void> {
  const path = `studentProfiles/${uid}/experiences/${exp.id}`;
  try {
    await setDoc(doc(db, 'studentProfiles', uid, 'experiences', exp.id), {
      ...exp,
      userId: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteExperience(uid: string, expId: string): Promise<void> {
  const path = `studentProfiles/${uid}/experiences/${expId}`;
  try {
    await deleteDoc(doc(db, 'studentProfiles', uid, 'experiences', expId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createMobilityPlanWithTasks(
  uid: string,
  plan: Omit<MobilityPlan, 'userId' | 'createdAt' | 'updatedAt'>,
  tasks: Array<Omit<MobilityPlanTask, 'userId' | 'planId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `studentProfiles/${uid}/mobilityPlans/${plan.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'studentProfiles', uid, 'mobilityPlans', plan.id), {
      ...plan,
      userId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const t of tasks) {
      batch.set(
        doc(db, 'studentProfiles', uid, 'mobilityPlans', plan.id, 'tasks', t.id),
        {
          ...t,
          userId: uid,
          planId: plan.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMobilityPlan(
  uid: string,
  planId: string,
  patch: Partial<Pick<MobilityPlan, 'title' | 'objective' | 'diagnosis' | 'status' | 'difficultyNotes'>>
): Promise<void> {
  const path = `studentProfiles/${uid}/mobilityPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'studentProfiles', uid, 'mobilityPlans', planId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMobilityPlan(uid: string, planId: string): Promise<void> {
  const path = `studentProfiles/${uid}/mobilityPlans/${planId}`;
  try {
    const tasksSnap = await getDocs(
      collection(db, 'studentProfiles', uid, 'mobilityPlans', planId, 'tasks')
    );
    const batch = writeBatch(db);
    tasksSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'studentProfiles', uid, 'mobilityPlans', planId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertPlanTask(
  uid: string,
  planId: string,
  task: Omit<MobilityPlanTask, 'userId' | 'planId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `studentProfiles/${uid}/mobilityPlans/${planId}/tasks/${task.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'studentProfiles', uid, 'mobilityPlans', planId, 'tasks', task.id), {
        ...task,
        userId: uid,
        planId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'studentProfiles', uid, 'mobilityPlans', planId, 'tasks', task.id), {
        weekLabel: task.weekLabel,
        title: task.title,
        description: task.description || '',
        deliverable: task.deliverable || '',
        dueDate: task.dueDate || '',
        status: task.status,
        evidenceNote: task.evidenceNote || '',
        difficultyNote: task.difficultyNote || '',
        orderIndex: task.orderIndex,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePlanTask(uid: string, planId: string, taskId: string): Promise<void> {
  const path = `studentProfiles/${uid}/mobilityPlans/${planId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'studentProfiles', uid, 'mobilityPlans', planId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertEvidence(
  uid: string,
  evidence: Omit<EvidenceItem, 'userId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  existingSkills: StudentSkill[]
): Promise<void> {
  const path = `studentProfiles/${uid}/evidences/${evidence.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'studentProfiles', uid, 'evidences', evidence.id), {
        ...evidence,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'studentProfiles', uid, 'evidences', evidence.id), {
        title: evidence.title,
        description: evidence.description,
        category: evidence.category,
        relatedSkills: evidence.relatedSkills || [],
        date: evidence.date,
        link: evidence.link || '',
        attachmentName: evidence.attachmentName || '',
        associatedProject: evidence.associatedProject || '',
        associatedOpportunityId: evidence.associatedOpportunityId || '',
        updatedAt: serverTimestamp(),
      });
    }

    // Upgrade matching student skills from "Autodeclarada" to "Associada a evidência"
    const relatedLower = (evidence.relatedSkills || []).map((s) => s.toLowerCase().trim());
    for (const sk of existingSkills) {
      if (
        sk.evidenceStatus === 'Autodeclarada' &&
        relatedLower.includes(sk.name.toLowerCase().trim())
      ) {
        await updateDoc(doc(db, 'studentProfiles', uid, 'skills', sk.id), {
          evidenceStatus: 'Associada a evidência',
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteEvidence(uid: string, evidenceId: string): Promise<void> {
  const path = `studentProfiles/${uid}/evidences/${evidenceId}`;
  try {
    await deleteDoc(doc(db, 'studentProfiles', uid, 'evidences', evidenceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleSavedOpportunity(
  uid: string,
  oppId: string,
  currentlySaved: boolean
): Promise<void> {
  const path = `studentProfiles/${uid}/savedOpportunities/${oppId}`;
  try {
    if (currentlySaved) {
      await deleteDoc(doc(db, 'studentProfiles', uid, 'savedOpportunities', oppId));
    } else {
      await setDoc(doc(db, 'studentProfiles', uid, 'savedOpportunities', oppId), {
        id: oppId,
        userId: uid,
        opportunityId: oppId,
        savedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, currentlySaved ? OperationType.DELETE : OperationType.CREATE, path);
  }
}

export async function upsertApplication(
  uid: string,
  app: Omit<ApplicationRecord, 'userId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `studentProfiles/${uid}/applications/${app.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'studentProfiles', uid, 'applications', app.id), {
        ...app,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'studentProfiles', uid, 'applications', app.id), {
        opportunityId: app.opportunityId || '',
        opportunityTitle: app.opportunityTitle,
        organization: app.organization,
        appliedDate: app.appliedDate,
        link: app.link || '',
        status: app.status,
        notes: app.notes || '',
        nextStep: app.nextStep || '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteApplication(uid: string, appId: string): Promise<void> {
  const path = `studentProfiles/${uid}/applications/${appId}`;
  try {
    await deleteDoc(doc(db, 'studentProfiles', uid, 'applications', appId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveInterviewSimulation(
  uid: string,
  sim: Omit<InterviewSimulation, 'userId' | 'createdAt'>
): Promise<void> {
  const path = `studentProfiles/${uid}/interviews/${sim.id}`;
  try {
    await setDoc(doc(db, 'studentProfiles', uid, 'interviews', sim.id), {
      ...sim,
      userId: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertOpportunity(
  adminUid: string,
  opp: Omit<Opportunity, 'createdBy' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `opportunities/${opp.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'opportunities', opp.id), {
        ...opp,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'opportunities', opp.id), {
        title: opp.title,
        description: opp.description,
        organization: opp.organization,
        type: opp.type,
        area: opp.area,
        location: opp.location || '',
        modality: opp.modality,
        externalLink: opp.externalLink || '',
        publishedAt: opp.publishedAt || '',
        closingDate: opp.closingDate || '',
        status: opp.status,
        compensation: opp.compensation || '',
        hasCompensation: Boolean(opp.hasCompensation),
        requirements: opp.requirements || [],
        requiredSkills: opp.requiredSkills || [],
        experienceLevel: opp.experienceLevel || '',
        relatedCourses: opp.relatedCourses || [],
        additionalInfo: opp.additionalInfo || '',
        isDemoData: Boolean(opp.isDemoData),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteOpportunity(oppId: string): Promise<void> {
  const path = `opportunities/${oppId}`;
  try {
    await deleteDoc(doc(db, 'opportunities', oppId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordActivityLog(params: {
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetType?: string;
  targetId?: string;
  summary: string;
}): Promise<void> {
  const id = makeId('log');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType || '',
      targetId: params.targetId || '',
      summary: params.summary.slice(0, 390),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllStudentData(uid: string): Promise<void> {
  const basePath = `studentProfiles/${uid}`;
  try {
    const subcollections = ['skills', 'experiences', 'evidences', 'savedOpportunities', 'applications', 'interviews'];
    const batch = writeBatch(db);
    for (const sub of subcollections) {
      const snap = await getDocs(collection(db, 'studentProfiles', uid, sub));
      snap.docs.forEach((d) => batch.delete(d.ref));
    }
    const plansSnap = await getDocs(collection(db, 'studentProfiles', uid, 'mobilityPlans'));
    for (const planDoc of plansSnap.docs) {
      const tasksSnap = await getDocs(
        collection(db, 'studentProfiles', uid, 'mobilityPlans', planDoc.id, 'tasks')
      );
      tasksSnap.docs.forEach((t) => batch.delete(t.ref));
      batch.delete(planDoc.ref);
    }
    batch.delete(doc(db, 'studentProfiles', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, basePath);
  }
}

export function subscribeOpportunities(
  isAdmin: boolean,
  onData: (opps: Opportunity[]) => void
): Unsubscribe {
  const path = 'opportunities';
  const q = isAdmin
    ? query(collection(db, path))
    : query(collection(db, path), where('status', '==', 'Ativa'));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Opportunity);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeStudentWorkspace(
  uid: string,
  callbacks: {
    onProfile: (p: StudentProfile | null) => void;
    onSkills: (s: StudentSkill[]) => void;
    onExperiences: (e: Experience[]) => void;
    onPlans: (p: MobilityPlan[]) => void;
    onEvidences: (e: EvidenceItem[]) => void;
    onSaved: (s: SavedOpportunity[]) => void;
    onApplications: (a: ApplicationRecord[]) => void;
    onInterviews: (i: InterviewSimulation[]) => void;
    onLogs: (l: ActivityLog[]) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'studentProfiles', uid),
      (snap) => callbacks.onProfile(snap.exists() ? (snap.data() as StudentProfile) : null),
      (err) => handleFirestoreError(err, OperationType.GET, `studentProfiles/${uid}`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'studentProfiles', uid, 'skills'),
      (snap) => callbacks.onSkills(snap.docs.map((d) => d.data() as StudentSkill)),
      (err) => handleFirestoreError(err, OperationType.LIST, `studentProfiles/${uid}/skills`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'studentProfiles', uid, 'experiences'),
      (snap) => callbacks.onExperiences(snap.docs.map((d) => d.data() as Experience)),
      (err) => handleFirestoreError(err, OperationType.LIST, `studentProfiles/${uid}/experiences`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'studentProfiles', uid, 'mobilityPlans'),
      (snap) => callbacks.onPlans(snap.docs.map((d) => d.data() as MobilityPlan)),
      (err) => handleFirestoreError(err, OperationType.LIST, `studentProfiles/${uid}/mobilityPlans`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'studentProfiles', uid, 'evidences'),
      (snap) => callbacks.onEvidences(snap.docs.map((d) => d.data() as EvidenceItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, `studentProfiles/${uid}/evidences`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'studentProfiles', uid, 'savedOpportunities'),
      (snap) => callbacks.onSaved(snap.docs.map((d) => d.data() as SavedOpportunity)),
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `studentProfiles/${uid}/savedOpportunities`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'studentProfiles', uid, 'applications'),
      (snap) => callbacks.onApplications(snap.docs.map((d) => d.data() as ApplicationRecord)),
      (err) => handleFirestoreError(err, OperationType.LIST, `studentProfiles/${uid}/applications`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'studentProfiles', uid, 'interviews'),
      (snap) => callbacks.onInterviews(snap.docs.map((d) => d.data() as InterviewSimulation)),
      (err) => handleFirestoreError(err, OperationType.LIST, `studentProfiles/${uid}/interviews`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'activityLogs'), where('actorId', '==', uid), orderBy('createdAt', 'desc')),
      (snap) => callbacks.onLogs(snap.docs.map((d) => d.data() as ActivityLog)),
      () => {
        // Fallback without composite index if needed
        onSnapshot(
          query(collection(db, 'activityLogs'), where('actorId', '==', uid)),
          (snap2) => callbacks.onLogs(snap2.docs.map((d) => d.data() as ActivityLog)),
          (err2) => handleFirestoreError(err2, OperationType.LIST, 'activityLogs')
        );
      }
    )
  );

  return () => unsubs.forEach((u) => u());
}

export function subscribePlanTasks(
  uid: string,
  planId: string,
  onTasks: (tasks: MobilityPlanTask[]) => void
): Unsubscribe {
  const path = `studentProfiles/${uid}/mobilityPlans/${planId}/tasks`;
  return onSnapshot(
    query(collection(db, 'studentProfiles', uid, 'mobilityPlans', planId, 'tasks')),
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as MobilityPlanTask)
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
      onTasks(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function fetchAllStudentsSummaryForAdmin(): Promise<
  Array<{
    profile: StudentProfile;
    skills: StudentSkill[];
    plans: MobilityPlan[];
    tasksCount: number;
    completedTasksCount: number;
    evidences: EvidenceItem[];
    applications: ApplicationRecord[];
  }>
> {
  const path = 'studentProfiles';
  try {
    const profilesSnap = await getDocs(collection(db, 'studentProfiles'));
    const results = [];
    for (const pDoc of profilesSnap.docs) {
      const profile = pDoc.data() as StudentProfile;
      const uid = profile.userId;
      const [skillsSnap, plansSnap, evidencesSnap, appsSnap] = await Promise.all([
        getDocs(collection(db, 'studentProfiles', uid, 'skills')),
        getDocs(collection(db, 'studentProfiles', uid, 'mobilityPlans')),
        getDocs(collection(db, 'studentProfiles', uid, 'evidences')),
        getDocs(collection(db, 'studentProfiles', uid, 'applications')),
      ]);
      let tasksCount = 0;
      let completedTasksCount = 0;
      for (const pl of plansSnap.docs) {
        const tSnap = await getDocs(
          collection(db, 'studentProfiles', uid, 'mobilityPlans', pl.id, 'tasks')
        );
        tasksCount += tSnap.size;
        completedTasksCount += tSnap.docs.filter(
          (t) => (t.data() as MobilityPlanTask).status === 'Concluída'
        ).length;
      }
      results.push({
        profile,
        skills: skillsSnap.docs.map((d) => d.data() as StudentSkill),
        plans: plansSnap.docs.map((d) => d.data() as MobilityPlan),
        tasksCount,
        completedTasksCount,
        evidences: evidencesSnap.docs.map((d) => d.data() as EvidenceItem),
        applications: appsSnap.docs.map((d) => d.data() as ApplicationRecord),
      });
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminLogs(): Promise<ActivityLog[]> {
  try {
    const snap = await getDocs(collection(db, 'activityLogs'));
    return snap.docs.map((d) => d.data() as ActivityLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }
}
