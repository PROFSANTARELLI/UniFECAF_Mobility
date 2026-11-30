import type {
  EvidenceItem,
  Experience,
  MatchBreakdownItem,
  Opportunity,
  OpportunityMatch,
  StudentProfile,
  StudentSkill,
} from '../types/mobility';

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function tokensMatch(a: string, b: string): boolean {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const wordsA = na.split(/\s+/).filter((w) => w.length >= 3);
  const wordsB = nb.split(/\s+/).filter((w) => w.length >= 3);
  return wordsA.some((wa) => wordsB.includes(wa));
}

export function calculateProfileCompleteness(
  profile: StudentProfile | null,
  skills: StudentSkill[],
  experiences: Experience[],
  evidences: EvidenceItem[]
): number {
  if (!profile) return 0;
  let score = 0;
  if (profile.fullName && profile.course && profile.semester) score += 20;
  if (profile.city && profile.state) score += 8;
  if (profile.desiredArea && profile.desiredRole) score += 15;
  if (profile.shortTermGoal || profile.freeTextGoal) score += 12;
  if (profile.interests && profile.interests.length > 0) score += 10;
  if (profile.weeklyHours > 0 && profile.preferredModality) score += 10;
  if (skills.length >= 3) score += 12;
  else if (skills.length > 0) score += 6;
  if (experiences.length >= 1) score += 7;
  if (evidences.length >= 1) score += 6;
  return Math.min(100, score);
}

/**
 * Deterministic, transparent, explainable matching algorithm.
 * Never penalizes protected attributes; clearly explains met vs unmet criteria.
 */
export function computeOpportunityMatch(
  profile: StudentProfile | null,
  skills: StudentSkill[],
  experiences: Experience[],
  evidences: EvidenceItem[],
  opportunity: Opportunity
): OpportunityMatch {
  const breakdown: MatchBreakdownItem[] = [];
  const reqSkills = opportunity.requiredSkills || [];
  const requirements = opportunity.requirements || [];

  const evidenceSkillNames = new Set(
    evidences.flatMap((ev) => (ev.relatedSkills || []).map(normalize))
  );

  // 1. Required Skills (45 points)
  const matchedSkills: string[] = [];
  const evidencedMatchedSkills: string[] = [];
  const missingSkills: string[] = [];

  if (reqSkills.length === 0) {
    breakdown.push({
      label: 'Competências exigidas',
      earned: 35,
      max: 45,
      detail: 'A oportunidade não listou competências técnicas específicas obrigatórias.',
    });
  } else {
    let skillPoints = 0;
    const perSkill = 45 / reqSkills.length;
    for (const req of reqSkills) {
      const studentMatch = skills.find((s) => tokensMatch(s.name, req));
      const hasEvidence =
        Array.from(evidenceSkillNames).some((es) => tokensMatch(es, req)) ||
        studentMatch?.evidenceStatus === 'Associada a evidência' ||
        studentMatch?.evidenceStatus === 'Validada';

      if (studentMatch || hasEvidence) {
        matchedSkills.push(req);
        if (hasEvidence) {
          evidencedMatchedSkills.push(req);
          skillPoints += perSkill;
        } else {
          // Self-declared without evidence earns 80% of the skill weight
          skillPoints += perSkill * 0.8;
        }
      } else {
        missingSkills.push(req);
      }
    }
    const rounded = Math.round(skillPoints);
    breakdown.push({
      label: 'Competências exigidas',
      earned: rounded,
      max: 45,
      detail: `${matchedSkills.length} de ${reqSkills.length} competências presentes (${evidencedMatchedSkills.length} com evidência).`,
    });
  }

  // 2. Career Goals & Interests (20 points)
  let goalPoints = 6;
  const desiredCombined = `${profile?.desiredArea || ''} ${profile?.desiredRole || ''} ${profile?.shortTermGoal || ''} ${profile?.freeTextGoal || ''}`;
  const oppCombined = `${opportunity.area} ${opportunity.title} ${opportunity.type}`;
  if (profile?.desiredArea && tokensMatch(profile.desiredArea, opportunity.area)) {
    goalPoints += 8;
  } else if (desiredCombined && tokensMatch(desiredCombined, oppCombined)) {
    goalPoints += 6;
  }
  const interests = profile?.interests || [];
  const oppTypeNorm = normalize(opportunity.type);
  const interestAligned = interests.some((i) => {
    const ni = normalize(i);
    return oppTypeNorm.includes(ni.replace('_', ' ')) || (ni === 'estagio' && oppTypeNorm.includes('estagio')) || (ni === 'emprego' && oppTypeNorm.includes('emprego')) || (ni === 'projeto_remunerado' && oppTypeNorm.includes('projeto'));
  });
  if (interestAligned) {
    goalPoints += 6;
  }
  goalPoints = Math.min(20, goalPoints);
  breakdown.push({
    label: 'Objetivos e interesses',
    earned: goalPoints,
    max: 20,
    detail: interestAligned
      ? 'Alinhado ao tipo de oportunidade e área de interesse informada.'
      : 'Alinhamento parcial com área ou objetivo profissional.',
  });

  // 3. Modality & Availability (15 points)
  let modalityPoints = 8;
  const prefMod = profile?.preferredModality || 'Indiferente';
  if (prefMod === 'Indiferente' || prefMod === opportunity.modality) {
    modalityPoints += 5;
  } else if (opportunity.modality === 'Remoto' || opportunity.modality === 'Híbrido') {
    modalityPoints += 3;
  }
  if ((profile?.weeklyHours || 0) >= 15) {
    modalityPoints += 2;
  }
  modalityPoints = Math.min(15, modalityPoints);
  breakdown.push({
    label: 'Modalidade e disponibilidade',
    earned: modalityPoints,
    max: 15,
    detail: `Sua preferência (${prefMod}) frente à modalidade ${opportunity.modality}.`,
  });

  // 4. Academic Course & Practical Trajectory (10 points)
  let trajectoryPoints = 4;
  const relatedCourses = opportunity.relatedCourses || [];
  const courseMatch =
    relatedCourses.length === 0 ||
    (profile?.course ? relatedCourses.some((c) => tokensMatch(c, profile.course)) : false);
  if (courseMatch) trajectoryPoints += 3;
  if (experiences.length > 0 || evidences.length > 0) trajectoryPoints += 3;
  trajectoryPoints = Math.min(10, trajectoryPoints);
  breakdown.push({
    label: 'Formação e vivências',
    earned: trajectoryPoints,
    max: 10,
    detail: `${experiences.length} experiência(s) e ${evidences.length} evidência(s) registradas.`,
  });

  // 5. Requirements Evaluation (10 points)
  const metRequirements: string[] = [];
  const unmetRequirements: string[] = [];
  for (const req of requirements) {
    const nr = normalize(req);
    const matchesSkill = skills.some((s) => tokensMatch(s.name, req));
    const matchesCourse = nr.includes('graduacao') || nr.includes('cursando') || nr.includes('semestre')
      ? Boolean(profile?.course)
      : false;
    const matchesPortfolio = (nr.includes('portfolio') || nr.includes('projeto')) && evidences.length > 0;
    const matchesAvailability = nr.includes('horas') || nr.includes('disponibilidade')
      ? (profile?.weeklyHours || 0) >= 15
      : false;

    if (matchesSkill || matchesCourse || matchesPortfolio || matchesAvailability) {
      metRequirements.push(req);
    } else {
      unmetRequirements.push(req);
    }
  }
  const reqPoints =
    requirements.length === 0
      ? 10
      : Math.round((metRequirements.length / requirements.length) * 10);
  breakdown.push({
    label: 'Requisitos declarados',
    earned: reqPoints,
    max: 10,
    detail:
      requirements.length === 0
        ? 'Sem pré-requisitos formais bloqueantes.'
        : `${metRequirements.length} de ${requirements.length} requisitos atendidos inicialmente.`,
  });

  const totalScore = Math.max(
    0,
    Math.min(
      100,
      breakdown.reduce((acc, item) => acc + item.earned, 0)
    )
  );

  const strengths: string[] = [];
  if (evidencedMatchedSkills.length > 0) {
    strengths.push(`Competências com evidência prática: ${evidencedMatchedSkills.join(', ')}`);
  }
  const selfOnlyMatched = matchedSkills.filter((m) => !evidencedMatchedSkills.includes(m));
  if (selfOnlyMatched.length > 0) {
    strengths.push(`Competências autodeclaradas aderentes: ${selfOnlyMatched.join(', ')}`);
  }
  if (evidences.length > 0) {
    strengths.push(`${evidences.length} item(ns) no Portfólio de Evidências fortalecendo sua candidatura.`);
  }
  if (courseMatch && profile?.course) {
    strengths.push(`Formação em ${profile.course} aderente à oportunidade.`);
  }

  const suggestions: string[] = [];
  if (missingSkills.length > 0) {
    suggestions.push(`Desenvolver e documentar: ${missingSkills.slice(0, 3).join(', ')}.`);
  }
  if (selfOnlyMatched.length > 0) {
    suggestions.push(`Registrar uma evidência prática no Talent Builder para comprovar ${selfOnlyMatched[0]}.`);
  }
  if (unmetRequirements.length > 0) {
    suggestions.push(`Revisar o requisito "${unmetRequirements[0]}" antes de enviar candidatura.`);
  }
  if (suggestions.length === 0) {
    suggestions.push('Perfil bem posicionado. Gere um roteiro de entrevista ou registre sua candidatura.');
  }

  return {
    opportunityId: opportunity.id,
    score: totalScore,
    matchedSkills,
    evidencedMatchedSkills,
    missingSkills,
    metRequirements,
    unmetRequirements,
    strengths,
    suggestions,
    breakdown,
  };
}
