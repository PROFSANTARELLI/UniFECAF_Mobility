import React, { useState } from 'react';
import { ExternalLink, FolderPlus, Paperclip, Sparkles, Trash2 } from 'lucide-react';
import {
  EVIDENCE_CATEGORIES,
  type EvidenceItem,
  type Opportunity,
  type StudentSkill,
} from '../types/mobility';
import { enhanceEvidenceAi } from '../services/aiClient';

interface TalentBuilderViewProps {
  evidences: EvidenceItem[];
  skills: StudentSkill[];
  opportunities: Opportunity[];
  onUpsertEvidence: (
    evidence: Omit<EvidenceItem, 'userId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteEvidence: (evidenceId: string) => Promise<void>;
  makeId: (prefix: string) => string;
}

export const TalentBuilderView: React.FC<TalentBuilderViewProps> = ({
  evidences,
  skills,
  opportunities,
  onUpsertEvidence,
  onDeleteEvidence,
  makeId,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(EVIDENCE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [relatedSkillsText, setRelatedSkillsText] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [link, setLink] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [associatedProject, setAssociatedProject] = useState('');
  const [associatedOppId, setAssociatedOppId] = useState('');
  const [enhancing, setEnhancing] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleEnhanceWithAi = async () => {
    if (!title.trim() || !description.trim()) {
      setErrorMsg('Informe um título e uma descrição inicial antes de pedir ajuda à IA.');
      return;
    }
    setErrorMsg(null);
    setAiNotice(null);
    setEnhancing(true);
    try {
      const res = await enhanceEvidenceAi({
        title: title.trim(),
        description: description.trim(),
        category,
      });
      setDescription(res.improvedDescription);
      if (res.suggestedSkills.length > 0 && !relatedSkillsText.trim()) {
        setRelatedSkillsText(res.suggestedSkills.join(', '));
      }
      if (res.notice) setAiNotice(res.notice);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao aprimorar descrição.');
    } finally {
      setEnhancing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setErrorMsg('Informe título e descrição da evidência.');
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const relatedSkills = relatedSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);

      await onUpsertEvidence(
        {
          id: makeId('ev'),
          title: title.trim(),
          description: description.trim(),
          category,
          relatedSkills,
          date: date || new Date().toISOString().slice(0, 10),
          link: link.trim(),
          attachmentName: attachmentName.trim(),
          associatedProject: associatedProject.trim(),
          associatedOpportunityId: associatedOppId,
        },
        true
      );
      setTitle('');
      setDescription('');
      setRelatedSkillsText('');
      setLink('');
      setAttachmentName('');
      setAssociatedProject('');
      setAssociatedOppId('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar evidência.');
    } finally {
      setSaving(false);
    }
  };

  const evidencedSkillsCount = skills.filter((s) => s.evidenceStatus !== 'Autodeclarada').length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35]">
          Talent Builder — Portfólio de Evidências
        </h1>
        <p className="text-sm text-[#6B7280] mt-1">
          Comprove suas competências com projetos, protótipos, códigos, relatórios e certificações reais.
        </p>
      </div>

      {/* Distinction Banner: Declared vs Evidenced */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-[#6B7280]">Evidências publicadas</p>
          <p className="font-display text-2xl font-bold text-[#101B35] tabular-nums mt-1">
            {evidences.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-[#6B7280]">Competências associadas a evidências</p>
          <p className="font-display text-2xl font-bold text-[#355CDE] tabular-nums mt-1">
            {evidencedSkillsCount} <span className="text-sm font-normal text-[#6B7280]">de {skills.length}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-[#6B7280]">Competências apenas autodeclaradas</p>
          <p className="font-display text-2xl font-bold text-[#6B7280] tabular-nums mt-1">
            {Math.max(0, skills.length - evidencedSkillsCount)}
          </p>
        </div>
      </section>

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

      {/* Register Evidence Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            Registrar nova evidência
          </h2>
          <button
            type="button"
            disabled={enhancing}
            onClick={handleEnhanceWithAi}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#355CDE]/10 text-[#355CDE] text-xs font-medium rounded-lg hover:bg-[#355CDE]/15 disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{enhancing ? 'Estruturando...' : 'Organizar descrição e competências com IA'}</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block md:col-span-2">
              <span className="text-xs font-medium text-[#101B35]">Título da evidência *</span>
              <input
                type="text"
                required
                placeholder="Ex.: Dashboard de Evasão Escolar em Python e SQL"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Categoria *</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {EVIDENCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#101B35]">
              Descrição do contexto, método e resultado *
            </span>
            <textarea
              rows={3}
              required
              placeholder="Explique o problema resolvido, ferramentas utilizadas e o resultado alcançado..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">
                Competências relacionadas (separadas por vírgula)
              </span>
              <input
                type="text"
                placeholder="Ex.: Python, SQL, Comunicação"
                value={relatedSkillsText}
                onChange={(e) => setRelatedSkillsText(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Data</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Link do repositório ou entrega</span>
              <input
                type="url"
                placeholder="https://github.com/..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Projeto associado (opcional)</span>
              <input
                type="text"
                placeholder="Ex.: Projeto Integrador 4º Semestre"
                value={associatedProject}
                onChange={(e) => setAssociatedProject(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Oportunidade associada (opcional)</span>
              <select
                value={associatedOppId}
                onChange={(e) => setAssociatedOppId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Nenhuma</option>
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Nome do arquivo/anexo (referência)</span>
              <input
                type="text"
                placeholder="Ex.: relatorio_final.pdf"
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f] disabled:opacity-50"
            >
              <FolderPlus className="w-4 h-4" />
              <span>{saving ? 'Publicando...' : 'Publicar no Portfólio'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Portfolio Grid */}
      {evidences.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#101B35]">Seu Portfólio de Evidências está vazio</p>
          <p className="text-xs text-[#6B7280] mt-1">
            Registre um projeto acadêmico, trabalho, código ou apresentação acima para fortalecer suas candidaturas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {evidences.map((ev) => (
            <article
              key={ev.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <p className="text-xs text-[#6B7280]">
                    {ev.category} · {ev.date}
                    {ev.associatedProject ? ` · ${ev.associatedProject}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => onDeleteEvidence(ev.id)}
                    aria-label={`Excluir ${ev.title}`}
                    className="p-1 text-[#6B7280] hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-display text-lg font-semibold text-[#101B35] mb-2">
                  {ev.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-4">{ev.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                {(ev.relatedSkills || []).length > 0 && (
                  <p className="text-xs text-[#355CDE]">
                    Competências associadas: {(ev.relatedSkills || []).join(' · ')}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-[#6B7280]">
                  {ev.attachmentName ? (
                    <span className="inline-flex items-center gap-1">
                      <Paperclip className="w-3.5 h-3.5" />
                      {ev.attachmentName}
                    </span>
                  ) : (
                    <span />
                  )}
                  {ev.link && (
                    <a
                      href={ev.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#101B35] font-medium hover:underline"
                    >
                      <span>Abrir entrega</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
