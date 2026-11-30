import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { ApplicationRecord, ApplicationStatus, Opportunity } from '../types/mobility';

const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Identificada',
  'Preparando candidatura',
  'Candidatado',
  'Entrevista',
  'Aprovado',
  'Não selecionado',
  'Desistência',
  'Outro',
];

interface ApplicationsTrackerViewProps {
  applications: ApplicationRecord[];
  opportunities: Opportunity[];
  preselectedOpp?: Opportunity | null;
  onClearPreselectedOpp: () => void;
  onUpsertApplication: (
    app: Omit<ApplicationRecord, 'userId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteApplication: (appId: string) => Promise<void>;
  makeId: (prefix: string) => string;
}

export const ApplicationsTrackerView: React.FC<ApplicationsTrackerViewProps> = ({
  applications,
  opportunities,
  preselectedOpp,
  onClearPreselectedOpp,
  onUpsertApplication,
  onDeleteApplication,
  makeId,
}) => {
  const [opportunityId, setOpportunityId] = useState(preselectedOpp?.id || '');
  const [opportunityTitle, setOpportunityTitle] = useState(preselectedOpp?.title || '');
  const [organization, setOrganization] = useState(preselectedOpp?.organization || '');
  const [appliedDate, setAppliedDate] = useState(new Date().toISOString().slice(0, 10));
  const [link, setLink] = useState(preselectedOpp?.externalLink || '');
  const [status, setStatus] = useState<ApplicationStatus>('Candidatado');
  const [notes, setNotes] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('Todos');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedOpp) {
      setOpportunityId(preselectedOpp.id);
      setOpportunityTitle(preselectedOpp.title);
      setOrganization(preselectedOpp.organization);
      setLink(preselectedOpp.externalLink || '');
    }
  }, [preselectedOpp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunityTitle.trim() || !organization.trim()) {
      setErrorMsg('Informe o nome da oportunidade e a organização.');
      return;
    }
    setErrorMsg(null);
    await onUpsertApplication(
      {
        id: makeId('app'),
        opportunityId,
        opportunityTitle: opportunityTitle.trim(),
        organization: organization.trim(),
        appliedDate: appliedDate || new Date().toISOString().slice(0, 10),
        link: link.trim(),
        status,
        notes: notes.trim(),
        nextStep: nextStep.trim(),
      },
      true
    );
    setOpportunityId('');
    setOpportunityTitle('');
    setOrganization('');
    setLink('');
    setNotes('');
    setNextStep('');
    onClearPreselectedOpp();
  };

  const filtered = applications.filter((a) =>
    filterStatus === 'Todos' ? true : a.status === filterStatus
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35]">
          Registro de Candidaturas
        </h1>
        <p className="text-sm text-[#6B7280] mt-1">
          A plataforma nunca presume uma candidatura ou aprovação sem o seu registro explícito.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Manual Application Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#101B35]">
          Registrar nova candidatura ou etapa
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">
                Vincular oportunidade do catálogo (opcional)
              </span>
              <select
                value={opportunityId}
                onChange={(e) => {
                  const id = e.target.value;
                  setOpportunityId(id);
                  const found = opportunities.find((o) => o.id === id);
                  if (found) {
                    setOpportunityTitle(found.title);
                    setOrganization(found.organization);
                    setLink(found.externalLink || '');
                  }
                }}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Oportunidade externa / manual</option>
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Nome da oportunidade *</span>
              <input
                type="text"
                required
                placeholder="Ex.: Estágio em Dados"
                value={opportunityTitle}
                onChange={(e) => setOpportunityTitle(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Organização *</span>
              <input
                type="text"
                required
                placeholder="Ex.: FinTech Paulistana"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Data</span>
              <input
                type="date"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Status atual</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {APPLICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Link da vaga (opcional)</span>
              <input
                type="url"
                placeholder="https://..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>

            <label className="block md:col-span-2">
              <span className="text-xs font-medium text-[#101B35]">Observações</span>
              <input
                type="text"
                placeholder="Contatos realizados, portfólio enviado, feedback..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Próximo passo</span>
              <input
                type="text"
                placeholder="Ex.: Enviar desafio até sexta"
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f]"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar candidatura</span>
            </button>
          </div>
        </form>
      </section>

      {/* Filter & Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            Histórico de candidaturas ({filtered.length})
          </h2>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white"
          >
            <option value="Todos">Todos os status</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-[#6B7280] py-8 text-center border border-dashed border-slate-200 rounded-lg">
            Nenhuma candidatura registrada neste filtro.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((app) => (
              <div
                key={app.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                    <span>{app.organization}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{app.appliedDate}</span>
                    {app.link && (
                      <>
                        <span>·</span>
                        <a
                          href={app.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#355CDE] hover:underline"
                        >
                          Link <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-[#101B35]">{app.opportunityTitle}</h3>
                  {app.notes && <p className="text-xs text-slate-600">{app.notes}</p>}
                  {app.nextStep && (
                    <p className="text-xs text-[#355CDE]">Próximo passo: {app.nextStep}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={app.status}
                    onChange={(e) =>
                      onUpsertApplication(
                        { ...app, status: e.target.value as ApplicationStatus },
                        false
                      )
                    }
                    className={`px-3 py-1.5 text-xs font-medium border rounded-lg bg-white ${
                      app.status === 'Aprovado'
                        ? 'border-[#13B8A6] text-[#13B8A6]'
                        : app.status === 'Entrevista'
                        ? 'border-[#355CDE] text-[#355CDE]'
                        : 'border-slate-200 text-[#101B35]'
                    }`}
                  >
                    {APPLICATION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onDeleteApplication(app.id)}
                    aria-label="Excluir candidatura"
                    className="p-1.5 text-[#6B7280] hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
