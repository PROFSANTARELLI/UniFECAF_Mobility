import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim() || '';
  if (!key || key === 'MY_GEMINI_API_KEY') return '';
  return key;
}

function createAiClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Simple in-memory sliding window rate limiter for AI endpoints
const rateBucket = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 40;

function checkRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const timestamps = (rateBucket.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    res.status(429).json({
      error: 'Limite temporário de requisições de IA atingido. Aguarde alguns minutos antes de tentar novamente.',
    });
    return;
  }
  timestamps.push(now);
  rateBucket.set(ip, timestamps);
  next();
}

function sanitizeText(input: unknown, maxLen = 800): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function sanitizeList(input: unknown, maxItems = 15, maxLen = 100): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, maxItems)
    .map((item) => sanitizeText(item, maxLen))
    .filter(Boolean);
}

interface SanitizedContext {
  course: string;
  semester: string;
  desiredArea: string;
  desiredRole: string;
  shortTermGoal: string;
  mediumTermGoal: string;
  longTermGoal: string;
  freeTextGoal: string;
  weeklyHours: number;
  preferredModality: string;
  skills: Array<{ name: string; category: string; level: string; evidenceStatus: string }>;
  experiences: Array<{ title: string; type: string; period: string }>;
  evidencesCount: number;
}

function sanitizeStudentContext(raw: Record<string, unknown> | undefined): SanitizedContext {
  const ctx = raw || {};
  const skillsRaw = Array.isArray(ctx.skills) ? ctx.skills.slice(0, 20) : [];
  const expRaw = Array.isArray(ctx.experiences) ? ctx.experiences.slice(0, 12) : [];
  return {
    course: sanitizeText(ctx.course, 100) || 'Curso universitário',
    semester: sanitizeText(ctx.semester, 40) || 'Não informado',
    desiredArea: sanitizeText(ctx.desiredArea, 80),
    desiredRole: sanitizeText(ctx.desiredRole, 100),
    shortTermGoal: sanitizeText(ctx.shortTermGoal, 250),
    mediumTermGoal: sanitizeText(ctx.mediumTermGoal, 250),
    longTermGoal: sanitizeText(ctx.longTermGoal, 250),
    freeTextGoal: sanitizeText(ctx.freeTextGoal, 500),
    weeklyHours: typeof ctx.weeklyHours === 'number' ? Math.max(0, Math.min(80, ctx.weeklyHours)) : 10,
    preferredModality: sanitizeText(ctx.preferredModality, 40) || 'Híbrido',
    skills: skillsRaw.map((s) => {
      const item = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
      return {
        name: sanitizeText(item.name, 60),
        category: sanitizeText(item.category, 40),
        level: sanitizeText(item.selfDeclaredLevel || item.level, 30),
        evidenceStatus: sanitizeText(item.evidenceStatus, 40),
      };
    }).filter((s) => s.name),
    experiences: expRaw.map((e) => {
      const item = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>;
      return {
        title: sanitizeText(item.title, 100),
        type: sanitizeText(item.type, 40),
        period: sanitizeText(item.period, 40),
      };
    }).filter((e) => e.title),
    evidencesCount: typeof ctx.evidencesCount === 'number' ? Math.max(0, Math.min(100, ctx.evidencesCount)) : 0,
  };
}

function parseJsonSafe<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  try {
    return JSON.parse(rawText.trim()) as T;
  } catch {
    return fallback;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // AI availability endpoint
  app.get('/api/ai/status', (_req, res) => {
    res.json({
      configured: Boolean(getApiKey()),
      model: MODEL_NAME,
    });
  });

  // 1. Interpretative Profile Summary
  app.post('/api/ai/profile-summary', checkRateLimit, async (req, res) => {
    const context = sanitizeStudentContext(req.body?.profileContext);
    const ai = createAiClient();

    if (!ai) {
      const topSkills = context.skills.slice(0, 4).map((s) => s.name).join(', ') || 'competências em construção';
      const evidencedCount = context.skills.filter((s) => s.evidenceStatus !== 'Autodeclarada').length;
      res.json({
        mode: 'demo_fallback',
        notice: 'Experiência demonstrativa sem chave de IA configurada.',
        summary: `Estudante de ${context.course} (${context.semester}) direcionado(a) para ${context.desiredArea || 'desenvolvimento profissional'} com foco em ${context.desiredRole || 'oportunidades iniciais'}. Apresenta repertório em ${topSkills} (${evidencedCount} competência(s) com evidência vinculada) e disponibilidade de ${context.weeklyHours}h semanais em modalidade ${context.preferredModality}. Prioridade imediata: transformar conhecimentos autodeclarados em projetos documentados no Portfólio de Evidências.`,
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Gere um resumo interpretativo profissional e realista (máximo 90 palavras, em português do Brasil, tom institucional acolhedor e objetivo) para o Perfil de Mobilidade do estudante abaixo. Não invente competências não listadas e diferencie o que é autodeclarado do que possui evidência:\n${JSON.stringify(context)}`,
        config: {
          systemInstruction: 'Você é o motor analítico do UniFECAF Mobility Engine. Seja direto, ético, sem exageros e fiel exclusivamente aos dados fornecidos.',
        },
      });
      res.json({
        mode: 'ai',
        summary: (response.text || '').trim(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao consultar serviço de IA.';
      res.status(502).json({ error: `Falha ao gerar resumo com IA: ${message}` });
    }
  });

  // 2. Semantic Match Explanation
  app.post('/api/ai/match-explain', checkRateLimit, async (req, res) => {
    const context = sanitizeStudentContext(req.body?.profileContext);
    const opp = req.body?.opportunity || {};
    const deterministic = req.body?.deterministicMatch || {};
    const oppTitle = sanitizeText(opp.title, 140);
    const oppOrg = sanitizeText(opp.organization, 100);
    const oppDesc = sanitizeText(opp.description, 1000);
    const requiredSkills = sanitizeList(opp.requiredSkills, 15, 60);
    const missingSkills = sanitizeList(deterministic.missingSkills, 15, 60);
    const matchedSkills = sanitizeList(deterministic.matchedSkills, 15, 60);
    const baseScore = typeof deterministic.score === 'number' ? deterministic.score : 50;

    const ai = createAiClient();
    if (!ai) {
      res.json({
        mode: 'demo_fallback',
        notice: 'Análise demonstrativa gerada por regras locais (API de IA não configurada).',
        explanation: `Seu perfil apresenta ${baseScore}% de aderência inicial para "${oppTitle}" na ${oppOrg}. Você já demonstrou alinhamento em ${matchedSkills.join(', ') || 'interesses e formação acadêmica'}, enquanto o desenvolvimento prático de ${missingSkills.join(', ') || 'entregáveis específicos da vaga'} elevará sua competitividade.`,
        strengths: matchedSkills.length > 0 ? matchedSkills.map((s) => `Domínio declarado ou evidenciado em ${s}`) : [`Formação em ${context.course} alinhada à área de atuação`],
        preparationTips: missingSkills.length > 0
          ? missingSkills.slice(0, 3).map((s) => `Criar um projeto prático curto demonstrando ${s} e registrar no Portfólio.`)
          : ['Revisar descrição da oportunidade e preparar exemplos concretos de projetos anteriores.'],
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Explique a compatibilidade (índice base determinístico: ${baseScore}%) entre o estudante e a oportunidade abaixo. Não julgue o valor pessoal do estudante; forneça leitura clara dos pontos fortes e sugestões práticas de preparação.\n\nEstudante: ${JSON.stringify(context)}\nOportunidade: ${JSON.stringify({ oppTitle, oppOrg, oppDesc, requiredSkills, matchedSkills, missingSkills })}`,
        config: {
          systemInstruction: 'Você é o sistema de Matching Inteligente do UniFECAF Mobility Engine. Responda em português do Brasil.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING, description: 'Explicação clara em 2-3 frases.' },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              preparationTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });
      const parsed = parseJsonSafe<{ explanation: string; strengths: string[]; preparationTips: string[] }>(
        response.text,
        {
          explanation: 'Compatibilidade calculada com base no alinhamento de competências e objetivos.',
          strengths: [],
          preparationTips: [],
        }
      );
      res.json({ mode: 'ai', ...parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro na análise de compatibilidade.';
      res.status(502).json({ error: `Falha ao explicar matching via IA: ${message}` });
    }
  });

  // 3. Personalized Mobility Plan Generation
  app.post('/api/ai/generate-plan', checkRateLimit, async (req, res) => {
    const context = sanitizeStudentContext(req.body?.profileContext);
    const targetType = sanitizeText(req.body?.targetType, 30) || 'goal';
    const targetTitle = sanitizeText(req.body?.targetTitle, 180) || context.desiredRole || 'Plano de Mobilidade Profissional';
    const targetDetails = sanitizeText(req.body?.targetDetails, 900);
    const missingSkills = sanitizeList(req.body?.missingSkills, 10, 60);

    const ai = createAiClient();
    if (!ai) {
      const focusSkills = missingSkills.length > 0 ? missingSkills.slice(0, 4) : ['Portfólio Documentado', 'Comunicação Técnica', 'Projeto Aplicado'];
      res.json({
        mode: 'demo_fallback',
        notice: 'Plano demonstrativo estruturado localmente (API de IA não configurada).',
        plan: {
          title: `Plano de 30 Dias: ${targetTitle}`,
          objective: targetTitle,
          diagnosis: `Considerando sua formação em ${context.course} e ${context.weeklyHours}h semanais disponíveis, o plano foca em fechar lacunas práticas em ${focusSkills.join(', ')} e transformar conhecimento teórico em evidências verificáveis.`,
          prioritySkills: focusSkills,
          durationDays: 30,
          resources: [
            'Documentação oficial e trilhas práticas da área',
            'Repositório GitHub ou portfólio digital estruturado',
            'Simulador de Entrevistas do UniFECAF Mobility Engine',
          ],
          deliverables: [
            'Documento de diagnóstico e estudo estruturado',
            'Protótipo ou estudo de caso aplicado publicado',
            'Evidência registrada no Talent Builder e candidatura preparada',
          ],
          progressMetrics: [
            '4 marcos semanais concluídos',
            'Pelo menos 1 nova evidência prática publicada no portfólio',
            'Currículo e perfil alinhados aos requisitos da meta',
          ],
          tasks: [
            {
              weekLabel: 'Semana 1',
              title: `Fundamentos aplicados de ${focusSkills[0] || 'competência prioritária'}`,
              description: `Dedicar ${Math.max(2, Math.round(context.weeklyHours * 0.7))}h na semana para estudar conceitos essenciais e resolver exercícios práticos documentados.`,
              deliverable: 'Resumo estruturado e primeiros exercícios publicados',
              dueDaysOffset: 7,
            },
            {
              weekLabel: 'Semana 2',
              title: `Prática orientada em ${focusSkills[1] || focusSkills[0] || 'ferramenta-chave'}`,
              description: 'Construir um mini-estudo aplicando os conceitos em um cenário real compatível com a meta.',
              deliverable: 'Rascunho funcional ou notebook comentado',
              dueDaysOffset: 14,
            },
            {
              weekLabel: 'Semana 3',
              title: 'Desenvolvimento de projeto demonstrável',
              description: 'Consolidar um projeto completo com problema, método, execução e resultados claros para o portfólio.',
              deliverable: 'Projeto publicado e registrado no Talent Builder',
              dueDaysOffset: 21,
            },
            {
              weekLabel: 'Semana 4',
              title: 'Posicionamento, simulação de entrevista e candidatura',
              description: 'Atualizar perfil, simular entrevista focada na meta e realizar candidaturas qualificadas.',
              deliverable: 'Portfólio atualizado e candidaturas registradas no Tracker',
              dueDaysOffset: 30,
            },
          ],
        },
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Crie um plano personalizado realista de 30 dias (4 semanas) no UniFECAF Mobility Engine.
Tipo de foco: ${targetType}
Meta/Alvo: ${targetTitle}
Detalhes adicionais: ${targetDetails}
Lacunas prioritárias identificadas: ${missingSkills.join(', ') || 'A definir conforme perfil'}
Perfil do estudante: ${JSON.stringify(context)}

Regras:
- Adapte a carga às ${context.weeklyHours} horas semanais disponíveis do aluno.
- Considere as competências atuais para não repetir o que já domina.
- Priorize ações práticas e entregáveis concretos.`,
        config: {
          systemInstruction: 'Você é o Mobility Accelerator da UniFECAF. Produza planos realistas, práticos, em português do Brasil, com entregáveis tangíveis.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              objective: { type: Type.STRING },
              diagnosis: { type: Type.STRING },
              prioritySkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              durationDays: { type: Type.INTEGER },
              resources: { type: Type.ARRAY, items: { type: Type.STRING } },
              deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
              progressMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    weekLabel: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    deliverable: { type: Type.STRING },
                    dueDaysOffset: { type: Type.INTEGER },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = parseJsonSafe<Record<string, unknown>>(response.text, {});
      res.json({ mode: 'ai', plan: parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao gerar plano de mobilidade.';
      res.status(502).json({ error: `Falha ao gerar plano com IA: ${message}` });
    }
  });

  // 4. Talent Builder Evidence Enhancement
  app.post('/api/ai/enhance-evidence', checkRateLimit, async (req, res) => {
    const title = sanitizeText(req.body?.title, 160);
    const description = sanitizeText(req.body?.description, 1200);
    const category = sanitizeText(req.body?.category, 60);

    const ai = createAiClient();
    if (!ai) {
      res.json({
        mode: 'demo_fallback',
        notice: 'Sugestão demonstrativa (API de IA não configurada).',
        improvedDescription: `${description}\n\nResultado e impacto demonstrado: Este registro em "${category}" evidencia capacidade de estruturação, execução prática e entrega documentada em "${title}".`,
        suggestedSkills: ['Resolução de Problemas', 'Documentação Técnica', 'Execução de Projetos'],
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Melhore a descrição desta evidência de portfólio universitário para destacar problema resolvido, abordagem e entregável, e sugira até 4 competências realmente demonstradas pelo texto (não invente habilidades ausentes).\nTítulo: ${title}\nCategoria: ${category}\nDescrição atual: ${description}`,
        config: {
          systemInstruction: 'Você auxilia estudantes no Talent Builder da UniFECAF em português do Brasil. Seja fiel ao que o aluno descreveu.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              improvedDescription: { type: Type.STRING },
              suggestedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });
      const parsed = parseJsonSafe<{ improvedDescription: string; suggestedSkills: string[] }>(
        response.text,
        { improvedDescription: description, suggestedSkills: [] }
      );
      res.json({ mode: 'ai', ...parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao organizar evidência.';
      res.status(502).json({ error: `Falha ao aprimorar evidência: ${message}` });
    }
  });

  // 5. Contextual Mobility Assistant
  app.post('/api/ai/assistant', checkRateLimit, async (req, res) => {
    const message = sanitizeText(req.body?.message, 1500);
    const context = sanitizeStudentContext(req.body?.profileContext);
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const activePlans = sanitizeList(req.body?.activePlanTitles, 5, 120);
    const savedOppTitles = sanitizeList(req.body?.savedOpportunityTitles, 5, 120);

    if (!message) {
      res.status(400).json({ error: 'Mensagem vazia.' });
      return;
    }

    const ai = createAiClient();
    if (!ai) {
      res.json({
        mode: 'demo_fallback',
        notice: 'Resposta demonstrativa sem chave de IA configurada.',
        reply: `Entendi sua dúvida sobre "${message.slice(0, 80)}". Considerando seu curso em ${context.course} e objetivo em ${context.desiredRole || context.desiredArea || 'sua área de interesse'}, recomendo:\n\n1. Priorizar uma competência com lacuna no seu matching atual.\n2. Documentar um entregável prático no Talent Builder para transformá-la em evidência.\n3. Usar o plano de 30 dias para organizar sua semana com base nas suas ${context.weeklyHours}h disponíveis.`,
      });
      return;
    }

    try {
      const formattedHistory = history
        .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Estudante' : 'Assistente'}: ${sanitizeText(h.text, 500)}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Contexto autorizado do estudante (sem dados pessoais identificáveis):
${JSON.stringify({ ...context, activePlans, savedOppTitles })}

Histórico recente:
${formattedHistory}

Nova pergunta do estudante:
${message}`,
        config: {
          systemInstruction:
            'Você é o Assistente Contextual de Mobilidade do UniFECAF Mobility Engine. Ajude o estudante a interpretar perfil, identificar lacunas, organizar projetos, preparar currículo, candidaturas e planos práticos. Seja objetivo, encorajador, ético e nunca afirme que uma habilidade autodeclarada já está comprovada se não houver evidência.',
        },
      });
      res.json({ mode: 'ai', reply: (response.text || '').trim() });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Erro no Assistente IA.';
      res.status(502).json({ error: `Falha ao consultar assistente: ${errMsg}` });
    }
  });

  // 6. Interview Simulator (Generate Questions & Evaluate Answers)
  app.post('/api/ai/interview-simulate', checkRateLimit, async (req, res) => {
    const action = sanitizeText(req.body?.action, 40);
    const context = sanitizeStudentContext(req.body?.profileContext);
    const oppTitle = sanitizeText(req.body?.opportunityTitle, 160);
    const oppDesc = sanitizeText(req.body?.opportunityDescription, 900);
    const requiredSkills = sanitizeList(req.body?.requiredSkills, 10, 60);
    const ai = createAiClient();

    if (action === 'generate_questions') {
      if (!ai) {
        res.json({
          mode: 'demo_fallback',
          notice: 'Roteiro demonstrativo de entrevista (API de IA não configurada).',
          questions: [
            `O que despertou seu interesse em "${oppTitle}" e como isso se conecta com sua formação em ${context.course}?`,
            `Conte sobre um projeto acadêmico ou prático em que você aplicou ${requiredSkills[0] || 'resolução de problemas'}. Qual foi o resultado?`,
            `Como você organiza seu aprendizado quando precisa dominar uma competência nova, como ${requiredSkills[1] || 'uma nova tecnologia'}, em pouco tempo?`,
          ],
        });
        return;
      }

      try {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Gere 3 perguntas realistas e formativas de entrevista para a oportunidade "${oppTitle}" (Competências: ${requiredSkills.join(', ')}). Considere o contexto do estudante: ${JSON.stringify(context)}. Descrição da oportunidade: ${oppDesc}`,
          config: {
            systemInstruction: 'Você conduz simulações educativas de entrevista no UniFECAF Mobility Engine.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
        });
        const parsed = parseJsonSafe<{ questions: string[] }>(response.text, { questions: [] });
        res.json({ mode: 'ai', questions: parsed.questions });
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : 'Erro ao gerar perguntas.';
        res.status(502).json({ error: `Falha ao gerar perguntas de entrevista: ${errMsg}` });
      }
      return;
    }

    if (action === 'evaluate_answers') {
      const qa = Array.isArray(req.body?.questionsAndAnswers) ? req.body.questionsAndAnswers.slice(0, 5) : [];
      if (!ai) {
        res.json({
          mode: 'demo_fallback',
          notice: 'Feedback formativo demonstrativo (API de IA não configurada).',
          feedbackSummary: 'Suas respostas demonstram motivação e conexão com a oportunidade. Para fortalecer ainda mais sua comunicação em entrevistas reais, detalhe métricas ou entregáveis concretos usando o método STAR (Situação, Tarefa, Ação, Resultado).',
          clarityFeedback: 'Linguagem acessível e direta; procure manter frases objetivas ao explicar termos técnicos.',
          structureFeedback: 'Boa sequência lógica; utilize o formato Situação → Ação → Resultado nos exemplos práticos.',
          relevanceFeedback: `As respostas conversam com o contexto de ${oppTitle} e sua trajetória em ${context.course}.`,
          argumentationFeedback: 'Conecte cada habilidade citada a uma evidência ou projeto específico do seu portfólio.',
          improvementTips: [
            'Quantificar resultados ou aprendizados de cada projeto citado.',
            'Preparar 1 exemplo específico para cada competência obrigatória da vaga.',
            'Elaborar 2 perguntas inteligentes para fazer ao entrevistador ao final.',
          ],
        });
        return;
      }

      try {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Avalie as respostas desta simulação de entrevista para "${oppTitle}" com feedback exclusivamente formativo e orientativo (nunca como sentença definitiva sobre o valor profissional do estudante).
Respostas: ${JSON.stringify(qa)}`,
          config: {
            systemInstruction: 'Você é um mentor formativo de entrevistas da UniFECAF. Avalie Clareza, Estrutura, Relevância, Argumentação e traga sugestões práticas de melhoria.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                feedbackSummary: { type: Type.STRING },
                clarityFeedback: { type: Type.STRING },
                structureFeedback: { type: Type.STRING },
                relevanceFeedback: { type: Type.STRING },
                argumentationFeedback: { type: Type.STRING },
                improvementTips: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
        });
        const parsed = parseJsonSafe<Record<string, unknown>>(response.text, {});
        res.json({ mode: 'ai', ...parsed });
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : 'Erro ao avaliar respostas.';
        res.status(502).json({ error: `Falha ao avaliar entrevista: ${errMsg}` });
      }
      return;
    }

    res.status(400).json({ error: 'Ação inválida.' });
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UniFECAF Mobility Engine running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
