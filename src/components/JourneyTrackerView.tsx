import React from 'react';
import { Calendar, CheckCircle2, Clock, FileCheck, History } from 'lucide-react';
import type {
  ActivityLog,
  ApplicationRecord,
  EvidenceItem,
  InterviewSimulation,
  MobilityPlan,
  MobilityPlanTask,
} from '../types/mobility';

interface JourneyTrackerViewProps {
  plans: MobilityPlan[];
  tasks: MobilityPlanTask[];
  evidences: EvidenceItem[];
  applications: ApplicationRecord[];
  interviews: InterviewSimulation[];
  logs: ActivityLog[];
  onNavigate: (tab: string) => void;
}

export const JourneyTrackerView: React.FC<JourneyTrackerViewProps> = ({
  plans,
  tasks,
  evidences,
  applications,
  interviews,
  logs,
  onNavigate,
}) => {
  const pendingTasks = tasks.filter(
    (t) => t.status === 'Não iniciada' || t.status === 'Em andamento'
  );
  const completedTasks = tasks.filter((t) => t.status === 'Concluída');
  const wonOpportunities = applications.filter((a) => a.status === 'Aprovado');
  const interviewStageApps = applications.filter((a) => a.status === 'Entrevista');

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35]">
          Minha Jornada — Mobility Tracker
        </h1>
        <p className="text-sm text-[#6B7280] mt-1">
          Acompanhamento consolidado de planos, prazos, evidências, entrevistas e conquistas reais.
        </p>
      </div>

      {/* Consolidated Metrics */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-[#6B7280]">Planos ativos</p>
          <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums mt-1">
            {plans.filter((p) => p.status === 'active').length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-[#6B7280]">Tarefas pendentes / concluídas</p>
          <p className="font-display text-2xl font-bold text-[#355CDE] tabular-nums mt-1">
            {pendingTasks.length} <span className="text-sm font-normal text-[#6B7280]">/ {completedTasks.length}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-[#6B7280]">Entrevistas (reais / simuladas)</p>
          <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums mt-1">
            {interviewStageApps.length} <span className="text-sm font-normal text-[#6B7280]">/ {interviews.length}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-[#6B7280]">Oportunidades conquistadas</p>
          <p className="font-display text-2xl font-bold text-[#13B8A6] tabular-nums mt-1">
            {wonOpportunities.length}
          </p>
        </div>
      </section>

      {/* Tasks & Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#101B35]">
              Prazos e ações pendentes
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="text-xs font-medium text-[#355CDE] hover:underline"
            >
              Gerenciar no plano →
            </button>
          </div>

          {pendingTasks.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-6 text-center border border-dashed border-slate-200 rounded-lg">
              Nenhuma tarefa pendente no momento.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingTasks.map((t) => (
                <div key={t.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-[#355CDE] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#101B35]">{t.title}</p>
                      <p className="text-xs text-[#6B7280]">
                        {t.weekLabel} · {t.status}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#6B7280] tabular-nums shrink-0">
                    <Calendar className="w-3.5 h-3.5" />
                    {t.dueDate || 'Sem prazo'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {completedTasks.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-[#6B7280] mb-2">
                Concluídas recentemente ({completedTasks.length})
              </h3>
              <ul className="space-y-1.5">
                {completedTasks.slice(0, 5).map((t) => (
                  <li key={t.id} className="flex items-center gap-2 text-xs text-slate-600">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#13B8A6] shrink-0" />
                    <span>{t.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Evidences & Activity Log */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#101B35]">
                Evidências registradas
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('portfolio')}
                className="text-xs font-medium text-[#355CDE] hover:underline"
              >
                Abrir portfólio →
              </button>
            </div>
            {evidences.length === 0 ? (
              <p className="text-xs text-[#6B7280]">Nenhuma evidência registrada ainda.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {evidences.slice(0, 4).map((ev) => (
                  <li key={ev.id} className="py-2.5 flex items-start gap-2.5">
                    <FileCheck className="w-4 h-4 text-[#13B8A6] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-[#101B35]">{ev.title}</p>
                      <p className="text-[11px] text-[#6B7280]">
                        {ev.category} · {ev.date}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#6B7280]" />
              <h2 className="font-display text-base font-semibold text-[#101B35]">
                Histórico de atividades
              </h2>
            </div>
            {logs.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                Suas ações na plataforma serão registradas aqui automaticamente.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {logs.slice(0, 8).map((log) => (
                  <li key={log.id} className="py-2">
                    <p className="text-[#101B35]">{log.summary}</p>
                    <p className="text-[11px] text-[#6B7280]">{log.action}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
