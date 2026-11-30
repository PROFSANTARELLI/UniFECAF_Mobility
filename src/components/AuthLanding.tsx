import React, { useState } from 'react';
import { ArrowRight, Compass, Layers, ShieldCheck, Sparkles, Target } from 'lucide-react';

interface AuthLandingProps {
  onGoogleSignIn: () => Promise<void>;
  onEnterDemoMode: (role: 'student' | 'admin') => void;
  authLoading: boolean;
  authError: string | null;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({
  onGoogleSignIn,
  onEnterDemoMode,
  authLoading,
  authError,
}) => {
  const [lgpdAccepted, setLgpdAccepted] = useState(true);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#101B35] flex flex-col">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-[#101B35] whitespace-nowrap shrink-0">
            UniFECAF Mobility Engine
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#6B7280]">
            <a href="#pilares" className="hover:text-[#101B35] transition-colors whitespace-nowrap shrink-0">
              Pilares
            </a>
            <a href="#como-funciona" className="hover:text-[#101B35] transition-colors whitespace-nowrap shrink-0">
              Como funciona
            </a>
            <a href="#privacidade" className="hover:text-[#101B35] transition-colors whitespace-nowrap shrink-0">
              Privacidade e LGPD
            </a>
          </nav>
          <button
            type="button"
            disabled={authLoading || !lgpdAccepted}
            onClick={onGoogleSignIn}
            className="px-4 py-2 bg-[#355CDE] text-white text-sm font-medium rounded-lg hover:bg-[#2a4bc2] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {authLoading ? 'Conectando...' : 'Entrar com Google'}
          </button>
        </div>
      </header>

      {/* Main Hero */}
      <main className="flex-1 px-6 lg:px-10 py-10 lg:py-14">
        <div className="max-w-7xl mx-auto space-y-12">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-8 lg:p-10 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#355CDE] mb-3">
                  Plataforma Universitária de Desenvolvimento e Mobilidade
                </p>
                <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-[#101B35] leading-tight mb-4 [text-wrap:balance]">
                  Transformamos potencial em oportunidades e oportunidades em mobilidade.
                </h1>
                <p className="text-base text-[#6B7280] leading-relaxed mb-6">
                  Conecte sua formação acadêmica na UniFECAF a oportunidades reais. Mapeie competências,
                  descubra lacunas com transparência, execute planos práticos de 30 dias e construa um
                  portfólio de evidências verificáveis.
                </p>

                {authError && (
                  <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                    {authError}
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-[#6B7280] mb-6 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lgpdAccepted}
                    onChange={(e) => setLgpdAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#355CDE] focus:ring-[#355CDE]"
                  />
                  <span>
                    Concordo com o tratamento dos meus dados acadêmicos e profissionais exclusivamente para
                    recomendações de mobilidade e acompanhamento educacional, em conformidade com a LGPD.
                  </span>
                </label>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={authLoading || !lgpdAccepted}
                  onClick={onGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#101B35] text-white text-sm font-medium rounded-lg hover:bg-[#19294f] disabled:opacity-50 transition-colors"
                >
                  <span>{authLoading ? 'Autenticando...' : 'Acessar com Conta Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onEnterDemoMode('student')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#F4F6F9] border border-slate-200 text-[#101B35] text-xs font-medium rounded-lg hover:bg-slate-200/70 transition-colors whitespace-nowrap"
                  >
                    Explorar Demo do Aluno
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterDemoMode('admin')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#F4F6F9] border border-slate-200 text-[#101B35] text-xs font-medium rounded-lg hover:bg-slate-200/70 transition-colors whitespace-nowrap"
                  >
                    Explorar Demo Administrativa
                  </button>
                </div>
                <p className="text-[11px] text-[#6B7280] text-center">
                  O modo demonstrativo utiliza dados fictícios locais para apresentação. O login Google salva seus dados reais em nuvem.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="relative flex-1 min-h-[280px] bg-[#101B35]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/unifecaf_mobility_hero_1796067502554.jpg"
                    alt="Estudantes colaborando no hub de inovação da UniFECAF"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover lg:h-full"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white bg-gradient-to-br from-[#101B35] to-[#1e3568]">
                    <Compass className="w-12 h-12 text-[#13B8A6] mb-3" />
                    <p className="font-display text-lg font-semibold">Ecossistema de Mobilidade UniFECAF</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#101B35]/85 via-[#101B35]/20 to-transparent flex items-end p-6 lg:p-8">
                  <div className="text-white max-w-lg">
                    <p className="text-xs font-medium text-[#13B8A6] mb-1">
                      Motor Inteligente de Trajetória
                    </p>
                    <p className="text-sm lg:text-base font-medium leading-snug">
                      Do diagnóstico de competências ao portfólio de evidências: cada passo conectado a oportunidades concretas.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4 Fundamental Elements */}
          <section id="pilares" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <Compass className="w-5 h-5 text-[#355CDE] mb-3" />
              <h2 className="font-display text-base font-semibold mb-1.5">1. Potencial do Estudante</h2>
              <p className="text-sm text-[#6B7280] leading-relaxed">
                Perfil estruturado com formação, interesses, vivências informais ou acadêmicas e disponibilidade real.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <Layers className="w-5 h-5 text-[#13B8A6] mb-3" />
              <h2 className="font-display text-base font-semibold mb-1.5">2. Competências e Evidências</h2>
              <p className="text-sm text-[#6B7280] leading-relaxed">
                Distinção clara entre habilidades autodeclaradas e competências comprovadas por projetos no Talent Builder.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <Target className="w-5 h-5 text-[#355CDE] mb-3" />
              <h2 className="font-display text-base font-semibold mb-1.5">3. Matching Explicável</h2>
              <p className="text-sm text-[#6B7280] leading-relaxed">
                Critérios transparentes e ponderados que mostram o que você já atende e exatamente o que falta desenvolver.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <Sparkles className="w-5 h-5 text-[#13B8A6] mb-3" />
              <h2 className="font-display text-base font-semibold mb-1.5">4. Jornada de Ação</h2>
              <p className="text-sm text-[#6B7280] leading-relaxed">
                Planos de 30 dias adaptados às suas horas semanais, acompanhamento de candidaturas e simulação de entrevistas.
              </p>
            </div>
          </section>

          {/* How it works + LGPD */}
          <section id="como-funciona" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7">
              <h2 className="font-display text-lg font-semibold mb-3">Como a plataforma apoia sua evolução</h2>
              <div className="divide-y divide-slate-100 text-sm">
                <div className="py-3 flex items-start justify-between gap-4">
                  <span className="font-medium text-[#101B35]">Diagnóstico honesto de prontidão</span>
                  <span className="text-[#6B7280] text-right">Sem ocultar oportunidades por compatibilidade inicial</span>
                </div>
                <div className="py-3 flex items-start justify-between gap-4">
                  <span className="font-medium text-[#101B35]">Planos práticos contextualizados</span>
                  <span className="text-[#6B7280] text-right">Entregáveis semanais ligados ao seu objetivo</span>
                </div>
                <div className="py-3 flex items-start justify-between gap-4">
                  <span className="font-medium text-[#101B35]">Registro real de conquistas</span>
                  <span className="text-[#6B7280] text-right">Candidaturas e entrevistas registradas pelo próprio aluno</span>
                </div>
              </div>
            </div>

            <div id="privacidade" className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-[#13B8A6] mb-2">
                  <ShieldCheck className="w-5 h-5" />
                  <span className="text-xs font-semibold">Segurança, Ética e LGPD</span>
                </div>
                <h2 className="font-display text-lg font-semibold mb-2">Seus dados sob seu controle</h2>
                <p className="text-sm text-[#6B7280] leading-relaxed">
                  Nenhum estudante acessa dados de outro estudante. Informações pessoais identificáveis não são
                  enviadas em prompts de IA, e você pode exportar ou excluir seus registros a qualquer momento.
                </p>
              </div>
              <p className="text-xs text-[#6B7280] mt-4 pt-4 border-t border-slate-100">
                UniFECAF Mobility Engine · Versão 1.0
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
