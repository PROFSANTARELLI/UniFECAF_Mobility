import type {
  Experience,
  InterviewQA,
  Opportunity,
  OpportunityMatch,
  StudentProfile,
  StudentSkill,
} from '../types/mobility';

export interface AiStatusResponse {
  configured: boolean;
  model: string;
}

function buildSanitizedContext(
  profile: StudentProfile | null,
  skills: StudentSkill[],
  experiences: Experience[],
  evidencesCount: number
) {
  return {
    course: profile?.course || 'Não informado',
    semester: profile?.semester || 'Não informado',
    desiredArea: profile?.desiredArea || '',
    desiredRole: profile?.desiredRole || '',
    shortTermGoal: profile?.shortTermGoal || '',
    mediumTermGoal: profile?.mediumTermGoal || '',
    longTermGoal: profile?.longTermGoal || '',
    freeTextGoal: profile?.freeTextGoal || '',
    weeklyHours: profile?.weeklyHours ?? 10,
    preferredModality: profile?.preferredModality || 'Híbrido',
    skills: skills.map((s) => ({
      name: s.name,
      category: s.category,
      selfDeclaredLevel: s.selfDeclaredLevel,
      evidenceStatus: s.evidenceStatus,
    })),
    experiences: experiences.map((e) => ({
      title: e.title,
      type: e.type,
      period: e.period,
    })),
    evidencesCount,
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Erro na requisição (${res.status})`);
  }
  return data as T;
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  const res = await fetch('/api/ai/status');
  if (!res.ok) return { configured: false, model: 'gemini-4-hydrogen' };
  return res.json();
}

export async function generateProfileSummaryAi(
  profile: StudentProfile | null,
  skills: StudentSkill[],
  experiences: Experience[],
  evidencesCount: number
): Promise<{ mode: 'ai' | 'demo_fallback'; summary: string; notice?: string }> {
  return postJson('/api/ai/profile-summary', {
    profileContext: buildSanitizedContext(profile, skills, experiences, evidencesCount),
  });
}

export async function explainMatchAi(
  profile: StudentProfile | null,
  skills: StudentSkill[],
  experiences: Experience[],
  evidencesCount: number,
  opportunity: Opportunity,
  deterministicMatch: OpportunityMatch
): Promise<{
  mode: 'ai' | 'demo_fallback';
  explanation: string;
  strengths: string[];
  preparationTips: string[];
  notice?: string;
}> {
  return postJson('/api/ai/match-explain', {
    profileContext: buildSanitizedContext(profile, skills, experiences, evidencesCount),
    opportunity: {
      title: opportunity.title,
      organization: opportunity.organization,
      description: opportunity.description,
      requiredSkills: opportunity.requiredSkills || [],
    },
    deterministicMatch: {
      score: deterministicMatch.score,
      matchedSkills: deterministicMatch.matchedSkills,
      missingSkills: deterministicMatch.missingSkills,
    },
  });
}

export interface GeneratedPlanPayload {
  title: string;
  objective: string;
  diagnosis: string;
  prioritySkills: string[];
  durationDays: number;
  resources: string[];
  deliverables: string[];
  progressMetrics: string[];
  tasks: Array<{
    weekLabel: string;
    title: string;
    description: string;
    deliverable: string;
    dueDaysOffset: number;
  }>;
}

export async function generateMobilityPlanAi(params: {
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  targetType: 'goal' | 'opportunity' | 'skill' | 'project';
  targetTitle: string;
  targetDetails?: string;
  missingSkills?: string[];
}): Promise<{ mode: 'ai' | 'demo_fallback'; plan: GeneratedPlanPayload; notice?: string }> {
  return postJson('/api/ai/generate-plan', {
    profileContext: buildSanitizedContext(
      params.profile,
      params.skills,
      params.experiences,
      params.evidencesCount
    ),
    targetType: params.targetType,
    targetTitle: params.targetTitle,
    targetDetails: params.targetDetails || '',
    missingSkills: params.missingSkills || [],
  });
}

export async function enhanceEvidenceAi(params: {
  title: string;
  description: string;
  category: string;
}): Promise<{
  mode: 'ai' | 'demo_fallback';
  improvedDescription: string;
  suggestedSkills: string[];
  notice?: string;
}> {
  return postJson('/api/ai/enhance-evidence', params);
}

export async function askMobilityAssistantAi(params: {
  message: string;
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  activePlanTitles: string[];
  savedOpportunityTitles: string[];
}): Promise<{ mode: 'ai' | 'demo_fallback'; reply: string; notice?: string }> {
  return postJson('/api/ai/assistant', {
    message: params.message,
    profileContext: buildSanitizedContext(
      params.profile,
      params.skills,
      params.experiences,
      params.evidencesCount
    ),
    history: params.history,
    activePlanTitles: params.activePlanTitles,
    savedOpportunityTitles: params.savedOpportunityTitles,
  });
}

export async function generateInterviewQuestionsAi(params: {
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  opportunity: Opportunity;
}): Promise<{ mode: 'ai' | 'demo_fallback'; questions: string[]; notice?: string }> {
  return postJson('/api/ai/interview-simulate', {
    action: 'generate_questions',
    profileContext: buildSanitizedContext(
      params.profile,
      params.skills,
      params.experiences,
      params.evidencesCount
    ),
    opportunityTitle: params.opportunity.title,
    opportunityDescription: params.opportunity.description,
    requiredSkills: params.opportunity.requiredSkills || [],
  });
}

export async function evaluateInterviewAnswersAi(params: {
  profile: StudentProfile | null;
  skills: StudentSkill[];
  experiences: Experience[];
  evidencesCount: number;
  opportunityTitle: string;
  questionsAndAnswers: InterviewQA[];
}): Promise<{
  mode: 'ai' | 'demo_fallback';
  feedbackSummary: string;
  clarityFeedback: string;
  structureFeedback: string;
  relevanceFeedback: string;
  argumentationFeedback: string;
  improvementTips: string[];
  notice?: string;
}> {
  return postJson('/api/ai/interview-simulate', {
    action: 'evaluate_answers',
    profileContext: buildSanitizedContext(
      params.profile,
      params.skills,
      params.experiences,
      params.evidencesCount
    ),
    opportunityTitle: params.opportunityTitle,
    questionsAndAnswers: params.questionsAndAnswers,
  });
}
