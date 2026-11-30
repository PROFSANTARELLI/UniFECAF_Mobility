import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  OPPORTUNITY_AREAS,
  OPPORTUNITY_TYPES,
  type ActivityLog,
  type ApplicationRecord,
  type EvidenceItem,
  type Modality,
  type MobilityPlan,
  type Opportunity,
  type OpportunityStatus,
  type StudentProfile,
  type StudentSkill,
} from '../types/mobility';
import { ADMIN_DEMO_PILOT_COHORT } from '../data/demoSeed';

export interface AdminStudentSummary {
  profile: StudentProfile;
  skills: StudentSkill[];
  plans: MobilityPlan[];
  tasksCount: number;
  completedTasksCount: number;
  evidences: EvidenceItem[];
  applications: ApplicationRecord[];
}

interface AdminPortalViewProps {
  activeSection: string; // 'admin_dashboard' | 'admin_opportunities' | 'admin_students' | 'admin_mobility' | 'admin_indicators' | 'admin_settings'
  opportunities: Opportunity[];
  students: AdminStudentSummary[];
  logs: ActivityLog[];
  aiConfigured: boolean;
  isDemoMode: boolean;
  onRefreshAdminData: () => Promise<void>;
  onSeedDemoOpportunities: () => Promise<number>;
  onUpsertOpportunity: (
    opp: Omit<Opportunity, 'createdBy' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteOpportunity: (oppId: string) => Promise<void>;
  makeId: (prefix: string) => string;
}

export const AdminPortalView: React.FC<AdminPortalViewProps> = ({
  activeSection,
  opportunities,
  students,
  logs,
  aiConfigured,
  isDemoMode,
  onRefreshAdminData,
  onSeedDemoOpportunities,
  onUpsertOpportunity,
  onDeleteOpportunity,
  makeId,
}) => {
  // Opportunity CRUD Modal state
  const [editingOpp, setEditingOpp] = useState<Partial<Opportunity> | null>(null);
  const [isNewOpp, setIsNewOpp] = useState(true);
  const [oppSearch, setOppSearch] = useState('');
  const [oppStatusFilter, setOppStatusFilter] = useState<string>('Todas');
  const [oppTypeFilter, setOppTypeFilter] = useState<string>('Todos');

  // Student inspection state
  const [studentSearch, setStudentSearch] = useState('');
  const [studentCourseFilter, setStudentCourseFilter] = useState('Todos');
  const [inspectedStudent, setInspectedStudent] = useState<AdminStudentSummary | null>(null);

  // Indicators filters
  const [indCourse, setIndCourse] = useState('Todos');
  const [indType, setIndType] = useState('Todos');
  const [indModality, setIndModality] = useState('Todas');
  const [indStatus, setIndStatus] = useState('Todos');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Aggregate real metrics
  const metrics = useMemo(() => {
    const totalStudents = students.length;
    const activeStudents = students.filter(
      (s) => s.plans.length > 0 || s.evidences.length > 0 || s.applications.length > 0
    ).length;
    const completeProfiles = students.filter((s) => (s.profile.profileCompleteness ?? 0) >= 70).length;
    const totalPlans = students.reduce((acc, s) => acc + s.plans.length, 0);
    const activePlans = students.reduce(
      (acc, s) => acc + s.plans.filter((p) => p.status === 'active').length,
      0
    );
    const completedTasks = students.reduce((acc, s) => acc + s.completedTasksCount, 0);
    const totalApplications = students.reduce((acc, s) => acc + s.applications.length, 0);
    const interviewsCount = students.reduce(
      (acc, s) => acc + s.applications.filter((a) => a.status === 'Entrevista').length,
      0
    );
    const wonCount = students.reduce(
      (acc, s) => acc + s.applications.filter((a) => a.status === 'Aprovado').length,
      0
    );
    const totalEvidences = students.reduce((acc, s) => acc + s.evidences.length, 0);
    const estimatedMatches = totalStudents * opportunities.filter((o) => o.status === 'Ativa').length;

    return {
      totalStudents,
      activeStudents,
      completeProfiles,
      totalPlans,
      activePlans,
      completedTasks,
      totalOpportunities: opportunities.length,
      estimatedMatches,
      totalApplications,
      interviewsCount,
      wonCount,
      totalEvidences,
    };
  }, [students, opportunities]);

  const filteredOpps = useMemo(() => {
    const q = oppSearch.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (oppStatusFilter !== 'Todas' && o.status !== oppStatusFilter) return false;
      if (oppTypeFilter !== 'Todos' && o.type !== oppTypeFilter) return false;
      if (q) {
        const hay = `${o.title} ${o.organization} ${o.area}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [opportunities, oppSearch, oppStatusFilter, oppTypeFilter]);

  const uniqueCourses = useMemo(
    () => Array.from(new Set(students.map((s) => s.profile.course).filter(Boolean))),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (studentCourseFilter !== 'Todos' && s.profile.course !== studentCourseFilter) return false;
      if (q) {
        const hay = `${s.profile.fullName} ${s.profile.course} ${s.profile.desiredRole || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, studentSearch, studentCourseFilter]);

  const openNewOpportunityModal = () => {
    setIsNewOpp(true);
    setEditingOpp({
      id: makeId('opp'),
      title: '',
      description: '',
      organization: '',
      type: OPPORTUNITY_TYPES[0],
      area: OPPORTUNITY_AREAS[0],
      location: 'Taboão da Serra - SP',
      modality: 'Híbrido',
      externalLink: '',
      publishedAt: new Date().toISOString().slice(0, 10),
      closingDate: '',
      status: 'Ativa',
      compensation: '',
      hasCompensation: false,
      requirements: [],
      requiredSkills: [],
      experienceLevel: 'Estágio / Júnior',
      relatedCourses: [],
      additionalInfo: '',
      isDemoData: false,
    });
  };

  const handleSaveOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOpp?.title?.trim() || !editingOpp?.organization?.trim() || !editingOpp?.description?.trim()) {
      setErrorMessage('Preencha título, organização e descrição.');
      return;
    }
    setErrorMessage(null);
    try {
      await onUpsertOpportunity(
        {
          id: editingOpp.id || makeId('opp'),
          title: editingOpp.title.trim(),
          description: editingOpp.description.trim(),
          organization: editingOpp.organization.trim(),
          type: editingOpp.type || 'Estágio',
          area: editingOpp.area || 'Tecnologia',
          location: editingOpp.location?.trim() || '',
          modality: (editingOpp.modality as Modality) || 'Híbrido',
          externalLink: editingOpp.externalLink?.trim() || '',
          publishedAt: editingOpp.publishedAt || new Date().toISOString().slice(0, 10),
          closingDate: editingOpp.closingDate || '',
          status: (editingOpp.status as OpportunityStatus) || 'Ativa',
          compensation: editingOpp.compensation?.trim() || '',
          hasCompensation: Boolean(editingOpp.compensation?.trim()),
          requirements: editingOpp.requirements || [],
          requiredSkills: editingOpp.requiredSkills || [],
          experienceLevel: editingOpp.experienceLevel || '',
          relatedCourses: editingOpp.relatedCourses || [],
          additionalInfo: editingOpp.additionalInfo || '',
          isDemoData: Boolean(editingOpp.isDemoData),
        },
        isNewOpp
      );
      setEditingOpp(null);
      setStatusMessage(isNewOpp ? 'Oportunidade cadastrada.' : 'Oportunidade atualizada.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao salvar oportunidade.');
    }
  };

  const handleExportOpportunitiesCsv = () => {
    const header = ['ID', 'Titulo', 'Organizacao', 'Tipo', 'Area', 'Modalidade', 'Status', 'Prazo'];
    const rows = filteredOpps.map((o) =>
      [o.id, o.title, o.organization, o.type, o.area, o.modality, o.status, o.closingDate || '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'unifecaf_oportunidades.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {statusMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* 1. ADMIN DASHBOARD */}
      {activeSection === 'admin_dashboard' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#101B35]">
                Painel Administrativo — UniFECAF Mobility Engine
              </h1>
              <p className="text-sm text-[#6B7280] mt-1">
                Monitoramento operacional de estudantes, oportunidades, planos e resultados reais da plataforma.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshAdminData}
              className="px-4 py-2 bg-white border border-slate-200 text-xs font-medium text-[#101B35] rounded-lg hover:bg-slate-50 whitespace-nowrap self-start"
            >
              Atualizar indicadores
            </button>
          </div>

          <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[
              { label: 'Alunos cadastrados', value: metrics.totalStudents },
              { label: 'Alunos ativos', value: metrics.activeStudents },
              { label: 'Perfis completos (≥ 70%)', value: metrics.completeProfiles },
              { label: 'Planos gerados', value: metrics.totalPlans },
              { label: 'Planos em andamento', value: metrics.activePlans },
              { label: 'Tarefas concluídas', value: metrics.completedTasks },
              { label: 'Oportunidades cadastradas', value: metrics.totalOpportunities },
              { label: 'Matches calculados', value: metrics.estimatedMatches },
              { label: 'Candidaturas registradas', value: metrics.totalApplications },
              { label: 'Entrevistas registradas', value: metrics.interviewsCount },
              { label: 'Oportunidades conquistadas', value: metrics.wonCount },
              { label: 'Evidências no portfólio', value: metrics.totalEvidences },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-[#6B7280]">{kpi.label}</p>
                <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums mt-1">
                  {kpi.value}
                </p>
              </div>
            ))}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#101B35]">
              Visão rápida de engajamento recente
            </h2>
            <p className="text-xs text-[#6B7280]">
              {isDemoMode
                ? 'Ambiente em modo demonstrativo com aluno fictício de referência.'
                : 'Dados reais agregados diretamente da base Firestore.'}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-[#6B7280]">
                    <th className="py-2 pr-4 font-medium">Estudante</th>
                    <th className="py-2 pr-4 font-medium">Curso</th>
                    <th className="py-2 pr-4 font-medium">Perfil</th>
                    <th className="py-2 pr-4 font-medium">Planos</th>
                    <th className="py-2 pr-4 font-medium">Evidências</th>
                    <th className="py-2 font-medium">Candidaturas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st) => (
                    <tr key={st.profile.userId}>
                      <td className="py-2.5 pr-4 font-medium text-[#101B35]">
                        {st.profile.fullName}
                        {st.profile.isDemoData ? ' (Demo)' : ''}
                      </td>
                      <td className="py-2.5 pr-4 text-[#6B7280]">{st.profile.course}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">
                        {st.profile.profileCompleteness ?? 0}%
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">
                        {st.plans.length}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">
                        {st.evidences.length}
                      </td>
                      <td className="py-2.5 font-mono text-xs tabular-nums">
                        {st.applications.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* 2. GESTÃO DE OPORTUNIDADES */}
      {activeSection === 'admin_opportunities' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#101B35]">
                Gestão de Oportunidades
              </h1>
              <p className="text-sm text-[#6B7280] mt-1">
                Cadastre, edite, ative, arquive ou exporte oportunidades do catálogo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const count = await onSeedDemoOpportunities();
                  setStatusMessage(
                    count > 0
                      ? `${count} oportunidades demonstrativas adicionadas.`
                      : 'Catálogo já possui oportunidades cadastradas.'
                  );
                  setTimeout(() => setStatusMessage(null), 3500);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-xs font-medium text-[#101B35] rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Semear 14 Demo</span>
              </button>
              <button
                type="button"
                onClick={handleExportOpportunitiesCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-xs font-medium text-[#101B35] rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
              <button
                type="button"
                onClick={openNewOpportunityModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Nova oportunidade</span>
              </button>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar oportunidade ou organização..."
                value={oppSearch}
                onChange={(e) => setOppSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <select
              value={oppTypeFilter}
              onChange={(e) => setOppTypeFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Todos">Todos os tipos</option>
              {OPPORTUNITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={oppStatusFilter}
              onChange={(e) => setOppStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Todas">Todos os status</option>
              <option value="Ativa">Ativa</option>
              <option value="Em revisão">Em revisão</option>
              <option value="Encerrada">Encerrada</option>
              <option value="Arquivada">Arquivada</option>
            </select>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs text-[#6B7280]">
                    <th className="py-3 px-4 font-medium">Título / Organização</th>
                    <th className="py-3 px-4 font-medium">Tipo e Área</th>
                    <th className="py-3 px-4 font-medium">Modalidade</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOpps.map((o) => (
                    <tr key={o.id} className="hover:bg-[#F4F6F9]/50">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#101B35]">
                          {o.title}
                          {o.isDemoData ? ' (Demo)' : ''}
                        </p>
                        <p className="text-xs text-[#6B7280]">{o.organization}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6B7280]">
                        {o.type} · {o.area}
                      </td>
                      <td className="py-3 px-4 text-xs">{o.modality}</td>
                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          onChange={(e) =>
                            onUpsertOpportunity(
                              { ...o, status: e.target.value as OpportunityStatus },
                              false
                            )
                          }
                          className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="Ativa">Ativa</option>
                          <option value="Em revisão">Em revisão</option>
                          <option value="Encerrada">Encerrada</option>
                          <option value="Arquivada">Arquivada</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewOpp(false);
                            setEditingOpp(o);
                          }}
                          aria-label={`Editar ${o.title}`}
                          className="p-1.5 text-[#6B7280] hover:text-[#355CDE]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOpportunity(o.id)}
                          aria-label={`Excluir ${o.title}`}
                          className="p-1.5 text-[#6B7280] hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* 3. GESTÃO DE ALUNOS */}
      {activeSection === 'admin_students' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#101B35]">Gestão de Alunos</h1>
            <p className="text-sm text-[#6B7280] mt-1">
              Consulte perfis, objetivos, competências, planos, evidências e candidaturas registradas.
            </p>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar aluno por nome, curso ou objetivo..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <select
              value={studentCourseFilter}
              onChange={(e) => setStudentCourseFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Todos">Todos os cursos</option>
              {uniqueCourses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs text-[#6B7280]">
                    <th className="py-3 px-4 font-medium">Aluno</th>
                    <th className="py-3 px-4 font-medium">Curso / Semestre</th>
                    <th className="py-3 px-4 font-medium">Objetivo</th>
                    <th className="py-3 px-4 font-medium">Competências</th>
                    <th className="py-3 px-4 font-medium">Progresso</th>
                    <th className="py-3 px-4 font-medium text-right">Detalhe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((st) => (
                    <tr key={st.profile.userId} className="hover:bg-[#F4F6F9]/50">
                      <td className="py-3 px-4 font-medium text-[#101B35]">
                        {st.profile.fullName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6B7280]">
                        {st.profile.course} · {st.profile.semester}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#101B35]">
                        {st.profile.desiredRole || st.profile.desiredArea || 'Não definido'}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums">
                        {st.skills.length}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums">
                        {st.completedTasksCount}/{st.tasksCount} tarefas
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setInspectedStudent(st)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#F4F6F9] rounded-lg hover:bg-slate-200/70"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Visualizar</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* 4. ACOMPANHAMENTO DE JORNADAS (MOBILIDADE) */}
      {activeSection === 'admin_mobility' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#101B35]">
              Acompanhamento de Jornadas de Mobilidade
            </h1>
            <p className="text-sm text-[#6B7280] mt-1">
              Visão detalhada de execução de planos, produção de evidências e avanço em processos seletivos.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {students.map((st) => {
              const rate =
                st.tasksCount > 0 ? Math.round((st.completedTasksCount / st.tasksCount) * 100) : 0;
              return (
                <article
                  key={st.profile.userId}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#101B35]">
                        {st.profile.fullName}
                      </h2>
                      <p className="text-xs text-[#6B7280]">
                        {st.profile.course} · {st.profile.desiredRole || 'Sem meta definida'}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#355CDE] tabular-nums">
                      {rate}% tarefas
                    </span>
                  </div>

                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#13B8A6] rounded-full"
                      style={{ width: `${rate}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                    <div className="bg-[#F4F6F9] rounded-lg p-3">
                      <span className="text-[#6B7280] block">Planos</span>
                      <span className="font-semibold text-[#101B35] tabular-nums">
                        {st.plans.length}
                      </span>
                    </div>
                    <div className="bg-[#F4F6F9] rounded-lg p-3">
                      <span className="text-[#6B7280] block">Evidências</span>
                      <span className="font-semibold text-[#101B35] tabular-nums">
                        {st.evidences.length}
                      </span>
                    </div>
                    <div className="bg-[#F4F6F9] rounded-lg p-3">
                      <span className="text-[#6B7280] block">Candidaturas</span>
                      <span className="font-semibold text-[#101B35] tabular-nums">
                        {st.applications.length}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. INDICADORES (DASHBOARD ANALÍTICO DO PILOTO) */}
      {activeSection === 'admin_indicators' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#101B35]">
              Indicadores e Analítica do Piloto
            </h1>
            <p className="text-sm text-[#6B7280] mt-1">
              {ADMIN_DEMO_PILOT_COHORT.notice}
            </p>
          </div>

          {/* Analytical Filters */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={indCourse}
              onChange={(e) => setIndCourse(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Todos">Curso: Todos</option>
              {ADMIN_DEMO_PILOT_COHORT.courseDistribution.map((c) => (
                <option key={c.course} value={c.course}>
                  {c.course}
                </option>
              ))}
            </select>
            <select
              value={indType}
              onChange={(e) => setIndType(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Todos">Tipo: Todos</option>
              {OPPORTUNITY_TYPES.slice(0, 6).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={indModality}
              onChange={(e) => setIndModality(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Todas">Modalidade: Todas</option>
              <option value="Presencial">Presencial</option>
              <option value="Híbrido">Híbrido</option>
              <option value="Remoto">Remoto</option>
            </select>
            <select
              value={indStatus}
              onChange={(e) => setIndStatus(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Todos">Status: Todos</option>
              <option value="Ativa">Ativa</option>
              <option value="Encerrada">Encerrada</option>
            </select>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Monthly Trend SVG Chart */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#101B35]">
                    Evolução mensal do piloto (Dados Demonstrativos)
                  </h2>
                  <p className="text-xs text-[#6B7280]">
                    Planos iniciados, evidências produzidas e candidaturas registradas
                  </p>
                </div>
                <span className="text-[11px] text-[#6B7280]">Série Jul–Nov 2026</span>
              </div>

              <div className="space-y-3 pt-2">
                {ADMIN_DEMO_PILOT_COHORT.monthlyEngagement.map((row) => (
                  <div key={row.month} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <span className="col-span-1 font-mono text-[#6B7280]">{row.month}</span>
                    <div className="col-span-11 space-y-1">
                      <div className="flex items-center gap-2">
                        <div
                          className="h-2 bg-[#355CDE] rounded-full"
                          style={{ width: `${Math.min(100, row.evidences)}%` }}
                        />
                        <span className="font-mono text-[11px] tabular-nums text-[#6B7280]">
                          {row.evidences} evidências · {row.plans} planos · {row.applications} candidaturas
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Top Developed Skills */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#101B35]">
                Competências mais trabalhadas (Demo Piloto)
              </h2>
              <div className="space-y-3">
                {ADMIN_DEMO_PILOT_COHORT.topDevelopedSkills.map((sk) => (
                  <div key={sk.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#101B35] font-medium">{sk.name}</span>
                      <span className="font-mono text-[#6B7280] tabular-nums">
                        {sk.students} alunos
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#13B8A6] rounded-full"
                        style={{ width: `${Math.min(100, (sk.students / 45) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Filtered Opportunity Catalog Breakdown (Live) */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#101B35]">
              Aderência do catálogo real aos filtros selecionados
            </h2>
            <p className="text-xs text-[#6B7280]">
              {
                opportunities.filter((o) => {
                  if (indType !== 'Todos' && o.type !== indType) return false;
                  if (indModality !== 'Todas' && o.modality !== indModality) return false;
                  if (indStatus !== 'Todos' && o.status !== indStatus) return false;
                  return true;
                }).length
              }{' '}
              oportunidades reais correspondem aos filtros atuais (Modalidade: {indModality}, Tipo: {indType}, Status: {indStatus}).
            </p>
          </section>
        </div>
      )}

      {/* 6. CONFIGURAÇÕES E LOGS */}
      {activeSection === 'admin_settings' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#101B35]">
              Configurações e Governança
            </h1>
            <p className="text-sm text-[#6B7280] mt-1">
              Status de integração de IA, governança de dados LGPD e registro de auditoria.
            </p>
          </div>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <h2 className="font-display text-base font-semibold text-[#101B35]">
                Camada de Inteligência Artificial
              </h2>
              <p className="text-sm text-slate-600">
                {aiConfigured
                  ? 'Integração servidor-servidor ativa via variável de ambiente GEMINI_API_KEY (modelo gemini-4-hydrogen).'
                  : 'GEMINI_API_KEY não configurada no servidor. Os recursos de IA operam em modo demonstrativo identificado.'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <h2 className="font-display text-base font-semibold text-[#101B35]">
                Isolamento de Dados e LGPD
              </h2>
              <p className="text-sm text-slate-600">
                Regras Firestore garantem que estudantes acessem apenas seus próprios perfis, evidências e candidaturas. PII não é enviada nos prompts de IA.
              </p>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#101B35]">
              Registro de atividades administrativas e da plataforma
            </h2>
            {logs.length === 0 ? (
              <p className="text-xs text-[#6B7280]">Nenhum log registrado ainda.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {logs.slice(0, 20).map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-semibold text-[#101B35]">{log.action}</span>
                      <span className="text-[#6B7280]"> — {log.summary}</span>
                    </div>
                    <span className="text-[#6B7280] shrink-0">{log.actorRole}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Opportunity Create/Edit Modal */}
      {editingOpp && (
        <div
          className="fixed inset-0 z-50 bg-[#101B35]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-[#101B35]">
                {isNewOpp ? 'Cadastrar Oportunidade' : 'Editar Oportunidade'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingOpp(null)}
                className="p-1.5 text-[#6B7280] hover:text-[#101B35]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOpportunity} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block md:col-span-2">
                  <span className="text-xs font-medium">Título *</span>
                  <input
                    type="text"
                    required
                    value={editingOpp.title || ''}
                    onChange={(e) => setEditingOpp({ ...editingOpp, title: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Organização *</span>
                  <input
                    type="text"
                    required
                    value={editingOpp.organization || ''}
                    onChange={(e) =>
                      setEditingOpp({ ...editingOpp, organization: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Tipo</span>
                  <select
                    value={editingOpp.type || OPPORTUNITY_TYPES[0]}
                    onChange={(e) => setEditingOpp({ ...editingOpp, type: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {OPPORTUNITY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Área</span>
                  <select
                    value={editingOpp.area || OPPORTUNITY_AREAS[0]}
                    onChange={(e) => setEditingOpp({ ...editingOpp, area: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {OPPORTUNITY_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Modalidade</span>
                  <select
                    value={editingOpp.modality || 'Híbrido'}
                    onChange={(e) =>
                      setEditingOpp({ ...editingOpp, modality: e.target.value as Modality })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Presencial">Presencial</option>
                    <option value="Híbrido">Híbrido</option>
                    <option value="Remoto">Remoto</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Localização</span>
                  <input
                    type="text"
                    value={editingOpp.location || ''}
                    onChange={(e) => setEditingOpp({ ...editingOpp, location: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Remuneração / Bolsa</span>
                  <input
                    type="text"
                    placeholder="Ex.: R$ 2.000,00"
                    value={editingOpp.compensation || ''}
                    onChange={(e) =>
                      setEditingOpp({ ...editingOpp, compensation: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Data de encerramento</span>
                  <input
                    type="date"
                    value={editingOpp.closingDate || ''}
                    onChange={(e) =>
                      setEditingOpp({ ...editingOpp, closingDate: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Link externo</span>
                  <input
                    type="url"
                    value={editingOpp.externalLink || ''}
                    onChange={(e) =>
                      setEditingOpp({ ...editingOpp, externalLink: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="text-xs font-medium">
                    Competências necessárias (separadas por vírgula)
                  </span>
                  <input
                    type="text"
                    placeholder="Ex.: SQL, Python, Power BI, Git"
                    value={(editingOpp.requiredSkills || []).join(', ')}
                    onChange={(e) =>
                      setEditingOpp({
                        ...editingOpp,
                        requiredSkills: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 15),
                      })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="text-xs font-medium">Requisitos (separados por vírgula)</span>
                  <input
                    type="text"
                    placeholder="Ex.: Cursando graduação, Portfólio prático"
                    value={(editingOpp.requirements || []).join(', ')}
                    onChange={(e) =>
                      setEditingOpp({
                        ...editingOpp,
                        requirements: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 15),
                      })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="text-xs font-medium">Descrição completa *</span>
                  <textarea
                    rows={3}
                    required
                    value={editingOpp.description || ''}
                    onChange={(e) =>
                      setEditingOpp({ ...editingOpp, description: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOpp(null)}
                  className="px-4 py-2 border border-slate-200 text-xs font-medium rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f]"
                >
                  Salvar oportunidade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Student Modal */}
      {inspectedStudent && (
        <div
          className="fixed inset-0 z-50 bg-[#101B35]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#101B35]">
                  {inspectedStudent.profile.fullName}
                </h2>
                <p className="text-xs text-[#6B7280]">
                  {inspectedStudent.profile.course} · {inspectedStudent.profile.semester}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedStudent(null)}
                className="p-1.5 text-[#6B7280] hover:text-[#101B35]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p>
                <span className="font-semibold">Objetivo desejado:</span>{' '}
                {inspectedStudent.profile.desiredRole || 'Não informado'}
              </p>
              <p>
                <span className="font-semibold">Meta curto prazo:</span>{' '}
                {inspectedStudent.profile.shortTermGoal || 'Não informado'}
              </p>
              <p>
                <span className="font-semibold">Disponibilidade:</span>{' '}
                {inspectedStudent.profile.weeklyHours}h/semana ·{' '}
                {inspectedStudent.profile.preferredModality}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#101B35] mb-1.5">
                Competências ({inspectedStudent.skills.length})
              </h3>
              <p className="text-xs text-slate-600">
                {inspectedStudent.skills
                  .map((s) => `${s.name} (${s.selfDeclaredLevel} · ${s.evidenceStatus})`)
                  .join(' | ') || 'Nenhuma competência'}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#101B35] mb-1.5">
                Evidências ({inspectedStudent.evidences.length})
              </h3>
              <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                {inspectedStudent.evidences.map((e) => (
                  <li key={e.id}>
                    {e.title} ({e.category})
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#101B35] mb-1.5">
                Candidaturas ({inspectedStudent.applications.length})
              </h3>
              <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                {inspectedStudent.applications.map((a) => (
                  <li key={a.id}>
                    {a.opportunityTitle} — {a.organization} ({a.status})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
