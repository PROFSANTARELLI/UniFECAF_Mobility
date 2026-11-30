import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Experience,
  MobilityPlan,
  MobilityPlanTask,
  Opportunity,
  OpportunityMatch,
  StudentProfile,
  StudentSkill,
  TaskStatus,
} from '../types/mobility';
import { generateMobilityPlanAi } from '../services/aiClient';

interface MobilityAcceleratorViewProps {
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  opportunities: Opportunity[];
  matchesMap: Record<string, OpportunityMatch>;
  plans: MobilityPlan[];
  selectedPlanId: string | null;
  onSelectPlanId: (planId: string) => void;
  tasks: MobilityPlanTask[];
  preselectedTarget?: {
    targetType: 'goal' | 'opportunity' | 'skill' | 'project';
    targetTitle: string;
    targetOpportunityId?: string;
    missingSkills?: string[];
  } | null;
  onClearPreselectedTarget: () => void;
  onCreatePlan: (
    plan: Omit<MobilityPlan, 'userId' | 'createdAt' | 'updatedAt'>,
    tasks: Array<Omit<MobilityPlanTask, 'userId' | 'planId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onUpdatePlan: (
    planId: string,
    patch: Partial<Pick<MobilityPlan, 'title' | 'objective' | 'diagnosis' | 'status' | 'difficultyNotes'>>
  ) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
  onUpsertTask: (
    planId: string,
    task: Omit<MobilityPlanTask, 'userId' | 'planId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteTask: (planId: string, taskId: string) => Promise<void>;
  makeId: (prefix: string) => string;
}

export const MobilityAcceleratorView: React.FC<MobilityAcceleratorViewProps> = ({
  profile,
  skills,
  experiences,
  evidencesCount,
  opportunities,
  matchesMap,
  plans,
  selectedPlanId,
  onSelectPlanId,
  tasks,
  preselectedTarget,
  onClearPreselectedTarget,
  onCreatePlan,
  onUpdatePlan,
  onDeletePlan,
  onUpsertTask,
  onDeleteTask,
  makeId,
}) => {
  const [targetType, setTargetType] = useState<'goal' | 'opportunity' | 'skill' | 'project'>(
    preselectedTarget?.targetType || 'goal'
  );
  const [targetTitle, setTargetTitle] = useState(
    preselectedTarget?.targetTitle || profile?.desiredRole || ''
  );
  const [targetOppId, setTargetOppId] = useState(preselectedTarget?.targetOpportunityId || '');
  const [targetDetails, setTargetDetails] = useState('');
  const [generating, setGenerating] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual task addition inside active plan
  const [newTaskWeek, setNewTaskWeek] = useState('Semana Extra');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDeliverable, setNewTaskDeliverable] = useState('');

  // Editing task notes inline
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskEvidenceInput, setTaskEvidenceInput] = useState('');
  const [taskDifficultyInput, setTaskDifficultyInput] = useState('');

  useEffect(() => {
    if (preselectedTarget) {
      setTargetType(preselectedTarget.targetType);
      setTargetTitle(preselectedTarget.targetTitle);
      setTargetOppId(preselectedTarget.targetOpportunityId || '');
    }
  }, [preselectedTarget]);

  const activePlan = plans.find((p) => p.id === selectedPlanId) || plans[0] || null;
  const [difficultyDraft, setDifficultyDraft] = useState(activePlan?.difficultyNotes || '');

  useEffect(() => {
    setDifficultyDraft(activePlan?.difficultyNotes || '');
  }, [activePlan?.id, activePlan?.difficultyNotes]);

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAiNotice(null);

    let effectiveTitle = targetTitle.trim();
    let missingSkills = preselectedTarget?.missingSkills || [];

    if (targetType === 'opportunity' && targetOppId) {
      const opp = opportunities.find((o) => o.id === targetOppId);
      if (opp) {
        effectiveTitle = opp.title;
        missingSkills = matchesMap[opp.id]?.missingSkills || [];
      }
    }

    if (!effectiveTitle) {
      setErrorMsg('Informe o objetivo, oportunidade, competência ou projeto para gerar o plano.');
      return;
    }

    setGenerating(true);
    try {
      const res = await generateMobilityPlanAi({
        profile,
        skills,
        experiences,
        evidencesCount,
        targetType,
        targetTitle: effectiveTitle,
        targetDetails,
        missingSkills,
      });

      if (res.notice) setAiNotice(res.notice);
      const planId = makeId('plan');
      const generated = res.plan;

      const today = new Date();
      const tasksPayload = (generated.tasks || []).map((t, idx) => {
        const due = new Date(today.getTime() + (t.dueDaysOffset || (idx + 1) * 7) * 86400000);
        return {
          id: makeId('task'),
          weekLabel: t.weekLabel || `Semana ${idx + 1}`,
          title: t.title,
          description: t.description || '',
          deliverable: t.deliverable || '',
          dueDate: due.toISOString().slice(0, 10),
          status: 'Não iniciada' as TaskStatus,
          evidenceNote: '',
          difficultyNote: '',
          orderIndex: idx,
        };
      });

      await onCreatePlan(
        {
          id: planId,
          title: generated.title || `Plano: ${effectiveTitle}`,
          targetType,
          targetOpportunityId: targetOppId || '',
          objective: generated.objective || effectiveTitle,
          diagnosis: generated.diagnosis || 'Plano personalizado estruturado a partir do perfil atual.',
          prioritySkills: (generated.prioritySkills || []).slice(0, 12),
          durationDays: generated.durationDays || 30,
          resources: (generated.resources || []).slice(0, 12),
          deliverables: (generated.deliverables || []).slice(0, 12),
          progressMetrics: (generated.progressMetrics || []).slice(0, 8),
          status: 'active',
          difficultyNotes: '',
          generationMode: res.mode === 'ai' ? 'ai' : 'demo',
        },
        tasksPayload
      );
      onSelectPlanId(planId);
      onClearPreselectedTarget();
      setTargetDetails('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao gerar plano de mobilidade.');
    } finally {
      setGenerating(false);
    }
  };

  const handleTaskStatusChange = async (task: MobilityPlanTask, nextStatus: TaskStatus) => {
    if (!activePlan) return;
    await onUpsertTask(activePlan.id, { ...task, status: nextStatus }, false);
  };

  const handleAddManualTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !newTaskTitle.trim()) return;
    await onUpsertTask(
      activePlan.id,
      {
        id: makeId('task'),
        weekLabel: newTaskWeek.trim() || 'Ação extra',
        title: newTaskTitle.trim(),
        description: '',
        deliverable: newTaskDeliverable.trim(),
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        status: 'Não iniciada',
        evidenceNote: '',
        difficultyNote: '',
        orderIndex: tasks.length,
      },
      true
    );
    setNewTaskTitle('');
    setNewTaskDeliverable('');
  };

  const completedCount = tasks.filter((t) => t.status === 'Concluída').length;
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35]">
          Mobility Accelerator — Meu Plano de Ação
        </h1>
        <p className="text-sm text-[#6B7280] mt-1">
          Planos contextualizados à sua disponibilidade ({profile?.weeklyHours ?? 12}h/semana) e competências atuais.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {errorMsg}
        </div>
      )}
      {aiNotice && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
          {aiNotice}
        </div>
      )}

      {/* Generator Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#101B35]">
          Gerar novo plano personalizado
        </h2>

        <form onSubmit={handleGeneratePlan} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'goal', label: 'Objetivo profissional' },
                { key: 'opportunity', label: 'Oportunidade específica' },
                { key: 'skill', label: 'Competência a desenvolver' },
                { key: 'project', label: 'Projeto prático' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTargetType(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  targetType === opt.key
                    ? 'bg-[#101B35] text-white border-[#101B35]'
                    : 'bg-[#F4F6F9] text-[#101B35] border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {targetType === 'opportunity' ? (
              <label className="block">
                <span className="text-xs font-medium text-[#101B35]">Selecione a oportunidade</span>
                <select
                  value={targetOppId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setTargetOppId(id);
                    const found = opportunities.find((o) => o.id === id);
                    if (found) setTargetTitle(found.title);
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">Escolha uma oportunidade...</option>
                  {opportunities.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} ({matchesMap[o.id]?.score ?? 0}% match)
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block">
                <span className="text-xs font-medium text-[#101B35]">
                  {targetType === 'goal'
                    ? 'Qual objetivo deseja alcançar?'
                    : targetType === 'skill'
                    ? 'Qual competência quer dominar?'
                    : 'Qual projeto quer construir?'}
                </span>
                <input
                  type="text"
                  placeholder="Ex.: Conseguir estágio em Análise de Dados / Dominar SQL"
                  value={targetTitle}
                  onChange={(e) => setTargetTitle(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </label>
            )}

            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">
                Contexto ou restrições específicas (opcional)
              </span>
              <input
                type="text"
                placeholder="Ex.: Tenho apenas finais de semana livres ou foco em Python"
                value={targetDetails}
                onChange={(e) => setTargetDetails(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#355CDE] text-white text-xs font-medium rounded-lg hover:bg-[#2a4bc2] disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>{generating ? 'Estruturando plano...' : 'Gerar plano de 30 dias'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Plans Selector & Active Plan */}
      {plans.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#101B35]">Você ainda não criou um Plano de Mobilidade</p>
          <p className="text-xs text-[#6B7280] mt-1">
            Escolha um objetivo ou oportunidade acima para gerar seu roteiro semanal com entregáveis.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Plan Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {plans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlanId(p.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  activePlan?.id === p.id
                    ? 'bg-[#101B35] text-white border-[#101B35]'
                    : 'bg-white text-[#101B35] border-slate-200 hover:bg-slate-50'
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>

          {activePlan && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-5 border-b border-slate-200">
                <div className="space-y-1.5">
                  <p className="text-xs text-[#6B7280]">
                    Duração sugerida: {activePlan.durationDays || 30} dias · Origem:{' '}
                    {activePlan.generationMode === 'ai' ? 'Gemini AI' : 'Estrutura Demonstrativa'}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#101B35]">
                    {activePlan.title}
                  </h2>
                  <p className="text-sm text-[#101B35]">{activePlan.objective}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={activePlan.status}
                    onChange={(e) =>
                      onUpdatePlan(activePlan.id, {
                        status: e.target.value as MobilityPlan['status'],
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="active">Ativo</option>
                    <option value="paused">Pausado</option>
                    <option value="completed">Concluído</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onDeletePlan(activePlan.id)}
                    aria-label="Excluir plano"
                    className="p-2 text-[#6B7280] hover:text-red-600 rounded-lg border border-slate-200"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Diagnosis & Progress Bar */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 bg-[#F4F6F9] rounded-xl p-4 space-y-2">
                  <h3 className="text-xs font-semibold text-[#101B35]">Diagnóstico inicial</h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{activePlan.diagnosis}</p>
                  {(activePlan.prioritySkills || []).length > 0 && (
                    <p className="text-xs text-[#6B7280] pt-1">
                      Competências prioritárias: {(activePlan.prioritySkills || []).join(' · ')}
                    </p>
                  )}
                </div>
                <div className="lg:col-span-4 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-[#6B7280]">Progresso das entregas</p>
                    <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums mt-1">
                      {progressPct}%
                    </p>
                    <p className="text-xs text-[#6B7280] tabular-nums">
                      {completedCount} de {tasks.length} tarefas concluídas
                    </p>
                  </div>
                  <div className="mt-3 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#13B8A6] rounded-full transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Resources & Deliverables */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                <div className="border border-slate-200 rounded-xl p-4">
                  <h3 className="font-semibold text-[#101B35] mb-2">Recursos sugeridos</h3>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {(activePlan.resources || []).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="border border-slate-200 rounded-xl p-4">
                  <h3 className="font-semibold text-[#101B35] mb-2">Entregáveis e indicadores</h3>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {(activePlan.deliverables || []).map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Tasks Timeline */}
              <div className="space-y-3">
                <h3 className="font-display text-base font-semibold text-[#101B35]">
                  Ações e marcos semanais
                </h3>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {tasks.map((task) => {
                    const isEditing = editingTaskId === task.id;
                    return (
                      <div key={task.id} className="p-4 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                          <div className="flex items-start gap-3">
                            {task.status === 'Concluída' ? (
                              <CheckCircle2 className="w-5 h-5 text-[#13B8A6] mt-0.5 shrink-0" />
                            ) : task.status === 'Em andamento' ? (
                              <Clock className="w-5 h-5 text-[#355CDE] mt-0.5 shrink-0" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-300 mt-0.5 shrink-0" />
                            )}
                            <div>
                              <p className="text-xs text-[#6B7280]">
                                {task.weekLabel}
                                {task.dueDate ? ` · Prazo: ${task.dueDate}` : ''}
                              </p>
                              <h4
                                className={`text-sm font-semibold ${
                                  task.status === 'Concluída'
                                    ? 'line-through text-[#6B7280]'
                                    : 'text-[#101B35]'
                                }`}
                              >
                                {task.title}
                              </h4>
                              {task.description && (
                                <p className="text-xs text-slate-600 mt-1">{task.description}</p>
                              )}
                              {task.deliverable && (
                                <p className="text-xs text-[#355CDE] mt-1">
                                  Entregável: {task.deliverable}
                                </p>
                              )}
                              {task.evidenceNote && (
                                <p className="text-xs text-[#13B8A6] mt-1">
                                  Evidência registrada: {task.evidenceNote}
                                </p>
                              )}
                              {task.difficultyNote && (
                                <p className="text-xs text-amber-700 mt-1">
                                  Dificuldade anotada: {task.difficultyNote}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={task.status}
                              onChange={(e) =>
                                handleTaskStatusChange(task, e.target.value as TaskStatus)
                              }
                              className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                            >
                              <option value="Não iniciada">Não iniciada</option>
                              <option value="Em andamento">Em andamento</option>
                              <option value="Concluída">Concluída</option>
                              <option value="Cancelada">Cancelada</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingTaskId(null);
                                } else {
                                  setEditingTaskId(task.id);
                                  setTaskEvidenceInput(task.evidenceNote || '');
                                  setTaskDifficultyInput(task.difficultyNote || '');
                                }
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
                            >
                              {isEditing ? 'Fechar' : 'Anotar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(activePlan.id, task.id)}
                              aria-label="Excluir tarefa"
                              className="p-1.5 text-[#6B7280] hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="pt-2 pl-8 grid grid-cols-1 md:grid-cols-2 gap-3">
                            <input
                              type="text"
                              placeholder="Registrar evidência ou link de entrega..."
                              value={taskEvidenceInput}
                              onChange={(e) => setTaskEvidenceInput(e.target.value)}
                              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                            />
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Registrar dificuldade encontrada..."
                                value={taskDifficultyInput}
                                onChange={(e) => setTaskDifficultyInput(e.target.value)}
                                className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpsertTask(
                                    activePlan.id,
                                    {
                                      ...task,
                                      evidenceNote: taskEvidenceInput.trim(),
                                      difficultyNote: taskDifficultyInput.trim(),
                                    },
                                    false
                                  );
                                  setEditingTaskId(null);
                                }}
                                className="px-3 py-1.5 bg-[#101B35] text-white text-xs font-medium rounded-lg"
                              >
                                Salvar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add custom task */}
                <form
                  onSubmit={handleAddManualTask}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2"
                >
                  <input
                    type="text"
                    placeholder="Etapa (Ex.: Semana 5)"
                    value={newTaskWeek}
                    onChange={(e) => setNewTaskWeek(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Nova ação prática personalizada..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    className="sm:col-span-5 px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Entregável esperado"
                    value={newTaskDeliverable}
                    onChange={(e) => setNewTaskDeliverable(e.target.value)}
                    className="sm:col-span-3 px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar</span>
                  </button>
                </form>
              </div>

              {/* Overall plan difficulties */}
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                <label className="flex-1 block">
                  <span className="text-xs font-medium text-[#101B35]">
                    Diário de dificuldades e ajustes do plano
                  </span>
                  <input
                    type="text"
                    placeholder="Anote obstáculos de tempo, conteúdo ou adaptações necessárias..."
                    value={difficultyDraft}
                    onChange={(e) => setDifficultyDraft(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePlan(activePlan.id, { difficultyNotes: difficultyDraft.trim() })
                  }
                  className="px-4 py-2 bg-[#F4F6F9] border border-slate-200 text-xs font-medium rounded-lg hover:bg-slate-200/70 whitespace-nowrap"
                >
                  Salvar anotação
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
