/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Intended for validation against Firebase Rules Emulator (@firebase/rules-unit-testing).
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: { uid: string; email: string; email_verified: boolean };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Promotion on Sign-Up',
    collectionPath: 'users/studentA',
    operation: 'create',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { uid: 'studentA', displayName: 'Aluno', email: 'studentA@fecaf.edu.br', role: 'admin', lgpdConsent: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Role Escalation on Update',
    collectionPath: 'users/studentA',
    operation: 'update',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Cross-Student Profile Snooping',
    collectionPath: 'studentProfiles/studentB',
    operation: 'get',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Cross-Student Evidence Tampering',
    collectionPath: 'studentProfiles/studentB/evidences/ev1',
    operation: 'create',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { id: 'ev1', userId: 'studentB', title: 'Injected', description: 'Test', category: 'Projeto', date: '2026-11-30' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Shadow Ghost Field Injection',
    collectionPath: 'studentProfiles/studentA/skills/sk1',
    operation: 'create',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { id: 'sk1', userId: 'studentA', name: 'SQL', category: 'Dados', selfDeclaredLevel: 'Avançado', evidenceStatus: 'Autodeclarada', wantsToDevelop: false, isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Student Publishing Fake Opportunity',
    collectionPath: 'opportunities/opp99',
    operation: 'create',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { id: 'opp99', title: 'Fake Job', organization: 'Fake', status: 'Ativa', createdBy: 'studentA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Unverified Email Spoof',
    collectionPath: 'opportunities/opp100',
    operation: 'create',
    actor: { uid: 'spoof1', email: 'flavio.santarelli@pro.fecaf.com.br', email_verified: false },
    payload: { id: 'opp100', title: 'Spoofed', organization: 'Test', status: 'Ativa', createdBy: 'spoof1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'ID Poisoning',
    collectionPath: 'studentProfiles/studentA/skills/' + 'x'.repeat(200),
    operation: 'create',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { id: 'x'.repeat(200), userId: 'studentA', name: 'Python' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Array Exhaustion',
    collectionPath: 'studentProfiles/studentA',
    operation: 'update',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { interests: Array.from({ length: 25 }, (_, i) => `item_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Client-Forged Timestamp',
    collectionPath: 'studentProfiles/studentA/applications/app1',
    operation: 'create',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    payload: { id: 'app1', userId: 'studentA', opportunityTitle: 'Estágio', organization: 'Org', appliedDate: '2026-11-30', status: 'Candidatado', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Audit Log Tampering',
    collectionPath: 'activityLogs/log1',
    operation: 'delete',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Blanket Query Scraping',
    collectionPath: 'studentProfiles',
    operation: 'list',
    actor: { uid: 'studentA', email: 'studentA@fecaf.edu.br', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
