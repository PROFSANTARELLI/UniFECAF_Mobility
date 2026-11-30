import React from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Compass,
  FolderKanban,
  Layers,
  Target,
} from 'lucide-react';
import type {
  ApplicationRecord,
  EvidenceItem,
  MobilityPlan,
  MobilityPlanTask,
  Opportunity,
  OpportunityMatch,
  StudentProfile,
  StudentSkill,
} from '../types/mobility';

interface StudentDashboardProps {
  profile: StudentProfile | null;
  completeness: number;
  skills: StudentSkill[];
  evidences: EvidenceItem[];
  plans: MobilityPlan[];
  tasks: MobilityPlanTask[];
  applications: ApplicationRecord[];
  opportunities: Opportunity[];
  matchesMap: Record<string, OpportunityMatch>;
  onNavigate: (tab: string) => void;
  onSelectOpportunity: (opp: Opportunity) => void;
  onLoadDemoProfile: () => void;
  isDemoMode: boolean;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  profile,
  completeness,
  skills,
  evidences,
  plans,
  tasks,
  applications,
  opportunities,
  matchesMap,
  onNavigate,
  onSelectOpportunity,
  onLoadDemoProfile,
  isDemoMode,
}) => {
  const firstName = profile?.fullName?.split(' ')[0] || 'Estudante';
  const activePlans = plans.filter((p) => p.status === 'active');
  const pendingTasks = tasks.filter((t) => t.status === 'Não iniciada' || t.status === 'Em andamento');
  const completedTasks = tasks.filter((t) => t.status === 'Concluída');
  const compatibleOpps = opportunities.filter((o) => (matchesMap[o.id]?.score ?? 0) >= 60);

  const topOpportunities = [...opportunities]
    .sort((a, b) => (matchesMap[b.id]?.score ?? 0) - (matchesMap[a.id]?.score ?? 0))
    .slice(0, 3);

  // Determine the single highest-impact "Meu próximo passo"
  const nextPendingTask = pendingTasks[0];
  let nextStepTitle = 'Complete seu Perfil de Mobilidade para ativar recomendações precisas.';
  let nextStepReason =
    'Informar seu objetivo profissional, curso e competências permite calcular sua compatibilidade real com o catálogo.';
  let nextStepDeadline = 'Sugestão: hoje (10 min)';
  let nextStepActionLabel = 'Completar meu perfil';
  let nextStepTargetTab = 'profile';

  if (completeness >= 65 && skills.length < 3) {
    nextStepTitle = 'Cadastre pelo menos 3 competências no seu perfil.';
    nextStepReason =
      'O motor de matching utiliza suas habilidades declaradas e evidenciadas para apontar lacunas práticas.';
    nextStepDeadline = 'Sugestão: próximos 2 dias';
    nextStepActionLabel = 'Cadastrar competências';
    nextStepTargetTab = 'profile';
  } else if (completeness >= 65 && activePlans.length === 0) {
    nextStepTitle = 'Gere seu primeiro Plano de Mobilidade de 30 dias.';
    nextStepReason =
      'Transforme sua meta profissional ou uma oportunidade salva em entregáveis semanais adaptados à sua rotina.';
    nextStepDeadline = 'Sugestão: esta semana';
    nextStepActionLabel = 'Criar plano de ação';
    nextStepTargetTab = 'plan';
  } else if (nextPendingTask) {
    nextStepTitle = `Seu próximo passo é: ${nextPendingTask.title}`;
    nextStepReason = nextPendingTask.deliverable
      ? `Entregável previsto: ${nextPendingTask.deliverable}. Concluir esta etapa fortalece sua prontidão prática.`
      : 'Avançar nas tarefas do seu plano ativo mantém sua trajetória consistente rumo às oportunidades.';
    nextStepDeadline = nextPendingTask.dueDate
      ? `Prazo sugerido: ${nextPendingTask.dueDate}`
      : `Etapa: ${nextPendingTask.weekLabel}`;
    nextStepActionLabel = 'Abrir meu plano';
    nextStepTargetTab = 'plan';
  } else if (evidences.length === 0) {
    nextStepTitle = 'Registre seu primeiro projeto ou trabalho no Portfólio de Evidências.';
    nextStepReason =
      'Competências associadas a evidências concretas elevam sua credibilidade e seu índice de compatibilidade.';
    nextStepDeadline = 'Sugestão: próximos 5 dias';
    nextStepActionLabel = 'Adicionar evidência';
    nextStepTargetTab = 'portfolio';
  } else if (applications.length === 0 && topOpportunities.length > 0) {
    nextStepTitle = 'Explore oportunidades compatíveis e registre sua primeira candidatura.';
    nextStepReason =
      'Você já construiu base e evidências; agora é hora de converter preparação em movimento real.';
    nextStepDeadline = 'Sugestão: esta semana';
    nextStepActionLabel = 'Explorar oportunidades';
    nextStepTargetTab = 'opportunities';
  }

  // Real-action-based Journey Milestones (never assumes employment automatically)
  const journeySteps = [
    {
      label: 'Objetivo definido',
      done: Boolean(profile?.desiredRole || profile?.desiredArea || profile?.shortTermGoal),
    },
    {
      label: 'Perfil construído',
      done: completeness >= 60,
    },
    {
      label: 'Competências identificadas',
      done: skills.length >= 3,
    },
    {
      label: 'Plano iniciado',
      done: plans.length > 0,
    },
    {
      label: 'Evidências desenvolvidas',
      done: evidences.length > 0,
    },
    {
      label: 'Oportunidades exploradas',
      done: opportunities.length > 0 && completeness >= 40,
    },
    {
      label: 'Candidaturas realizadas',
      done: applications.some((a) =>
        ['Candidatado', 'Entrevista', 'Aprovado'].includes(a.status)
      ),
    },
  ];
  const completedMilestones = journeySteps.filter((s) => s.done).length;

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-[#101B35] tracking-tight [text-wrap:balance]">
            Olá, {firstName}. Vamos avançar na sua trajetória?
          </h1>
          <p className="text-sm text-[#6B7280] mt-1">
            {profile?.desiredRole
              ? `Foco atual em ${profile.desiredRole} · Cada evidência registrada aproxima você das oportunidades certas.`
              : 'Cada competência estruturada e cada projeto documentado amplia suas possibilidades de mobilidade.'}
          </p>
        </div>

        {!profile && !isDemoMode && (
          <button
            type="button"
            onClick={onLoadDemoProfile}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-[#101B35] text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Carregar Perfil Demonstrativo (Lucas Almeida)
          </button>
        )}
      </section>

      {/* Primary Focal Anchor: Meu próximo passo */}
      <section className="bg-[#101B35] text-white rounded-xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-medium text-[#13B8A6]">
              Meu próximo passo · {nextStepDeadline}
            </p>
            <h2 className="font-display text-xl lg:text-2xl font-semibold leading-snug [text-wrap:balance]">
              {nextStepTitle}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">{nextStepReason}</p>
          </div>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(nextStepTargetTab)}
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#13B8A6] text-[#101B35] text-sm font-semibold rounded-lg hover:bg-[#10a393] transition-colors whitespace-nowrap"
            >
              <span>{nextStepActionLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Trajectory Summary KPI Grid */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            Resumo da trajetória
          </h2>
          <span className="text-xs text-[#6B7280]">
            Objetivo atual: {profile?.desiredRole || 'Ainda não definido'}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-[#6B7280] mb-1">Preenchimento do perfil</p>
            <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums">{completeness}%</p>
            <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#355CDE] rounded-full transition-all"
                style={{ width: `${completeness}%` }}
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-[#6B7280] mb-1">Competências cadastradas</p>
            <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums">
              {skills.length}
            </p>
            <p className="text-[11px] text-[#6B7280] mt-1 tabular-nums">
              {skills.filter((s) => s.evidenceStatus !== 'Autodeclarada').length} com evidência
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-[#6B7280] mb-1">Oportunidades compatíveis</p>
            <p className="font-display text-2xl font-bold text-[#355CDE] tabular-nums">
              {compatibleOpps.length}
            </p>
            <p className="text-[11px] text-[#6B7280] mt-1 tabular-nums">
              de {opportunities.length} ativas (≥ 60%)
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-[#6B7280] mb-1">Ações pendentes / concluídas</p>
            <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums">
              {pendingTasks.length} <span className="text-sm font-normal text-[#6B7280]">/ {completedTasks.length}</span>
            </p>
            <p className="text-[11px] text-[#6B7280] mt-1 tabular-nums">
              {activePlans.length} plano(s) ativo(s)
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-[#6B7280] mb-1">Candidaturas realizadas</p>
            <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums">
              {applications.length}
            </p>
            <p className="text-[11px] text-[#6B7280] mt-1 tabular-nums">
              {applications.filter((a) => a.status === 'Entrevista').length} em entrevista
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-[#6B7280] mb-1">Projetos e evidências</p>
            <p className="font-display text-2xl font-bold text-[#13B8A6] tabular-nums">
              {evidences.length}
            </p>
            <p className="text-[11px] text-[#6B7280] mt-1">No Talent Builder</p>
          </div>

          <div className="col-span-2 bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#6B7280] mb-1">Atalhos rápidos de ação</p>
              <p className="text-sm font-medium text-[#101B35]">
                Prepare seu currículo, portfólio ou simule uma entrevista
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="px-3 py-2 bg-[#F4F6F9] hover:bg-slate-200/70 text-[#101B35] text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                Assistente IA
              </button>
              <button
                type="button"
                onClick={() => onNavigate('portfolio')}
                className="px-3 py-2 bg-[#355CDE] hover:bg-[#2a4bc2] text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                + Evidência
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Minha Jornada Visual Progression */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#101B35]">Minha jornada</h2>
            <p className="text-xs text-[#6B7280]">
              Progressão baseada exclusivamente em ações e registros reais realizados por você na plataforma.
            </p>
          </div>
          <span className="text-xs font-medium text-[#355CDE] tabular-nums whitespace-nowrap">
            {completedMilestones} de {journeySteps.length} marcos alcançados
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {journeySteps.map((step, idx) => (
            <div
              key={step.label}
              className={`p-3 rounded-lg border transition-colors ${
                step.done
                  ? 'border-[#13B8A6]/40 bg-[#13B8A6]/5'
                  : 'border-slate-200 bg-[#F4F6F9]/60'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono text-[#6B7280] tabular-nums">
                  0{idx + 1}
                </span>
                {step.done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#13B8A6]" />
                ) : (
                  <span className="w-4 h-4 rounded-full border border-slate-300 inline-block" />
                )}
              </div>
              <p
                className={`text-xs font-medium leading-snug ${
                  step.done ? 'text-[#101B35]' : 'text-[#6B7280]'
                }`}
              >
                {step.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Oportunidades para você */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#101B35]">
              Oportunidades para você
            </h2>
            <p className="text-xs text-[#6B7280]">
              Seleção ordenada pelo índice de compatibilidade com seu perfil atual.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('opportunities')}
            className="text-xs font-medium text-[#355CDE] hover:underline whitespace-nowrap"
          >
            Ver catálogo completo →
          </button>
        </div>

        {topOpportunities.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <Compass className="w-8 h-8 text-[#6B7280] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#101B35]">Nenhuma oportunidade ativa disponível</p>
            <p className="text-xs text-[#6B7280] mt-1">
              As oportunidades cadastradas pela gestão aparecerão aqui automaticamente.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {topOpportunities.map((opp) => {
              const match = matchesMap[opp.id];
              const score = match?.score ?? 0;
              return (
                <div
                  key={opp.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <p className="text-xs text-[#6B7280]">
                        {opp.type} · {opp.modality} · {opp.area}
                      </p>
                      <span className="font-mono text-xs font-semibold text-[#355CDE] tabular-nums shrink-0">
                        {score}% match
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#101B35] leading-snug mb-1">
                      {opp.title}
                    </h3>
                    <p className="text-xs text-[#6B7280] mb-3">{opp.organization}</p>
                    <p className="text-xs text-slate-600 line-clamp-2 mb-4">{opp.description}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#6B7280] truncate">
                      {opp.compensation || opp.location || 'Ver detalhes'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectOpportunity(opp)}
                      className="px-3 py-1.5 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f] transition-colors whitespace-nowrap shrink-0"
                    >
                      Analisar match
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Navigation Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('plan')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#355CDE]/50 transition-colors"
        >
          <Target className="w-5 h-5 text-[#355CDE] mb-2" />
          <p className="text-sm font-semibold text-[#101B35]">Mobility Accelerator</p>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Gere ou ajuste planos práticos de 30 dias
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('portfolio')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#13B8A6]/50 transition-colors"
        >
          <FolderKanban className="w-5 h-5 text-[#13B8A6] mb-2" />
          <p className="text-sm font-semibold text-[#101B35]">Talent Builder</p>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Organize evidências que comprovam suas competências
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('applications')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#355CDE]/50 transition-colors"
        >
          <Briefcase className="w-5 h-5 text-[#355CDE] mb-2" />
          <p className="text-sm font-semibold text-[#101B35]">Mobility Tracker</p>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Acompanhe suas candidaturas e entrevistas reais
          </p>
        </button>
      </section>
    </div>
  );
};
