import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  OPPORTUNITY_AREAS,
  OPPORTUNITY_TYPES,
  type Experience,
  type Opportunity,
  type OpportunityMatch,
  type SavedOpportunity,
  type StudentProfile,
  type StudentSkill,
} from '../types/mobility';
import { explainMatchAi } from '../services/aiClient';

interface OpportunityCatalogProps {
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  opportunities: Opportunity[];
  matchesMap: Record<string, OpportunityMatch>;
  savedOpportunities: SavedOpportunity[];
  selectedOpportunity: Opportunity | null;
  onSelectOpportunity: (opp: Opportunity | null) => void;
  onToggleSave: (oppId: string, currentlySaved: boolean) => Promise<void>;
  onPreparePlanForOpportunity: (opp: Opportunity, match: OpportunityMatch) => void;
  onRegisterApplication: (opp: Opportunity) => void;
  onSimulateInterview: (opp: Opportunity) => void;
}

export const OpportunityCatalog: React.FC<OpportunityCatalogProps> = ({
  profile,
  skills,
  experiences,
  evidencesCount,
  opportunities,
  matchesMap,
  savedOpportunities,
  selectedOpportunity,
  onSelectOpportunity,
  onToggleSave,
  onPreparePlanForOpportunity,
  onRegisterApplication,
  onSimulateInterview,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('Todas');
  const [filterArea, setFilterArea] = useState('Todas');
  const [filterModality, setFilterModality] = useState('Todas');
  const [filterLocation, setFilterLocation] = useState('');
  const [onlyCompensated, setOnlyCompensated] = useState(false);
  const [onlyRecommended, setOnlyRecommended] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const [deadlineFilter, setDeadlineFilter] = useState<'all' | 'soon'>('all');

  const [aiExplainState, setAiExplainState] = useState<{
    loading: boolean;
    oppId: string | null;
    explanation?: string;
    strengths?: string[];
    preparationTips?: string[];
    notice?: string;
    error?: string;
  }>({ loading: false, oppId: null });

  const savedSet = useMemo(
    () => new Set(savedOpportunities.map((s) => s.opportunityId)),
    [savedOpportunities]
  );

  const filteredOpportunities = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const loc = filterLocation.trim().toLowerCase();
    return opportunities
      .filter((opp) => {
        if (filterType !== 'Todas' && opp.type !== filterType) return false;
        if (filterArea !== 'Todas' && opp.area !== filterArea) return false;
        if (filterModality !== 'Todas' && opp.modality !== filterModality) return false;
        if (onlyCompensated && !opp.hasCompensation) return false;
        if (onlySaved && !savedSet.has(opp.id)) return false;
        if (onlyRecommended && (matchesMap[opp.id]?.score ?? 0) < 60) return false;
        if (loc && !(opp.location || '').toLowerCase().includes(loc)) return false;
        if (deadlineFilter === 'soon' && opp.closingDate) {
          const closing = new Date(opp.closingDate).getTime();
          const in20Days = Date.now() + 20 * 24 * 60 * 60 * 1000;
          if (!Number.isNaN(closing) && closing > in20Days) return false;
        }
        if (q) {
          const hay = `${opp.title} ${opp.organization} ${opp.description} ${(opp.requiredSkills || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (matchesMap[b.id]?.score ?? 0) - (matchesMap[a.id]?.score ?? 0));
  }, [
    opportunities,
    searchTerm,
    filterType,
    filterArea,
    filterModality,
    filterLocation,
    onlyCompensated,
    onlyRecommended,
    onlySaved,
    deadlineFilter,
    savedSet,
    matchesMap,
  ]);

  const handleOpenOpportunity = (opp: Opportunity) => {
    onSelectOpportunity(opp);
    setAiExplainState({ loading: false, oppId: opp.id });
  };

  const handleRequestAiExplanation = async (opp: Opportunity, match: OpportunityMatch) => {
    setAiExplainState({ loading: true, oppId: opp.id });
    try {
      const res = await explainMatchAi(profile, skills, experiences, evidencesCount, opp, match);
      setAiExplainState({
        loading: false,
        oppId: opp.id,
        explanation: res.explanation,
        strengths: res.strengths,
        preparationTips: res.preparationTips,
        notice: res.notice,
      });
    } catch (err) {
      setAiExplainState({
        loading: false,
        oppId: opp.id,
        error: err instanceof Error ? err.message : 'Erro ao consultar explicação semântica.',
      });
    }
  };

  const activeMatch = selectedOpportunity ? matchesMap[selectedOpportunity.id] : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35]">
          Catálogo de Oportunidades e Matching
        </h1>
        <p className="text-sm text-[#6B7280] mt-1">
          Nenhuma oportunidade é ocultada por compatibilidade inicial. Entenda seus pontos fortes e o que desenvolver.
        </p>
      </div>

      {/* Filters Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por cargo, competência ou organização..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="Todas">Todos os tipos</option>
            {OPPORTUNITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={filterArea}
            onChange={(e) => setFilterArea(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="Todas">Todas as áreas</option>
            {OPPORTUNITY_AREAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={filterModality}
            onChange={(e) => setFilterModality(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="Todas">Modalidade</option>
            <option value="Presencial">Presencial</option>
            <option value="Híbrido">Híbrido</option>
            <option value="Remoto">Remoto</option>
          </select>
          <input
            type="text"
            placeholder="Localização (Ex.: SP)"
            value={filterLocation}
            onChange={(e) => setFilterLocation(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyRecommended((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                onlyRecommended
                  ? 'bg-[#355CDE] text-white border-[#355CDE]'
                  : 'bg-[#F4F6F9] text-[#101B35] border-slate-200'
              }`}
            >
              Recomendadas (≥ 60%)
            </button>
            <button
              type="button"
              onClick={() => setOnlyCompensated((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                onlyCompensated
                  ? 'bg-[#101B35] text-white border-[#101B35]'
                  : 'bg-[#F4F6F9] text-[#101B35] border-slate-200'
              }`}
            >
              Com remuneração / bolsa
            </button>
            <button
              type="button"
              onClick={() => setDeadlineFilter((d) => (d === 'all' ? 'soon' : 'all'))}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                deadlineFilter === 'soon'
                  ? 'bg-[#101B35] text-white border-[#101B35]'
                  : 'bg-[#F4F6F9] text-[#101B35] border-slate-200'
              }`}
            >
              Prazo próximo (20 dias)
            </button>
            <button
              type="button"
              onClick={() => setOnlySaved((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                onlySaved
                  ? 'bg-[#13B8A6] text-[#101B35] border-[#13B8A6]'
                  : 'bg-[#F4F6F9] text-[#101B35] border-slate-200'
              }`}
            >
              Salvas ({savedOpportunities.length})
            </button>
          </div>
          <span className="text-xs text-[#6B7280] tabular-nums">
            {filteredOpportunities.length} oportunidade(s) exibida(s)
          </span>
        </div>
      </section>

      {/* Cards Grid */}
      {filteredOpportunities.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#101B35]">
            Nenhuma oportunidade encontrada com os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setFilterType('Todas');
              setFilterArea('Todas');
              setFilterModality('Todas');
              setFilterLocation('');
              setOnlyCompensated(false);
              setOnlyRecommended(false);
              setOnlySaved(false);
              setDeadlineFilter('all');
            }}
            className="mt-3 px-4 py-2 bg-[#F4F6F9] text-xs font-medium rounded-lg hover:bg-slate-200/70"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredOpportunities.map((opp) => {
            const match = matchesMap[opp.id];
            const score = match?.score ?? 0;
            const isSaved = savedSet.has(opp.id);

            return (
              <article
                key={opp.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <p className="text-xs text-[#6B7280]">
                      {opp.type} · {opp.modality} · {opp.area}
                    </p>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                        score >= 70
                          ? 'text-[#13B8A6]'
                          : score >= 45
                          ? 'text-[#355CDE]'
                          : 'text-[#6B7280]'
                      }`}
                    >
                      {score}% compatível
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-semibold text-[#101B35] leading-snug">
                    {opp.title}
                  </h2>
                  <p className="text-xs font-medium text-[#6B7280] mt-0.5 mb-3">
                    {opp.organization}
                    {opp.location ? ` · ${opp.location}` : ''}
                    {opp.isDemoData ? ' · Registro Demonstrativo' : ''}
                  </p>

                  <p className="text-sm text-slate-600 line-clamp-2 mb-4 leading-relaxed">
                    {opp.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280] pb-4 border-b border-slate-100">
                    <span>Prazo: {opp.closingDate || 'Fluxo contínuo'}</span>
                    {opp.compensation && <span>· {opp.compensation}</span>}
                  </div>
                </div>

                <div className="pt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenOpportunity(opp)}
                      className="px-3.5 py-2 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f] transition-colors whitespace-nowrap"
                    >
                      Ver oportunidade
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSave(opp.id, isSaved)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 border text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        isSaved
                          ? 'border-[#13B8A6] bg-[#13B8A6]/10 text-[#101B35]'
                          : 'border-slate-200 text-[#6B7280] hover:text-[#101B35]'
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-3.5 h-3.5 text-[#13B8A6]" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      <span>{isSaved ? 'Salva' : 'Salvar'}</span>
                    </button>
                  </div>

                  {match && (
                    <button
                      type="button"
                      onClick={() => onPreparePlanForOpportunity(opp, match)}
                      className="px-3 py-2 bg-[#355CDE]/10 text-[#355CDE] text-xs font-medium rounded-lg hover:bg-[#355CDE]/15 transition-colors whitespace-nowrap"
                    >
                      Preparar para esta oportunidade
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Opportunity Detail & Intelligent Matching Modal */}
      {selectedOpportunity && activeMatch && (
        <div
          className="fixed inset-0 z-50 bg-[#101B35]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 lg:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs text-[#6B7280] mb-1">
                  {selectedOpportunity.type} · {selectedOpportunity.modality} · {selectedOpportunity.area}
                  {selectedOpportunity.isDemoData ? ' · Dados Demonstrativos' : ''}
                </p>
                <h2 className="font-display text-xl font-bold text-[#101B35]">
                  {selectedOpportunity.title}
                </h2>
                <p className="text-sm text-[#6B7280] mt-0.5">
                  {selectedOpportunity.organization}
                  {selectedOpportunity.location ? ` — ${selectedOpportunity.location}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectOpportunity(null)}
                aria-label="Fechar detalhes"
                className="p-2 text-[#6B7280] hover:text-[#101B35] rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Compatibility Score Overview */}
            <div className="bg-[#F4F6F9] rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#6B7280]">
                    Índice de compatibilidade explicável
                  </p>
                  <p className="font-display text-3xl font-bold text-[#101B35] tabular-nums">
                    {activeMatch.score}%
                  </p>
                </div>
                <button
                  type="button"
                  disabled={aiExplainState.loading}
                  onClick={() => handleRequestAiExplanation(selectedOpportunity, activeMatch)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#355CDE] text-white text-xs font-medium rounded-lg hover:bg-[#2a4bc2] disabled:opacity-50 whitespace-nowrap self-start"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {aiExplainState.loading
                      ? 'Analisando compatibilidade...'
                      : 'Explicar compatibilidade com IA'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeMatch.breakdown.map((b) => (
                  <div key={b.label} className="bg-white border border-slate-200 rounded-lg p-3">
                    <div className="flex items-center justify-between text-xs font-medium mb-1">
                      <span className="text-[#101B35]">{b.label}</span>
                      <span className="font-mono text-[#355CDE] tabular-nums">
                        {b.earned}/{b.max}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7280]">{b.detail}</p>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-[#6B7280]">
                Nota de transparência: este índice orienta sua preparação com base em critérios técnicos e não representa avaliação definitiva sobre seu potencial profissional.
              </p>
            </div>

            {/* AI Semantic Explanation Result */}
            {aiExplainState.oppId === selectedOpportunity.id &&
              (aiExplainState.explanation || aiExplainState.error) && (
                <div className="border border-[#355CDE]/30 bg-[#355CDE]/5 rounded-xl p-4 space-y-2">
                  {aiExplainState.error ? (
                    <p className="text-xs text-red-700">{aiExplainState.error}</p>
                  ) : (
                    <>
                      {aiExplainState.notice && (
                        <p className="text-[11px] text-amber-700 font-medium">
                          {aiExplainState.notice}
                        </p>
                      )}
                      <p className="text-sm text-[#101B35] leading-relaxed">
                        {aiExplainState.explanation}
                      </p>
                      {aiExplainState.preparationTips && aiExplainState.preparationTips.length > 0 && (
                        <ul className="text-xs text-slate-700 list-disc pl-4 space-y-1 pt-1">
                          {aiExplainState.preparationTips.map((tip, i) => (
                            <li key={i}>{tip}</li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              )}

            {/* Skills Comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="border border-slate-200 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-[#101B35] mb-2">Você já possui</h3>
                {activeMatch.matchedSkills.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">
                    Nenhuma competência exigida foi encontrada diretamente no seu perfil ainda.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {activeMatch.matchedSkills.map((sk) => {
                      const evidenced = activeMatch.evidencedMatchedSkills.includes(sk);
                      return (
                        <li key={sk} className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#101B35]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#13B8A6]" />
                            {sk}
                          </span>
                          <span className="text-[11px] text-[#6B7280]">
                            {evidenced ? 'Com evidência' : 'Autodeclarada'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-[#101B35] mb-2">
                  Você precisa desenvolver
                </h3>
                {activeMatch.missingSkills.length === 0 ? (
                  <p className="text-xs text-[#13B8A6]">
                    Você já mapeou todas as competências listadas nesta oportunidade.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {activeMatch.missingSkills.map((sk) => (
                      <li key={sk} className="flex items-center gap-1.5 text-xs text-[#101B35]">
                        <XCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>{sk}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Requirements */}
            {(selectedOpportunity.requirements || []).length > 0 && (
              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#101B35]">
                  Requisitos da oportunidade
                </h3>
                <ul className="space-y-1.5 text-xs">
                  {activeMatch.metRequirements.map((req) => (
                    <li key={req} className="flex items-start gap-2 text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#13B8A6] mt-0.5 shrink-0" />
                      <span>Atendido inicialmente: {req}</span>
                    </li>
                  ))}
                  {activeMatch.unmetRequirements.map((req) => (
                    <li key={req} className="flex items-start gap-2 text-amber-800">
                      <XCircle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                      <span>Requisito ainda não evidenciado: {req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Description & Details */}
            <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
              <h3 className="font-semibold text-[#101B35]">Sobre a oportunidade</h3>
              <p>{selectedOpportunity.description}</p>
              {selectedOpportunity.additionalInfo && (
                <p className="text-xs text-[#6B7280]">{selectedOpportunity.additionalInfo}</p>
              )}
              <div className="flex flex-wrap gap-4 text-xs text-[#6B7280] pt-2">
                <span>Prazo: {selectedOpportunity.closingDate || 'Fluxo contínuo'}</span>
                {selectedOpportunity.compensation && (
                  <span>Remuneração: {selectedOpportunity.compensation}</span>
                )}
                {selectedOpportunity.experienceLevel && (
                  <span>Nível: {selectedOpportunity.experienceLevel}</span>
                )}
              </div>
            </div>

            {/* Actions Footer */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onPreparePlanForOpportunity(selectedOpportunity, activeMatch);
                    onSelectOpportunity(null);
                  }}
                  className="px-4 py-2 bg-[#355CDE] text-white text-xs font-medium rounded-lg hover:bg-[#2a4bc2] whitespace-nowrap"
                >
                  Criar plano de 30 dias
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSimulateInterview(selectedOpportunity);
                    onSelectOpportunity(null);
                  }}
                  className="px-4 py-2 bg-[#F4F6F9] border border-slate-200 text-[#101B35] text-xs font-medium rounded-lg hover:bg-slate-200/70 whitespace-nowrap"
                >
                  Simular entrevista
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRegisterApplication(selectedOpportunity);
                    onSelectOpportunity(null);
                  }}
                  className="px-4 py-2 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f] whitespace-nowrap"
                >
                  Registrar candidatura
                </button>
              </div>
              {selectedOpportunity.externalLink && (
                <a
                  href={selectedOpportunity.externalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#355CDE] hover:underline"
                >
                  <span>Link externo</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
