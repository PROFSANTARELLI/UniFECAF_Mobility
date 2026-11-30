import React, { useEffect, useState } from 'react';
import {
  Check,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CAREER_INTERESTS,
  EXPERIENCE_TYPES,
  SKILL_CATEGORIES,
  type Experience,
  type PreferredModality,
  type SkillLevel,
  type StudentProfile,
  type StudentSkill,
} from '../types/mobility';
import { generateProfileSummaryAi } from '../services/aiClient';
import { calculateProfileCompleteness } from '../lib/matchingEngine';

interface MobilityProfileViewProps {
  userId: string;
  userEmail: string;
  userName: string;
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  onSaveProfile: (data: Omit<StudentProfile, 'userId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onUpsertSkill: (skill: Omit<StudentSkill, 'userId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onDeleteSkill: (skillId: string) => Promise<void>;
  onAddExperience: (exp: Omit<Experience, 'userId' | 'createdAt'>) => Promise<void>;
  onDeleteExperience: (expId: string) => Promise<void>;
  onLoadDemoProfile: () => Promise<void>;
  onEraseMyData: () => Promise<void>;
  makeId: (prefix: string) => string;
}

export const MobilityProfileView: React.FC<MobilityProfileViewProps> = ({
  userEmail,
  userName,
  profile,
  skills,
  experiences,
  evidencesCount,
  onSaveProfile,
  onUpsertSkill,
  onDeleteSkill,
  onAddExperience,
  onDeleteExperience,
  onLoadDemoProfile,
  onEraseMyData,
  makeId,
}) => {
  const [fullName, setFullName] = useState(profile?.fullName || userName || '');
  const [course, setCourse] = useState(profile?.course || '');
  const [semester, setSemester] = useState(profile?.semester || '');
  const [email, setEmail] = useState(profile?.email || userEmail || '');
  const [city, setCity] = useState(profile?.city || '');
  const [stateUf, setStateUf] = useState(profile?.state || '');
  const [linkedin, setLinkedin] = useState(profile?.linkedin || '');
  const [github, setGithub] = useState(profile?.github || '');
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolioUrl || '');

  const [desiredArea, setDesiredArea] = useState(profile?.desiredArea || '');
  const [desiredRole, setDesiredRole] = useState(profile?.desiredRole || '');
  const [shortTermGoal, setShortTermGoal] = useState(profile?.shortTermGoal || '');
  const [mediumTermGoal, setMediumTermGoal] = useState(profile?.mediumTermGoal || '');
  const [longTermGoal, setLongTermGoal] = useState(profile?.longTermGoal || '');
  const [freeTextGoal, setFreeTextGoal] = useState(profile?.freeTextGoal || '');
  const [interests, setInterests] = useState<string[]>(profile?.interests || []);

  const [weeklyHours, setWeeklyHours] = useState<number>(profile?.weeklyHours ?? 12);
  const [workAvailability, setWorkAvailability] = useState(profile?.workAvailability || '');
  const [preferredModality, setPreferredModality] = useState<PreferredModality>(
    profile?.preferredModality || 'Híbrido'
  );

  const [aiSummary, setAiSummary] = useState(profile?.aiSummary || '');
  const [aiSummaryMode, setAiSummaryMode] = useState<'ai' | 'demo' | 'none'>(
    profile?.aiSummaryMode || 'none'
  );
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);

  // Skill form
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState<string>(SKILL_CATEGORIES[0]);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('Iniciante');
  const [wantsToDevelop, setWantsToDevelop] = useState(true);

  // Experience form
  const [expTitle, setExpTitle] = useState('');
  const [expOrg, setExpOrg] = useState('');
  const [expType, setExpType] = useState<string>(EXPERIENCE_TYPES[4]);
  const [expPeriod, setExpPeriod] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expCurrent, setExpCurrent] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || userName || '');
      setCourse(profile.course || '');
      setSemester(profile.semester || '');
      setEmail(profile.email || userEmail || '');
      setCity(profile.city || '');
      setStateUf(profile.state || '');
      setLinkedin(profile.linkedin || '');
      setGithub(profile.github || '');
      setPortfolioUrl(profile.portfolioUrl || '');
      setDesiredArea(profile.desiredArea || '');
      setDesiredRole(profile.desiredRole || '');
      setShortTermGoal(profile.shortTermGoal || '');
      setMediumTermGoal(profile.mediumTermGoal || '');
      setLongTermGoal(profile.longTermGoal || '');
      setFreeTextGoal(profile.freeTextGoal || '');
      setInterests(profile.interests || []);
      setWeeklyHours(profile.weeklyHours ?? 12);
      setWorkAvailability(profile.workAvailability || '');
      setPreferredModality(profile.preferredModality || 'Híbrido');
      setAiSummary(profile.aiSummary || '');
      setAiSummaryMode(profile.aiSummaryMode || 'none');
    }
  }, [profile, userEmail, userName]);

  const toggleInterest = (key: string) => {
    setInterests((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key].slice(0, 10)
    );
  };

  const buildProfilePayload = (summaryOverride?: string, modeOverride?: 'ai' | 'demo' | 'none') => {
    const draft: StudentProfile = {
      userId: profile?.userId || 'draft',
      fullName: fullName.trim() || userName || 'Estudante UniFECAF',
      email: email.trim() || userEmail || 'estudante@unifecaf.edu.br',
      course: course.trim() || 'Graduação UniFECAF',
      semester: semester.trim() || '1º Semestre',
      city: city.trim(),
      state: stateUf.trim(),
      linkedin: linkedin.trim(),
      github: github.trim(),
      portfolioUrl: portfolioUrl.trim(),
      desiredArea: desiredArea.trim(),
      desiredRole: desiredRole.trim(),
      shortTermGoal: shortTermGoal.trim(),
      mediumTermGoal: mediumTermGoal.trim(),
      longTermGoal: longTermGoal.trim(),
      freeTextGoal: freeTextGoal.trim(),
      interests,
      weeklyHours: Number.isFinite(Number(weeklyHours)) ? Math.max(0, Math.min(80, Number(weeklyHours))) : 10,
      workAvailability: workAvailability.trim(),
      preferredModality,
      aiSummary: summaryOverride !== undefined ? summaryOverride : aiSummary,
      aiSummaryMode: modeOverride !== undefined ? modeOverride : aiSummaryMode,
      isDemoData: profile?.isDemoData ?? false,
    };
    const completeness = calculateProfileCompleteness(draft, skills, experiences, []);
    return {
      fullName: draft.fullName,
      email: draft.email,
      course: draft.course,
      semester: draft.semester,
      city: draft.city,
      state: draft.state,
      linkedin: draft.linkedin,
      github: draft.github,
      portfolioUrl: draft.portfolioUrl,
      desiredArea: draft.desiredArea,
      desiredRole: draft.desiredRole,
      shortTermGoal: draft.shortTermGoal,
      mediumTermGoal: draft.mediumTermGoal,
      longTermGoal: draft.longTermGoal,
      freeTextGoal: draft.freeTextGoal,
      interests: draft.interests,
      weeklyHours: draft.weeklyHours,
      workAvailability: draft.workAvailability,
      preferredModality: draft.preferredModality,
      aiSummary: draft.aiSummary,
      aiSummaryMode: draft.aiSummaryMode,
      isDemoData: draft.isDemoData,
      profileCompleteness: completeness,
    };
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fullName.trim() || !course.trim() || !semester.trim()) {
      setErrorMsg('Preencha nome completo, curso e semestre.');
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile(buildProfilePayload(), !profile);
      setSaveMessage('Perfil de mobilidade salvo com sucesso.');
      setTimeout(() => setSaveMessage(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateSummary = async () => {
    setErrorMsg(null);
    setAiNotice(null);
    setGeneratingSummary(true);
    try {
      const payload = buildProfilePayload();
      const res = await generateProfileSummaryAi(
        { ...payload, userId: profile?.userId || 'draft' },
        skills,
        experiences,
        evidencesCount
      );
      const nextMode = res.mode === 'ai' ? 'ai' : 'demo';
      setAiSummary(res.summary);
      setAiSummaryMode(nextMode);
      if (res.notice) setAiNotice(res.notice);
      await onSaveProfile(buildProfilePayload(res.summary, nextMode), !profile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao gerar resumo interpretativo.');
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    setErrorMsg(null);
    try {
      await onUpsertSkill(
        {
          id: makeId('sk'),
          name: skillName.trim(),
          category: skillCategory,
          selfDeclaredLevel: skillLevel,
          evidenceStatus: 'Autodeclarada',
          wantsToDevelop,
        },
        true
      );
      setSkillName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao cadastrar competência.');
    }
  };

  const handleAddExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || !expPeriod.trim()) {
      setErrorMsg('Informe título e período da experiência.');
      return;
    }
    setErrorMsg(null);
    try {
      await onAddExperience({
        id: makeId('exp'),
        title: expTitle.trim(),
        organization: expOrg.trim(),
        type: expType,
        period: expPeriod.trim(),
        description: expDesc.trim(),
        current: expCurrent,
      });
      setExpTitle('');
      setExpOrg('');
      setExpPeriod('');
      setExpDesc('');
      setExpCurrent(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao registrar experiência.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101B35]">Meu Perfil de Mobilidade</h1>
          <p className="text-sm text-[#6B7280] mt-1">
            Consolide dados acadêmicos, objetivos, competências autodeclaradas e experiências.
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadDemoProfile}
          className="px-4 py-2 bg-white border border-slate-200 text-xs font-medium text-[#101B35] rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          Preencher com Perfil Demonstrativo
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {errorMsg}
        </div>
      )}
      {saveMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* AI Interpretative Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#101B35]">
              Resumo interpretativo do perfil
            </h2>
            <p className="text-xs text-[#6B7280]">
              Síntese gerada com base nos seus dados reais sem presumir competências não registradas.
            </p>
          </div>
          <button
            type="button"
            disabled={generatingSummary}
            onClick={handleGenerateSummary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#355CDE] text-white text-xs font-medium rounded-lg hover:bg-[#2a4bc2] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {generatingSummary ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{aiSummary ? 'Regenerar resumo com IA' : 'Gerar resumo com IA'}</span>
          </button>
        </div>

        {aiNotice && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
            {aiNotice}
          </p>
        )}

        {aiSummary ? (
          <div className="p-4 bg-[#F4F6F9] rounded-lg text-sm text-[#101B35] leading-relaxed">
            <p>{aiSummary}</p>
            <p className="text-[11px] text-[#6B7280] mt-2">
              Origem: {aiSummaryMode === 'ai' ? 'Processado via Gemini AI' : 'Síntese demonstrativa local'}
            </p>
          </div>
        ) : (
          <p className="text-sm text-[#6B7280] py-3">
            Salve seu perfil e clique em "Gerar resumo com IA" para consolidar sua leitura profissional.
          </p>
        )}
      </section>

      {/* Main Profile Form */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            1. Dados básicos e vínculos
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Nome completo *</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Curso na UniFECAF *</span>
              <input
                type="text"
                required
                placeholder="Ex.: Análise e Desenvolvimento de Sistemas"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Semestre *</span>
              <input
                type="text"
                required
                placeholder="Ex.: 4º Semestre"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">E-mail *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Cidade</span>
              <input
                type="text"
                placeholder="Ex.: Taboão da Serra"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Estado</span>
              <input
                type="text"
                placeholder="Ex.: SP"
                value={stateUf}
                onChange={(e) => setStateUf(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">LinkedIn (opcional)</span>
              <input
                type="url"
                placeholder="https://linkedin.com/in/..."
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">GitHub (opcional)</span>
              <input
                type="url"
                placeholder="https://github.com/..."
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Portfólio externo (opcional)</span>
              <input
                type="url"
                placeholder="https://..."
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
          </div>
        </div>

        {/* Career Objectives */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            2. Objetivos profissionais e interesses
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Área profissional desejada</span>
              <input
                type="text"
                placeholder="Ex.: Dados e Analytics, Tecnologia, Gestão"
                value={desiredArea}
                onChange={(e) => setDesiredArea(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Cargo ou função desejada</span>
              <input
                type="text"
                placeholder="Ex.: Estagiário em Análise de Dados"
                value={desiredRole}
                onChange={(e) => setDesiredRole(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Objetivo de curto prazo</span>
              <input
                type="text"
                placeholder="Ex.: Conquistar primeiro estágio em até 90 dias"
                value={shortTermGoal}
                onChange={(e) => setShortTermGoal(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Objetivo de médio prazo</span>
              <input
                type="text"
                placeholder="Ex.: Atuar como analista júnior após formatura"
                value={mediumTermGoal}
                onChange={(e) => setMediumTermGoal(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[#101B35]">Objetivo de longo prazo</span>
            <input
              type="text"
              placeholder="Ex.: Liderar projetos estratégicos ou empreender"
              value={longTermGoal}
              onChange={(e) => setLongTermGoal(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#101B35]">
              Descreva seus objetivos em texto livre
            </span>
            <textarea
              rows={3}
              placeholder="Conte sua trajetória, motivações e que tipo de impacto busca gerar..."
              value={freeTextGoal}
              onChange={(e) => setFreeTextGoal(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
            />
          </label>

          <div>
            <p className="text-xs font-medium text-[#101B35] mb-2">Formatos de interesse</p>
            <div className="flex flex-wrap gap-2">
              {CAREER_INTERESTS.map((item) => {
                const active = interests.includes(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleInterest(item.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#101B35] text-white border-[#101B35]'
                        : 'bg-[#F4F6F9] text-[#101B35] border-slate-200 hover:bg-slate-200/70'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Availability */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            3. Disponibilidade e modalidade
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">
                Horas semanais para dedicação
              </span>
              <input
                type="number"
                min={0}
                max={80}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Disponibilidade para trabalho</span>
              <input
                type="text"
                placeholder="Ex.: Manhã/Tarde (30h semanais)"
                value={workAvailability}
                onChange={(e) => setWorkAvailability(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#101B35]">Modalidade preferida</span>
              <select
                value={preferredModality}
                onChange={(e) => setPreferredModality(e.target.value as PreferredModality)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#355CDE]"
              >
                <option value="Presencial">Presencial</option>
                <option value="Híbrido">Híbrido</option>
                <option value="Remoto">Remoto</option>
                <option value="Indiferente">Indiferente</option>
              </select>
            </label>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-white text-sm font-medium rounded-lg hover:bg-[#19294f] disabled:opacity-50 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Salvando...' : 'Salvar perfil de mobilidade'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Skills Management */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            4. Competências (Autodeclaradas vs. Evidenciadas)
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Competências cadastradas iniciam como Autodeclarada e evoluem para Associada a evidência quando vinculadas a um projeto no Talent Builder.
          </p>
        </div>

        <form onSubmit={handleAddSkill} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-4 block">
            <span className="text-xs font-medium text-[#101B35]">Competência</span>
            <input
              type="text"
              placeholder="Ex.: SQL, React, Excel, Liderança"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#355CDE]"
            />
          </label>
          <label className="sm:col-span-3 block">
            <span className="text-xs font-medium text-[#101B35]">Categoria</span>
            <select
              value={skillCategory}
              onChange={(e) => setSkillCategory(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {SKILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2 block">
            <span className="text-xs font-medium text-[#101B35]">Nível atual</span>
            <select
              value={skillLevel}
              onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Iniciante">Iniciante</option>
              <option value="Intermediário">Intermediário</option>
              <option value="Avançado">Avançado</option>
            </select>
          </label>
          <label className="sm:col-span-2 flex items-center gap-2 pb-2 text-xs text-[#101B35] cursor-pointer">
            <input
              type="checkbox"
              checked={wantsToDevelop}
              onChange={(e) => setWantsToDevelop(e.target.checked)}
              className="rounded border-slate-300 text-[#355CDE]"
            />
            <span>Quero desenvolver</span>
          </label>
          <button
            type="submit"
            className="sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#355CDE] text-white text-xs font-medium rounded-lg hover:bg-[#2a4bc2] transition-colors h-[38px]"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>

        {skills.length === 0 ? (
          <p className="text-sm text-[#6B7280] py-4 text-center border border-dashed border-slate-200 rounded-lg">
            Nenhuma competência cadastrada ainda. Adicione acima para ativar o matching.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-[#6B7280]">
                  <th className="py-2.5 pr-4 font-medium">Competência</th>
                  <th className="py-2.5 pr-4 font-medium">Categoria</th>
                  <th className="py-2.5 pr-4 font-medium">Nível autodeclarado</th>
                  <th className="py-2.5 pr-4 font-medium">Status de comprovação</th>
                  <th className="py-2.5 pr-4 font-medium">Meta de evolução</th>
                  <th className="py-2.5 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {skills.map((sk) => (
                  <tr key={sk.id} className="hover:bg-[#F4F6F9]/60">
                    <td className="py-2.5 pr-4 font-medium text-[#101B35]">{sk.name}</td>
                    <td className="py-2.5 pr-4 text-[#6B7280]">{sk.category}</td>
                    <td className="py-2.5 pr-4">{sk.selfDeclaredLevel}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`text-xs font-medium ${
                          sk.evidenceStatus === 'Validada'
                            ? 'text-[#13B8A6]'
                            : sk.evidenceStatus === 'Associada a evidência'
                            ? 'text-[#355CDE]'
                            : 'text-[#6B7280]'
                        }`}
                      >
                        {sk.evidenceStatus}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#6B7280]">
                      {sk.wantsToDevelop ? 'Em desenvolvimento' : 'Consolidada'}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteSkill(sk.id)}
                        aria-label={`Remover ${sk.name}`}
                        className="p-1.5 text-[#6B7280] hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Experiences */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#101B35]">
            5. Experiências, vivências e projetos
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Inclua trabalhos formais ou informais, voluntariado, projetos acadêmicos, cursos e certificações.
          </p>
        </div>

        <form onSubmit={handleAddExperience} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            placeholder="Título da experiência ou projeto *"
            value={expTitle}
            onChange={(e) => setExpTitle(e.target.value)}
            className="md:col-span-4 px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <input
            type="text"
            placeholder="Organização / Disciplina"
            value={expOrg}
            onChange={(e) => setExpOrg(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <select
            value={expType}
            onChange={(e) => setExpType(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            {EXPERIENCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Período (Ex.: 2025 - Atual) *"
            value={expPeriod}
            onChange={(e) => setExpPeriod(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Principais atividades e aprendizados..."
            value={expDesc}
            onChange={(e) => setExpDesc(e.target.value)}
            className="md:col-span-9 px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <div className="md:col-span-3 flex flex-col justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-[#101B35]">
              <input
                type="checkbox"
                checked={expCurrent}
                onChange={(e) => setExpCurrent(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Experiência em andamento</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#101B35] text-white text-xs font-medium rounded-lg hover:bg-[#19294f]"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar experiência</span>
            </button>
          </div>
        </form>

        {experiences.length === 0 ? (
          <p className="text-sm text-[#6B7280] py-4 text-center border border-dashed border-slate-200 rounded-lg">
            Nenhuma experiência registrada até o momento.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {experiences.map((exp) => (
              <div key={exp.id} className="py-3.5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#6B7280]">
                    {exp.type} · {exp.period}
                    {exp.organization ? ` · ${exp.organization}` : ''}
                  </p>
                  <h3 className="text-sm font-semibold text-[#101B35] mt-0.5">{exp.title}</h3>
                  {exp.description && (
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{exp.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteExperience(exp.id)}
                  aria-label={`Excluir ${exp.title}`}
                  className="p-1.5 text-[#6B7280] hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* LGPD Privacy & Data Erasure */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#6B7280] mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display text-sm font-semibold text-[#101B35]">
              Privacidade e Exclusão de Dados (LGPD)
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Você tem autonomia total para remover seu perfil, competências, planos, evidências e candidaturas armazenadas.
            </p>
          </div>
        </div>
        {!confirmErase ? (
          <button
            type="button"
            onClick={() => setConfirmErase(true)}
            className="px-3.5 py-2 border border-red-200 text-red-700 text-xs font-medium rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            Solicitar exclusão dos meus dados
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmErase(false)}
              className="px-3 py-2 border border-slate-200 text-xs font-medium rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={async () => {
                await onEraseMyData();
                setConfirmErase(false);
              }}
              className="px-3 py-2 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700"
            >
              Confirmar exclusão definitiva
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
