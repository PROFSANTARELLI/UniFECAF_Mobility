export type UserRole = 'student' | 'admin';

export type Modality = 'Presencial' | 'Híbrido' | 'Remoto';
export type PreferredModality = Modality | 'Indiferente';

export type SkillLevel = 'Iniciante' | 'Intermediário' | 'Avançado';
export type EvidenceStatus = 'Autodeclarada' | 'Associada a evidência' | 'Validada';

export type OpportunityStatus = 'Ativa' | 'Encerrada' | 'Em revisão' | 'Arquivada';
export type TaskStatus = 'Não iniciada' | 'Em andamento' | 'Concluída' | 'Cancelada';
export type ApplicationStatus =
  | 'Identificada'
  | 'Preparando candidatura'
  | 'Candidatado'
  | 'Entrevista'
  | 'Aprovado'
  | 'Não selecionado'
  | 'Desistência'
  | 'Outro';

export const SKILL_CATEGORIES = [
  'Tecnologia',
  'Dados',
  'Inteligência Artificial',
  'Comunicação',
  'Gestão',
  'Negócios',
  'Engenharia',
  'Saúde',
  'Design',
  'Marketing',
  'Idiomas',
  'Outras',
] as const;

export const EXPERIENCE_TYPES = [
  'Experiência profissional',
  'Estágio',
  'Trabalho informal',
  'Trabalho voluntário',
  'Projetos acadêmicos',
  'Projetos pessoais',
  'Participação em eventos',
  'Certificações',
  'Cursos',
  'Empreendimentos',
] as const;

export const OPPORTUNITY_TYPES = [
  'Estágio',
  'Emprego',
  'Projeto remunerado',
  'Freelancing',
  'Desafio empresarial',
  'Hackathon',
  'Programa de desenvolvimento',
  'Bolsa',
  'Pesquisa',
  'Extensão',
  'Empreendedorismo',
  'Voluntariado',
  'Certificação',
  'Evento profissional',
  'Outras oportunidades',
] as const;

export const OPPORTUNITY_AREAS = [
  'Tecnologia',
  'Dados e Analytics',
  'Inteligência Artificial',
  'Negócios e Gestão',
  'Engenharia',
  'Marketing e Comunicação',
  'Design e Produto',
  'Saúde',
  'Projetos e Inovação',
  'Desenvolvimento Profissional',
] as const;

export const CAREER_INTERESTS = [
  { key: 'estagio', label: 'Estágio' },
  { key: 'emprego', label: 'Emprego' },
  { key: 'projeto_remunerado', label: 'Projetos remunerados' },
  { key: 'freelancing', label: 'Freelancing' },
  { key: 'empreendedorismo', label: 'Empreendedorismo' },
  { key: 'pesquisa', label: 'Pesquisa' },
  { key: 'internacional', label: 'Oportunidades internacionais' },
] as const;

export const EVIDENCE_CATEGORIES = [
  'Projeto acadêmico',
  'Projeto pessoal',
  'Trabalho',
  'Protótipo',
  'Código',
  'Apresentação',
  'Relatório',
  'Certificação',
  'Experiência',
  'Desafio',
  'Participação em evento',
] as const;

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  lgpdConsent: boolean;
  lgpdConsentAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentProfile {
  userId: string;
  fullName: string;
  email: string;
  course: string;
  semester: string;
  city?: string;
  state?: string;
  linkedin?: string;
  github?: string;
  portfolioUrl?: string;
  desiredArea?: string;
  desiredRole?: string;
  shortTermGoal?: string;
  mediumTermGoal?: string;
  longTermGoal?: string;
  freeTextGoal?: string;
  interests?: string[];
  weeklyHours: number;
  workAvailability?: string;
  preferredModality: PreferredModality;
  aiSummary?: string;
  aiSummaryMode?: 'ai' | 'demo' | 'none';
  isDemoData?: boolean;
  profileCompleteness?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentSkill {
  id: string;
  userId: string;
  name: string;
  category: string;
  selfDeclaredLevel: SkillLevel;
  evidenceStatus: EvidenceStatus;
  wantsToDevelop: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Experience {
  id: string;
  userId: string;
  title: string;
  organization?: string;
  type: string;
  period: string;
  description?: string;
  current?: boolean;
  createdAt?: unknown;
}

export interface Opportunity {
  id: string;
  title: string;
  description: string;
  organization: string;
  type: string;
  area: string;
  location?: string;
  modality: Modality;
  externalLink?: string;
  publishedAt?: string;
  closingDate?: string;
  status: OpportunityStatus;
  compensation?: string;
  hasCompensation?: boolean;
  requirements?: string[];
  requiredSkills?: string[];
  experienceLevel?: string;
  relatedCourses?: string[];
  additionalInfo?: string;
  isDemoData?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchBreakdownItem {
  label: string;
  earned: number;
  max: number;
  detail: string;
}

export interface OpportunityMatch {
  opportunityId: string;
  score: number;
  matchedSkills: string[];
  evidencedMatchedSkills: string[];
  missingSkills: string[];
  metRequirements: string[];
  unmetRequirements: string[];
  strengths: string[];
  suggestions: string[];
  breakdown: MatchBreakdownItem[];
}

export interface MobilityPlan {
  id: string;
  userId: string;
  title: string;
  targetType: 'goal' | 'opportunity' | 'skill' | 'project';
  targetOpportunityId?: string;
  objective: string;
  diagnosis: string;
  prioritySkills?: string[];
  durationDays?: number;
  resources?: string[];
  deliverables?: string[];
  progressMetrics?: string[];
  status: 'active' | 'completed' | 'paused';
  difficultyNotes?: string;
  generationMode?: 'ai' | 'demo' | 'manual';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MobilityPlanTask {
  id: string;
  userId: string;
  planId: string;
  weekLabel: string;
  title: string;
  description?: string;
  deliverable?: string;
  dueDate?: string;
  status: TaskStatus;
  evidenceNote?: string;
  difficultyNote?: string;
  orderIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EvidenceItem {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  relatedSkills?: string[];
  date: string;
  link?: string;
  attachmentName?: string;
  associatedProject?: string;
  associatedOpportunityId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedOpportunity {
  id: string;
  userId: string;
  opportunityId: string;
  savedAt?: unknown;
}

export interface ApplicationRecord {
  id: string;
  userId: string;
  opportunityId?: string;
  opportunityTitle: string;
  organization: string;
  appliedDate: string;
  link?: string;
  status: ApplicationStatus;
  notes?: string;
  nextStep?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InterviewQA {
  question: string;
  answer: string;
}

export interface InterviewSimulation {
  id: string;
  userId: string;
  opportunityId?: string;
  opportunityTitle: string;
  roleTitle?: string;
  questionsAndAnswers?: InterviewQA[];
  feedbackSummary: string;
  clarityFeedback?: string;
  structureFeedback?: string;
  relevanceFeedback?: string;
  argumentationFeedback?: string;
  improvementTips?: string[];
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetType?: string;
  targetId?: string;
  summary: string;
  createdAt?: unknown;
}
