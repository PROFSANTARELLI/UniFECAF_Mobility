import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  Briefcase,
  Compass,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Route,
  Settings,
  SlidersHorizontal,
  Sparkles,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  googleProvider,
  testFirestoreConnection,
} from './lib/firebase';
import {
  calculateProfileCompleteness,
  computeOpportunityMatch,
} from './lib/matchingEngine';
import { createDemoStudentData, DEMO_OPPORTUNITIES } from './data/demoSeed';
import { fetchAiStatus } from './services/aiClient';
import {
  addExperience,
  createMobilityPlanWithTasks,
  deleteAllStudentData,
  deleteApplication,
  deleteEvidence,
  deleteExperience,
  deleteMobilityPlan,
  deleteOpportunity,
  deletePlanTask,
  ensureUserAccount,
  fetchAdminLogs,
  fetchAllStudentsSummaryForAdmin,
  loadDemoProfileIntoStudent,
  makeId,
  recordActivityLog,
  saveInterviewSimulation,
  saveStudentProfile,
  seedDemoOpportunitiesIfAdmin,
  subscribeOpportunities,
  subscribePlanTasks,
  subscribeStudentWorkspace,
  toggleSavedOpportunity,
  updateMobilityPlan,
  upsertApplication,
  upsertEvidence,
  upsertOpportunity,
  upsertPlanTask,
  upsertSkill,
  deleteSkill,
} from './services/firestoreService';
import type {
  ActivityLog,
  ApplicationRecord,
  EvidenceItem,
  Experience,
  InterviewSimulation,
  MobilityPlan,
  MobilityPlanTask,
  Opportunity,
  OpportunityMatch,
  SavedOpportunity,
  StudentProfile,
  StudentSkill,
  UserAccount,
} from './types/mobility';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthLanding } from './components/AuthLanding';
import { StudentDashboard } from './components/StudentDashboard';
import { MobilityProfileView } from './components/MobilityProfileView';
import { OpportunityCatalog } from './components/OpportunityCatalog';
import { MobilityAcceleratorView } from './components/MobilityAcceleratorView';
import { JourneyTrackerView } from './components/JourneyTrackerView';
import { TalentBuilderView } from './components/TalentBuilderView';
import { ApplicationsTrackerView } from './components/ApplicationsTrackerView';
import { AiAssistantView } from './components/AiAssistantView';
import { AdminPortalView, type AdminStudentSummary } from './components/AdminPortalView';

type StudentTab =
  | 'dashboard'
  | 'profile'
  | 'opportunities'
  | 'plan'
  | 'journey'
  | 'portfolio'
  | 'applications'
  | 'assistant';

type AdminTab =
  | 'admin_dashboard'
  | 'admin_opportunities'
  | 'admin_students'
  | 'admin_mobility'
  | 'admin_indicators'
  | 'admin_settings';

function MobilityEngineApp() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);

  // Presentation Demo Mode (when user enters without Google Sign-In)
  const [demoMode, setDemoMode] = useState(false);
  const [workspaceRole, setWorkspaceRole] = useState<'student' | 'admin'>('student');
  const [activeTab, setActiveTab] = useState<StudentTab | AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);

  // Student Workspace State
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [skills, setSkills] = useState<StudentSkill[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [plans, setPlans] = useState<MobilityPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [planTasks, setPlanTasks] = useState<MobilityPlanTask[]>([]);
  const [evidences, setEvidences] = useState<EvidenceItem[]>([]);
  const [savedOpps, setSavedOpps] = useState<SavedOpportunity[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewSimulation[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  // Catalog & Admin State
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [adminStudents, setAdminStudents] = useState<AdminStudentSummary[]>([]);
  const [adminLogs, setAdminLogs] = useState<ActivityLog[]>([]);

  // Cross-module shortcuts
  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);
  const [preselectedPlanTarget, setPreselectedPlanTarget] = useState<{
    targetType: 'goal' | 'opportunity' | 'skill' | 'project';
    targetTitle: string;
    targetOpportunityId?: string;
    missingSkills?: string[];
  } | null>(null);
  const [preselectedAppOpp, setPreselectedAppOpp] = useState<Opportunity | null>(null);
  const [preselectedInterviewOpp, setPreselectedInterviewOpp] = useState<Opportunity | null>(null);

  // Demo-mode local tasks store across plans
  const [demoAllTasks, setDemoAllTasks] = useState<MobilityPlanTask[]>([]);

  // 1. Test connection & AI status on mount
  useEffect(() => {
    testFirestoreConnection();
    fetchAiStatus().then((st) => setAiConfigured(st.configured)).catch(() => setAiConfigured(false));
  }, []);

  // 2. Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.email) {
        setDemoMode(false);
        const isBootstrapAdmin =
          user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
          user.emailVerified;
        try {
          const account = await ensureUserAccount({
            uid: user.uid,
            displayName: user.displayName || 'Estudante UniFECAF',
            email: user.email,
            photoURL: user.photoURL || '',
            isBootstrapAdmin,
          });
          setUserAccount(account);
          if (account.role === 'admin') {
            await seedDemoOpportunitiesIfAdmin(user.uid);
          }
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Erro ao inicializar conta.');
        }
      } else {
        setUserAccount(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const isAdminUser = userAccount?.role === 'admin' || (demoMode && workspaceRole === 'admin');

  // 3. Subscribe to Firestore when authenticated
  useEffect(() => {
    if (!firebaseUser || demoMode) return;
    const unsubOpps = subscribeOpportunities(userAccount?.role === 'admin', (items) => {
      if (items.length === 0) {
        // Show non-persisted demo catalog fallback preview only if empty for non-admin
        setOpportunities([]);
      } else {
        setOpportunities(items);
      }
    });

    const unsubStudent = subscribeStudentWorkspace(firebaseUser.uid, {
      onProfile: setProfile,
      onSkills: setSkills,
      onExperiences: setExperiences,
      onPlans: (pls) => {
        setPlans(pls);
        setSelectedPlanId((prev) => prev || pls[0]?.id || null);
      },
      onEvidences: setEvidences,
      onSaved: setSavedOpps,
      onApplications: setApplications,
      onInterviews: setInterviews,
      onLogs: setLogs,
    });

    return () => {
      unsubOpps();
      unsubStudent();
    };
  }, [firebaseUser, demoMode, userAccount?.role]);

  // 4. Subscribe to tasks of active plan in Firestore mode
  useEffect(() => {
    if (!firebaseUser || demoMode) return;
    const targetPlanId = selectedPlanId || plans[0]?.id;
    if (!targetPlanId) {
      setPlanTasks([]);
      return;
    }
    return subscribePlanTasks(firebaseUser.uid, targetPlanId, setPlanTasks);
  }, [firebaseUser, demoMode, selectedPlanId, plans]);

  // 5. Load Admin summary when switching to Admin workspace
  const refreshAdminData = useCallback(async () => {
    if (demoMode) {
      const demo = createDemoStudentData('demo_lucas');
      setAdminStudents([
        {
          profile: demo.profile,
          skills: demo.skills,
          plans: [demo.plan],
          tasksCount: demo.tasks.length,
          completedTasksCount: demo.tasks.filter((t) => t.status === 'Concluída').length,
          evidences: demo.evidences,
          applications: demo.applications,
        },
      ]);
      return;
    }
    if (!firebaseUser || userAccount?.role !== 'admin') return;
    const [studs, aLogs] = await Promise.all([
      fetchAllStudentsSummaryForAdmin(),
      fetchAdminLogs(),
    ]);
    setAdminStudents(studs);
    setAdminLogs(aLogs);
  }, [demoMode, firebaseUser, userAccount?.role]);

  useEffect(() => {
    if (workspaceRole === 'admin') {
      refreshAdminData();
    }
  }, [workspaceRole, refreshAdminData]);

  // Effective tasks for current plan (handles both Firestore and Demo Mode)
  const effectivePlanTasks = useMemo(() => {
    if (!demoMode) return planTasks;
    const targetPlanId = selectedPlanId || plans[0]?.id;
    if (!targetPlanId) return [];
    return demoAllTasks
      .filter((t) => t.planId === targetPlanId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [demoMode, planTasks, demoAllTasks, selectedPlanId, plans]);

  // Completeness & Matching Memo
  const completeness = useMemo(
    () => calculateProfileCompleteness(profile, skills, experiences, evidences),
    [profile, skills, experiences, evidences]
  );

  const activeOpportunities = useMemo(
    () => opportunities.filter((o) => o.status === 'Ativa'),
    [opportunities]
  );

  const matchesMap = useMemo(() => {
    const map: Record<string, OpportunityMatch> = {};
    for (const opp of opportunities) {
      map[opp.id] = computeOpportunityMatch(profile, skills, experiences, evidences, opp);
    }
    return map;
  }, [opportunities, profile, skills, experiences, evidences]);

  // Auth Actions
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a autenticação com Google.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEnterDemoMode = (role: 'student' | 'admin') => {
    const demo = createDemoStudentData('demo_lucas');
    setDemoMode(true);
    setWorkspaceRole(role);
    setActiveTab(role === 'admin' ? 'admin_dashboard' : 'dashboard');
    setProfile(demo.profile);
    setSkills(demo.skills);
    setExperiences(demo.experiences);
    setPlans([demo.plan]);
    setSelectedPlanId(demo.plan.id);
    setDemoAllTasks(demo.tasks);
    setEvidences(demo.evidences);
    setSavedOpps(
      demo.savedOppIds.map((id) => ({
        id,
        userId: 'demo_lucas',
        opportunityId: id,
      }))
    );
    setApplications(demo.applications);
    setInterviews([demo.interview]);
    setOpportunities(
      DEMO_OPPORTUNITIES.map((o) => ({
        ...o,
        createdBy: 'demo_admin',
      }))
    );
    setLogs([
      {
        id: 'log_demo_1',
        actorId: 'demo_lucas',
        actorRole: 'student',
        action: 'PROFILE_DEMO_LOADED',
        summary: 'Ambiente carregado com dados demonstrativos de apresentação.',
      },
    ]);
    setAdminLogs([
      {
        id: 'log_admin_demo_1',
        actorId: 'demo_admin',
        actorRole: 'admin',
        action: 'OPPORTUNITIES_SEEDED',
        summary: '14 oportunidades demonstrativas carregadas para apresentação.',
      },
    ]);
  };

  const handleSignOut = async () => {
    if (demoMode) {
      setDemoMode(false);
      setProfile(null);
      setSkills([]);
      setExperiences([]);
      setPlans([]);
      setEvidences([]);
      setApplications([]);
      setOpportunities([]);
      return;
    }
    await signOut(auth);
  };

  // Unified CRUD Handlers (Firestore vs Interactive Demo Mode)
  const handleSaveProfile = async (
    data: Omit<StudentProfile, 'userId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    if (demoMode) {
      setProfile({ ...data, userId: 'demo_lucas' });
      return;
    }
    if (!firebaseUser) return;
    await saveStudentProfile(firebaseUser.uid, data, isNew);
    await recordActivityLog({
      actorId: firebaseUser.uid,
      actorRole: 'student',
      action: 'PROFILE_UPDATED',
      summary: 'Perfil de mobilidade atualizado.',
    });
  };

  const handleUpsertSkill = async (
    skill: Omit<StudentSkill, 'userId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    if (demoMode) {
      setSkills((prev) =>
        isNew
          ? [...prev, { ...skill, userId: 'demo_lucas' }]
          : prev.map((s) => (s.id === skill.id ? { ...s, ...skill } : s))
      );
      return;
    }
    if (!firebaseUser) return;
    await upsertSkill(firebaseUser.uid, skill, isNew);
  };

  const handleDeleteSkill = async (skillId: string) => {
    if (demoMode) {
      setSkills((prev) => prev.filter((s) => s.id !== skillId));
      return;
    }
    if (!firebaseUser) return;
    await deleteSkill(firebaseUser.uid, skillId);
  };

  const handleAddExperience = async (exp: Omit<Experience, 'userId' | 'createdAt'>) => {
    if (demoMode) {
      setExperiences((prev) => [...prev, { ...exp, userId: 'demo_lucas' }]);
      return;
    }
    if (!firebaseUser) return;
    await addExperience(firebaseUser.uid, exp);
  };

  const handleDeleteExperience = async (expId: string) => {
    if (demoMode) {
      setExperiences((prev) => prev.filter((e) => e.id !== expId));
      return;
    }
    if (!firebaseUser) return;
    await deleteExperience(firebaseUser.uid, expId);
  };

  const handleCreatePlan = async (
    plan: Omit<MobilityPlan, 'userId' | 'createdAt' | 'updatedAt'>,
    tasks: Array<Omit<MobilityPlanTask, 'userId' | 'planId' | 'createdAt' | 'updatedAt'>>
  ) => {
    if (demoMode) {
      setPlans((prev) => [...prev, { ...plan, userId: 'demo_lucas' }]);
      setDemoAllTasks((prev) => [
        ...prev,
        ...tasks.map((t) => ({ ...t, userId: 'demo_lucas', planId: plan.id })),
      ]);
      return;
    }
    if (!firebaseUser) return;
    await createMobilityPlanWithTasks(firebaseUser.uid, plan, tasks);
    await recordActivityLog({
      actorId: firebaseUser.uid,
      actorRole: 'student',
      action: 'PLAN_CREATED',
      targetType: 'mobilityPlan',
      targetId: plan.id,
      summary: `Criou plano: ${plan.title}`,
    });
  };

  const handleUpdatePlan = async (
    planId: string,
    patch: Partial<Pick<MobilityPlan, 'title' | 'objective' | 'diagnosis' | 'status' | 'difficultyNotes'>>
  ) => {
    if (demoMode) {
      setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, ...patch } : p)));
      return;
    }
    if (!firebaseUser) return;
    await updateMobilityPlan(firebaseUser.uid, planId, patch);
  };

  const handleDeletePlan = async (planId: string) => {
    if (demoMode) {
      setPlans((prev) => prev.filter((p) => p.id !== planId));
      setDemoAllTasks((prev) => prev.filter((t) => t.planId !== planId));
      return;
    }
    if (!firebaseUser) return;
    await deleteMobilityPlan(firebaseUser.uid, planId);
  };

  const handleUpsertTask = async (
    planId: string,
    task: Omit<MobilityPlanTask, 'userId' | 'planId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    if (demoMode) {
      setDemoAllTasks((prev) =>
        isNew
          ? [...prev, { ...task, userId: 'demo_lucas', planId }]
          : prev.map((t) => (t.id === task.id ? { ...t, ...task } : t))
      );
      return;
    }
    if (!firebaseUser) return;
    await upsertPlanTask(firebaseUser.uid, planId, task, isNew);
  };

  const handleDeleteTask = async (planId: string, taskId: string) => {
    if (demoMode) {
      setDemoAllTasks((prev) => prev.filter((t) => t.id !== taskId));
      return;
    }
    if (!firebaseUser) return;
    await deletePlanTask(firebaseUser.uid, planId, taskId);
  };

  const handleUpsertEvidence = async (
    evidence: Omit<EvidenceItem, 'userId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    if (demoMode) {
      setEvidences((prev) =>
        isNew
          ? [...prev, { ...evidence, userId: 'demo_lucas' }]
          : prev.map((e) => (e.id === evidence.id ? { ...e, ...evidence } : e))
      );
      const rel = (evidence.relatedSkills || []).map((r) => r.toLowerCase().trim());
      setSkills((prev) =>
        prev.map((sk) =>
          sk.evidenceStatus === 'Autodeclarada' && rel.includes(sk.name.toLowerCase().trim())
            ? { ...sk, evidenceStatus: 'Associada a evidência' }
            : sk
        )
      );
      return;
    }
    if (!firebaseUser) return;
    await upsertEvidence(firebaseUser.uid, evidence, isNew, skills);
    await recordActivityLog({
      actorId: firebaseUser.uid,
      actorRole: 'student',
      action: 'EVIDENCE_ADDED',
      targetType: 'evidence',
      targetId: evidence.id,
      summary: `Registrou evidência: ${evidence.title}`,
    });
  };

  const handleDeleteEvidence = async (evidenceId: string) => {
    if (demoMode) {
      setEvidences((prev) => prev.filter((e) => e.id !== evidenceId));
      return;
    }
    if (!firebaseUser) return;
    await deleteEvidence(firebaseUser.uid, evidenceId);
  };

  const handleToggleSaveOpp = async (oppId: string, currentlySaved: boolean) => {
    if (demoMode) {
      setSavedOpps((prev) =>
        currentlySaved
          ? prev.filter((s) => s.opportunityId !== oppId)
          : [...prev, { id: oppId, userId: 'demo_lucas', opportunityId: oppId }]
      );
      return;
    }
    if (!firebaseUser) return;
    await toggleSavedOpportunity(firebaseUser.uid, oppId, currentlySaved);
  };

  const handleUpsertApplication = async (
    app: Omit<ApplicationRecord, 'userId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    if (demoMode) {
      setApplications((prev) =>
        isNew
          ? [...prev, { ...app, userId: 'demo_lucas' }]
          : prev.map((a) => (a.id === app.id ? { ...a, ...app } : a))
      );
      return;
    }
    if (!firebaseUser) return;
    await upsertApplication(firebaseUser.uid, app, isNew);
    if (isNew) {
      await recordActivityLog({
        actorId: firebaseUser.uid,
        actorRole: 'student',
        action: 'APPLICATION_RECORDED',
        targetType: 'application',
        targetId: app.id,
        summary: `Registrou candidatura em ${app.opportunityTitle} (${app.status})`,
      });
    }
  };

  const handleDeleteApplication = async (appId: string) => {
    if (demoMode) {
      setApplications((prev) => prev.filter((a) => a.id !== appId));
      return;
    }
    if (!firebaseUser) return;
    await deleteApplication(firebaseUser.uid, appId);
  };

  const handleSaveInterview = async (sim: Omit<InterviewSimulation, 'userId' | 'createdAt'>) => {
    if (demoMode) {
      setInterviews((prev) => [{ ...sim, userId: 'demo_lucas' }, ...prev]);
      return;
    }
    if (!firebaseUser) return;
    await saveInterviewSimulation(firebaseUser.uid, sim);
    await recordActivityLog({
      actorId: firebaseUser.uid,
      actorRole: 'student',
      action: 'INTERVIEW_SIMULATED',
      targetType: 'interview',
      targetId: sim.id,
      summary: `Concluiu simulação de entrevista para ${sim.opportunityTitle}`,
    });
  };

  const handleLoadDemoProfile = async () => {
    if (demoMode) {
      handleEnterDemoMode(workspaceRole);
      return;
    }
    if (!firebaseUser) return;
    await loadDemoProfileIntoStudent(
      firebaseUser.uid,
      firebaseUser.displayName || undefined,
      firebaseUser.email || undefined
    );
  };

  const handleEraseStudentData = async () => {
    if (demoMode) {
      setProfile(null);
      setSkills([]);
      setExperiences([]);
      setPlans([]);
      setDemoAllTasks([]);
      setEvidences([]);
      setSavedOpps([]);
      setApplications([]);
      setInterviews([]);
      return;
    }
    if (!firebaseUser) return;
    await deleteAllStudentData(firebaseUser.uid);
  };

  // Admin Opportunity Actions
  const handleUpsertOpportunity = async (
    opp: Omit<Opportunity, 'createdBy' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    if (demoMode) {
      setOpportunities((prev) =>
        isNew
          ? [{ ...opp, createdBy: 'demo_admin' }, ...prev]
          : prev.map((o) => (o.id === opp.id ? { ...o, ...opp } : o))
      );
      return;
    }
    if (!firebaseUser) return;
    await upsertOpportunity(firebaseUser.uid, opp, isNew);
    await recordActivityLog({
      actorId: firebaseUser.uid,
      actorRole: 'admin',
      action: isNew ? 'OPPORTUNITY_CREATED' : 'OPPORTUNITY_UPDATED',
      targetType: 'opportunity',
      targetId: opp.id,
      summary: `${isNew ? 'Cadastrou' : 'Atualizou'} oportunidade: ${opp.title}`,
    });
  };

  const handleDeleteOpportunity = async (oppId: string) => {
    if (demoMode) {
      setOpportunities((prev) => prev.filter((o) => o.id !== oppId));
      return;
    }
    await deleteOpportunity(oppId);
  };

  const handleSeedDemoOpps = async (): Promise<number> => {
    if (demoMode) {
      setOpportunities(DEMO_OPPORTUNITIES.map((o) => ({ ...o, createdBy: 'demo_admin' })));
      return DEMO_OPPORTUNITIES.length;
    }
    if (!firebaseUser) return 0;
    return seedDemoOpportunitiesIfAdmin(firebaseUser.uid);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[#101B35]">
            UniFECAF Mobility Engine
          </p>
          <p className="text-xs text-[#6B7280]">Carregando ambiente...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser && !demoMode) {
    return (
      <AuthLanding
        onGoogleSignIn={handleGoogleSignIn}
        onEnterDemoMode={handleEnterDemoMode}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  const studentNav: Array<{ id: StudentTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'Meu perfil', icon: UserCircle },
    { id: 'opportunities', label: 'Oportunidades', icon: Compass },
    { id: 'plan', label: 'Meu plano', icon: Sparkles },
    { id: 'journey', label: 'Minha jornada', icon: Route },
    { id: 'portfolio', label: 'Portfólio', icon: FolderKanban },
    { id: 'applications', label: 'Candidaturas', icon: Briefcase },
    { id: 'assistant', label: 'Assistente IA', icon: MessageSquare },
  ];

  const adminNav: Array<{ id: AdminTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'admin_dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'admin_opportunities', label: 'Oportunidades', icon: Compass },
    { id: 'admin_students', label: 'Alunos', icon: Users },
    { id: 'admin_mobility', label: 'Mobilidade', icon: Route },
    { id: 'admin_indicators', label: 'Indicadores', icon: BarChart3 },
    { id: 'admin_settings', label: 'Configurações', icon: Settings },
  ];

  const currentNav = workspaceRole === 'admin' && isAdminUser ? adminNav : studentNav;
  const displayName = demoMode
    ? workspaceRole === 'admin'
      ? 'Gestão UniFECAF (Demo)'
      : profile?.fullName || 'Lucas Almeida (Demo)'
    : firebaseUser?.displayName || profile?.fullName || 'Estudante UniFECAF';

  const switchRole = (nextRole: 'student' | 'admin') => {
    setWorkspaceRole(nextRole);
    setActiveTab(nextRole === 'admin' ? 'admin_dashboard' : 'dashboard');
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#101B35] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col bg-[#101B35] text-white shrink-0 border-r border-slate-800">
        <div className="px-6 py-5 border-b border-white/10">
          <p className="font-display text-base font-bold tracking-tight">
            UniFECAF Mobility
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {workspaceRole === 'admin' && isAdminUser
              ? 'Ambiente Administrativo'
              : 'Ambiente do Aluno'}
          </p>
        </div>

        {/* Role Switcher for Admins */}
        {isAdminUser && (
          <div className="px-4 pt-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-white/5 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => switchRole('student')}
                className={`py-1.5 rounded-md font-medium transition-colors ${
                  workspaceRole === 'student'
                    ? 'bg-[#355CDE] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Aluno
              </button>
              <button
                type="button"
                onClick={() => switchRole('admin')}
                className={`py-1.5 rounded-md font-medium transition-colors ${
                  workspaceRole === 'admin'
                    ? 'bg-[#13B8A6] text-[#101B35]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Admin
              </button>
            </div>
          </div>
        )}

        <nav className="flex-1 px-3 py-4 space-y-1">
          {currentNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#355CDE] text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={
                firebaseUser?.photoURL ||
                '/src/assets/images/demo_student_avatar_1796067502587.jpg'
              }
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover bg-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {demoMode ? 'Modo Demonstrativo' : firebaseUser?.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{demoMode ? 'Sair da demonstração' : 'Sair da conta'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Clean 3-Zone Workspace Header) */}
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-2 text-[#101B35] rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs text-[#6B7280] truncate">
              {workspaceRole === 'admin' && isAdminUser ? 'Administração' : 'Aluno'} /{' '}
              <span className="font-medium text-[#101B35]">
                {currentNav.find((n) => n.id === activeTab)?.label || 'Painel'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {demoMode && (
              <span className="hidden sm:inline text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md whitespace-nowrap">
                Modo Demonstrativo (Dados Fictícios)
              </span>
            )}
            {demoMode && (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="px-3 py-1.5 bg-[#355CDE] text-white text-xs font-medium rounded-lg hover:bg-[#2a4bc2] whitespace-nowrap"
              >
                Conectar Google
              </button>
            )}
            {!demoMode && isAdminUser && (
              <button
                type="button"
                onClick={() => switchRole(workspaceRole === 'admin' ? 'student' : 'admin')}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F4F6F9] border border-slate-200 text-xs font-medium rounded-lg"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{workspaceRole === 'admin' ? 'Ver Aluno' : 'Ver Admin'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Slide-Over Menu */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#101B35]/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-[#101B35] text-white flex flex-col h-full p-4 z-10">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <span className="font-display text-base font-bold">UniFECAF Mobility</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Fechar menu"
                  className="p-1.5 text-slate-300 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
                {currentNav.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                        active ? 'bg-[#355CDE] text-white' : 'text-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium bg-white/10 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair</span>
              </button>
            </div>
          </div>
        )}

        {/* Viewport Body */}
        <main className="flex-1 p-5 lg:p-8 max-w-7xl w-full mx-auto">
          {workspaceRole === 'admin' && isAdminUser ? (
            <AdminPortalView
              activeSection={activeTab}
              opportunities={opportunities}
              students={adminStudents}
              logs={adminLogs}
              aiConfigured={aiConfigured}
              isDemoMode={demoMode}
              onRefreshAdminData={refreshAdminData}
              onSeedDemoOpportunities={handleSeedDemoOpps}
              onUpsertOpportunity={handleUpsertOpportunity}
              onDeleteOpportunity={handleDeleteOpportunity}
              makeId={makeId}
            />
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <StudentDashboard
                  profile={profile}
                  completeness={completeness}
                  skills={skills}
                  evidences={evidences}
                  plans={plans}
                  tasks={effectivePlanTasks}
                  applications={applications}
                  opportunities={activeOpportunities}
                  matchesMap={matchesMap}
                  onNavigate={(tab) => setActiveTab(tab as StudentTab)}
                  onSelectOpportunity={(opp) => {
                    setSelectedOpportunity(opp);
                    setActiveTab('opportunities');
                  }}
                  onLoadDemoProfile={handleLoadDemoProfile}
                  isDemoMode={demoMode}
                />
              )}

              {activeTab === 'profile' && (
                <MobilityProfileView
                  userId={firebaseUser?.uid || 'demo_lucas'}
                  userEmail={firebaseUser?.email || ''}
                  userName={firebaseUser?.displayName || ''}
                  profile={profile}
                  skills={skills}
                  experiences={experiences}
                  evidencesCount={evidences.length}
                  onSaveProfile={handleSaveProfile}
                  onUpsertSkill={handleUpsertSkill}
                  onDeleteSkill={handleDeleteSkill}
                  onAddExperience={handleAddExperience}
                  onDeleteExperience={handleDeleteExperience}
                  onLoadDemoProfile={handleLoadDemoProfile}
                  onEraseMyData={handleEraseStudentData}
                  makeId={makeId}
                />
              )}

              {activeTab === 'opportunities' && (
                <OpportunityCatalog
                  profile={profile}
                  skills={skills}
                  experiences={experiences}
                  evidencesCount={evidences.length}
                  opportunities={activeOpportunities}
                  matchesMap={matchesMap}
                  savedOpportunities={savedOpps}
                  selectedOpportunity={selectedOpportunity}
                  onSelectOpportunity={setSelectedOpportunity}
                  onToggleSave={handleToggleSaveOpp}
                  onPreparePlanForOpportunity={(opp, match) => {
                    setPreselectedPlanTarget({
                      targetType: 'opportunity',
                      targetTitle: opp.title,
                      targetOpportunityId: opp.id,
                      missingSkills: match.missingSkills,
                    });
                    setActiveTab('plan');
                  }}
                  onRegisterApplication={(opp) => {
                    setPreselectedAppOpp(opp);
                    setActiveTab('applications');
                  }}
                  onSimulateInterview={(opp) => {
                    setPreselectedInterviewOpp(opp);
                    setActiveTab('assistant');
                  }}
                />
              )}

              {activeTab === 'plan' && (
                <MobilityAcceleratorView
                  profile={profile}
                  skills={skills}
                  experiences={experiences}
                  evidencesCount={evidences.length}
                  opportunities={activeOpportunities}
                  matchesMap={matchesMap}
                  plans={plans}
                  selectedPlanId={selectedPlanId}
                  onSelectPlanId={setSelectedPlanId}
                  tasks={effectivePlanTasks}
                  preselectedTarget={preselectedPlanTarget}
                  onClearPreselectedTarget={() => setPreselectedPlanTarget(null)}
                  onCreatePlan={handleCreatePlan}
                  onUpdatePlan={handleUpdatePlan}
                  onDeletePlan={handleDeletePlan}
                  onUpsertTask={handleUpsertTask}
                  onDeleteTask={handleDeleteTask}
                  makeId={makeId}
                />
              )}

              {activeTab === 'journey' && (
                <JourneyTrackerView
                  plans={plans}
                  tasks={effectivePlanTasks}
                  evidences={evidences}
                  applications={applications}
                  interviews={interviews}
                  logs={logs}
                  onNavigate={(tab) => setActiveTab(tab as StudentTab)}
                />
              )}

              {activeTab === 'portfolio' && (
                <TalentBuilderView
                  evidences={evidences}
                  skills={skills}
                  opportunities={activeOpportunities}
                  onUpsertEvidence={handleUpsertEvidence}
                  onDeleteEvidence={handleDeleteEvidence}
                  makeId={makeId}
                />
              )}

              {activeTab === 'applications' && (
                <ApplicationsTrackerView
                  applications={applications}
                  opportunities={activeOpportunities}
                  preselectedOpp={preselectedAppOpp}
                  onClearPreselectedOpp={() => setPreselectedAppOpp(null)}
                  onUpsertApplication={handleUpsertApplication}
                  onDeleteApplication={handleDeleteApplication}
                  makeId={makeId}
                />
              )}

              {activeTab === 'assistant' && (
                <AiAssistantView
                  profile={profile}
                  skills={skills}
                  experiences={experiences}
                  evidencesCount={evidences.length}
                  plans={plans}
                  opportunities={activeOpportunities}
                  savedOpportunities={savedOpps}
                  interviews={interviews}
                  aiConfigured={aiConfigured}
                  preselectedInterviewOpp={preselectedInterviewOpp}
                  onClearPreselectedInterviewOpp={() => setPreselectedInterviewOpp(null)}
                  onSaveInterview={handleSaveInterview}
                  makeId={makeId}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MobilityEngineApp />
    </ErrorBoundary>
  );
}
