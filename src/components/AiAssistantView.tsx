import React, { useEffect, useState } from 'react';
import { MessageSquare, Mic, Send, Sparkles } from 'lucide-react';
import type {
  Experience,
  InterviewQA,
  InterviewSimulation,
  MobilityPlan,
  Opportunity,
  SavedOpportunity,
  StudentProfile,
  StudentSkill,
} from '../types/mobility';
import {
  askMobilityAssistantAi,
  evaluateInterviewAnswersAi,
  generateInterviewQuestionsAi,
} from '../services/aiClient';

interface AiAssistantViewProps {
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  plans: MobilityPlan[];
  opportunities: Opportunity[];
  savedOpportunities: SavedOpportunity[];
  interviews: InterviewSimulation[];
  aiConfigured: boolean;
  preselectedInterviewOpp?: Opportunity | null;
  onClearPreselectedInterviewOpp: () => void;
  onSaveInterview: (sim: Omit<InterviewSimulation, 'userId' | 'createdAt'>) => Promise<void>;
  makeId: (prefix: string) => string;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  profile,
  skills,
  experiences,
  evidencesCount,
  plans,
  opportunities,
  savedOpportunities,
  interviews,
  aiConfigured,
  preselectedInterviewOpp,
  onClearPreselectedInterviewOpp,
  onSaveInterview,
  makeId,
}) => {
  const [subTab, setSubTab] = useState<'assistant' | 'interview'>(
    preselectedInterviewOpp ? 'interview' : 'assistant'
  );

  // Assistant Chat state
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; notice?: string }>>([
    {
      role: 'assistant',
      text: 'Olá! Sou o Assistente Contextual do UniFECAF Mobility Engine. Posso ajudar você a interpretar seu perfil, planejar projetos práticos, ajustar seu currículo ou identificar competências para uma oportunidade. Como posso apoiar seu próximo passo?',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Interview Simulator state
  const [selectedOppId, setSelectedOppId] = useState(
    preselectedInterviewOpp?.id || opportunities[0]?.id || ''
  );
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [simNotice, setSimNotice] = useState<string | null>(null);
  const [simError, setSimError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedInterviewOpp) {
      setSubTab('interview');
      setSelectedOppId(preselectedInterviewOpp.id);
      onClearPreselectedInterviewOpp();
    }
  }, [preselectedInterviewOpp, onClearPreselectedInterviewOpp]);

  const savedOppTitles = opportunities
    .filter((o) => savedOpportunities.some((s) => s.opportunityId === o.id))
    .map((o) => o.title);

  const handleSendChat = async (promptText?: string) => {
    const queryText = (promptText ?? input).trim();
    if (!queryText || sending) return;
    setChatError(null);

    const nextHistory = [...messages, { role: 'user' as const, text: queryText }];
    setMessages(nextHistory);
    if (!promptText) setInput('');
    setSending(true);

    try {
      const res = await askMobilityAssistantAi({
        message: queryText,
        profile,
        skills,
        experiences,
        evidencesCount,
        history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        activePlanTitles: plans.filter((p) => p.status === 'active').map((p) => p.title),
        savedOpportunityTitles: savedOppTitles,
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.reply, notice: res.notice },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Erro ao consultar assistente.');
    } finally {
      setSending(false);
    }
  };

  const handleStartSimulation = async () => {
    const opp = opportunities.find((o) => o.id === selectedOppId);
    if (!opp) {
      setSimError('Selecione uma oportunidade para simular a entrevista.');
      return;
    }
    setSimError(null);
    setSimNotice(null);
    setLoadingQuestions(true);
    try {
      const res = await generateInterviewQuestionsAi({
        profile,
        skills,
        experiences,
        evidencesCount,
        opportunity: opp,
      });
      setQuestions(res.questions || []);
      setAnswers(new Array((res.questions || []).length).fill(''));
      if (res.notice) setSimNotice(res.notice);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Erro ao gerar roteiro de entrevista.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleEvaluateInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    const opp = opportunities.find((o) => o.id === selectedOppId);
    if (!opp || questions.length === 0) return;

    const qa: InterviewQA[] = questions.map((q, idx) => ({
      question: q,
      answer: answers[idx]?.trim() || '(Sem resposta)',
    }));

    setSimError(null);
    setEvaluating(true);
    try {
      const res = await evaluateInterviewAnswersAi({
        profile,
        skills,
        experiences,
        evidencesCount,
        opportunityTitle: opp.title,
        questionsAndAnswers: qa,
      });
      if (res.notice) setSimNotice(res.notice);
      await onSaveInterview({
        id: makeId('int'),
        opportunityId: opp.id,
        opportunityTitle: opp.title,
        roleTitle: opp.type,
        questionsAndAnswers: qa,
        feedbackSummary: res.feedbackSummary,
        clarityFeedback: res.clarityFeedback,
        structureFeedback: res.structureFeedback,
        relevanceFeedback: res.relevanceFeedback,
        argumentationFeedback: res.argumentationFeedback,
        improvementTips: res.improvementTips || [],
      });
      setQuestions([]);
      setAnswers([]);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Erro ao avaliar respostas.');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101B35]">
            Assistente IA e Simulação de Entrevistas
          </h1>
          <p className="text-sm text-[#6B7280] mt-1">
            {aiConfigured
              ? 'Motor Gemini conectado via servidor com proteção de dados pessoais.'
              : 'Chave de IA não configurada — utilizando experiência demonstrativa local identificada.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSubTab('assistant')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'assistant'
                ? 'bg-[#101B35] text-white'
                : 'text-[#6B7280] hover:text-[#101B35]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Assistente Contextual</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('interview')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'interview'
                ? 'bg-[#101B35] text-white'
                : 'text-[#6B7280] hover:text-[#101B35]'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Simulador de Entrevistas</span>
          </button>
        </div>
      </div>

      {subTab === 'assistant' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          {/* Quick Prompts */}
          <div className="flex flex-wrap gap-2">
            {[
              'Analise meu perfil atual e diga qual projeto devo construir primeiro',
              'Como estruturar meu currículo para estágio com minhas experiências?',
              'Quais competências faltam para minhas oportunidades salvas?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSendChat(q)}
                className="px-3 py-1.5 bg-[#F4F6F9] border border-slate-200 text-xs text-[#101B35] rounded-lg hover:bg-slate-200/70 transition-colors text-left"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Feed */}
          <div className="border border-slate-200 rounded-xl p-4 h-[420px] overflow-y-auto space-y-4 bg-[#F4F6F9]/50">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#101B35] text-white'
                      : 'bg-white border border-slate-200 text-[#101B35]'
                  }`}
                >
                  {m.notice && (
                    <p className="text-[11px] text-amber-700 font-medium mb-1">{m.notice}</p>
                  )}
                  {m.text}
                </div>
              </div>
            ))}
            {sending && (
              <div className="text-xs text-[#6B7280] italic">Analisando contexto do perfil...</div>
            )}
          </div>

          {chatError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {chatError}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="Pergunte sobre seu plano, projetos, currículo, lacunas ou candidaturas..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#355CDE] text-white text-sm font-medium rounded-lg hover:bg-[#2a4bc2] disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>Enviar</span>
            </button>
          </form>
        </section>
      ) : (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#101B35]">
                Praticar entrevista para uma oportunidade
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                O feedback é exclusivamente formativo e orientativo, focado em clareza, estrutura, relevância e argumentação.
              </p>
            </div>

            {simError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {simError}
              </p>
            )}
            {simNotice && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {simNotice}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={selectedOppId}
                onChange={(e) => setSelectedOppId(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} — {o.organization}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={loadingQuestions || opportunities.length === 0}
                onClick={handleStartSimulation}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#355CDE] text-white text-xs font-medium rounded-lg hover:bg-[#2a4bc2] disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{loadingQuestions ? 'Gerando perguntas...' : 'Iniciar simulação'}</span>
              </button>
            </div>

            {questions.length > 0 && (
              <form onSubmit={handleEvaluateInterview} className="space-y-4 pt-3 border-t border-slate-100">
                {questions.map((q, idx) => (
                  <label key={idx} className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#101B35]">
                      Pergunta {idx + 1}: {q}
                    </span>
                    <textarea
                      rows={3}
                      required
                      placeholder="Escreva sua resposta como se estivesse na entrevista..."
                      value={answers[idx] || ''}
                      onChange={(e) => {
                        const copy = [...answers];
                        copy[idx] = e.target.value;
                        setAnswers(copy);
                      }}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </label>
                ))}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={evaluating}
                    className="px-5 py-2.5 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f] disabled:opacity-50"
                  >
                    {evaluating ? 'Analisando respostas...' : 'Receber feedback formativo'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Past Simulations */}
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-[#101B35]">
              Simulações anteriores ({interviews.length})
            </h2>
            {interviews.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-[#6B7280]">
                Nenhuma simulação realizada ainda.
              </div>
            ) : (
              interviews.map((sim) => (
                <article
                  key={sim.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
                >
                  <h3 className="font-display text-base font-semibold text-[#101B35]">
                    {sim.opportunityTitle}
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{sim.feedbackSummary}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                    {sim.clarityFeedback && (
                      <div className="bg-[#F4F6F9] rounded-lg p-3">
                        <span className="font-semibold text-[#101B35]">Clareza:</span>{' '}
                        <span className="text-slate-600">{sim.clarityFeedback}</span>
                      </div>
                    )}
                    {sim.structureFeedback && (
                      <div className="bg-[#F4F6F9] rounded-lg p-3">
                        <span className="font-semibold text-[#101B35]">Estrutura:</span>{' '}
                        <span className="text-slate-600">{sim.structureFeedback}</span>
                      </div>
                    )}
                    {sim.relevanceFeedback && (
                      <div className="bg-[#F4F6F9] rounded-lg p-3">
                        <span className="font-semibold text-[#101B35]">Relevância:</span>{' '}
                        <span className="text-slate-600">{sim.relevanceFeedback}</span>
                      </div>
                    )}
                    {sim.argumentationFeedback && (
                      <div className="bg-[#F4F6F9] rounded-lg p-3">
                        <span className="font-semibold text-[#101B35]">Argumentação:</span>{' '}
                        <span className="text-slate-600">{sim.argumentationFeedback}</span>
                      </div>
                    )}
                  </div>
                  {(sim.improvementTips || []).length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs font-semibold text-[#101B35] mb-1">
                        Sugestões de melhoria:
                      </p>
                      <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                        {(sim.improvementTips || []).map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
};
