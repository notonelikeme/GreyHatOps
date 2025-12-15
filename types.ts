
export enum AgentStatus {
  IDLE = 'IDLE',
  THINKING = 'THINKING',       // Hidden / planning phase
  GENERATING = 'GENERATING',   // Visible output phase
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR',
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  thoughtTrace?: string;
  isError?: boolean;
}

export interface ReconLog {
  id: string;
  timestamp: number;
  target: string;
  message: string;
  status: 'info' | 'success' | 'warning' | 'error';
}

export interface ProjectModules {
  recon: boolean;
  activeProbe: boolean;
  vulnScanner: boolean;
  web3: boolean;
  mev: boolean;
  threatModel: boolean;
  scopeGuardian: boolean;
  redOps: boolean; // New: Red Team / Adversarial Simulation
}

export interface ProgramConfig {
  name: string;
  targetDomain?: string; // Added to support project creation
  inScope: string[];
  outOfScope: string[];
  notes?: string; 
  playbook?: HuntingPlaybook; // Added for rich import
  logicRisks?: LogicRisk[]; // Added for rich import
}

export type ProjectEnvironment = 'CTF' | 'Local Fork' | 'Testnet' | 'Mainnet (Read-Only)';

export interface Project {
  id: string;
  name: string;
  description?: string;
  targetDomain: string;
  environment: ProjectEnvironment; // New: Enforce Safe Environment
  createdAt: number;
  updatedAt?: number;
  scope: string[];
  outOfScope?: string[];
  assets: Asset[];
  findings: Finding[];
  pocs?: PoC[]; 
  playbook?: HuntingPlaybook;
  logicRisks?: LogicRisk[];
  threatModel?: ThreatModel;
  intelLayer?: IntelRecord[]; // New: Data Lake
  modules: ProjectModules; // New: Module Control
}

export interface IntelRecord {
    id: string;
    assetId?: string;
    source: 'On-Chain' | 'Off-Chain' | 'AI-Inference';
    dataType: 'Transaction' | 'Market' | 'Sentiment' | 'Metadata';
    rawValue: any;
    cleanedValue: string; // Human readable, formatted
    confidence: number;
    timestamp: number;
}

export interface ThreatModel {
  lastUpdated: number;
  context: string;
  invariants: Invariant[];
  assumptions: Assumption[];
  attackVectors: AttackVector[];
}

export interface Invariant {
  id: string;
  description: string;
  type: 'Solvency' | 'Access Control' | 'State Integrity' | 'Tokenomics';
  status: 'Hold' | 'Broken' | 'Untested';
}

export interface Assumption {
  id: string;
  description: string;
  risk: 'Oracle Failure' | 'Centralization' | 'Atomic Volatility' | 'Third-Party';
  impact: string; // "If this assumption fails, X happens"
}

export interface AttackVector {
  id: string;
  name: string;
  scenario: string; // "If capital is atomic..."
  severity: 'Critical' | 'High' | 'Medium';
  likelihood: 'Theoretical' | 'Practical' | 'Wild';
  environmentReq: ProjectEnvironment; // Requirement for simulation
}

export interface HuntingPlaybookItem {
  id: string;
  targetDomain: string;
  category: string; 
  description: string;
  suggestedTests: string[];
  priority: 'low' | 'medium' | 'high';
}

export interface HuntingPlaybook {
  strategy: string; 
  priorityPaths: string[]; 
  recommendedTools: string[]; 
  restrictions: string[]; 
  items?: HuntingPlaybookItem[]; 
}

export interface LogicRisk {
  id: string;
  workflow: string;
  risk: string;
  testCase: string;
  severity: 'Critical' | 'High' | 'Medium';
}

export interface OnChainData {
    balance: string;
    txCount: number;
    isContract: boolean;
    tokenName?: string;
    tokenSymbol?: string;
    lastActiveBlock?: number;
    gasPrice?: string;
    chainId?: number;
}

export interface Asset {
  id: string;
  projectId?: string;
  type: 'subdomain' | 'ip' | 'url' | 'api' | 'contract' | 'wallet';
  value: string; // Acts as 'domain' for Target interface
  status: 'active' | 'dead' | 'unknown';
  techStack?: string[];
  network?: 'ethereum' | 'polygon' | 'base' | 'solana' | 'mainnet' | 'testnet'; // Web3 Support
  lastScanned?: number;
  createdAt?: number;
  updatedAt?: number;
  notes?: string;
  onChainData?: OnChainData; // New field for Uniblock data
}

// Alias for Asset to satisfy Target interface requirement while keeping code compatible
export interface Target extends Asset {
  domain?: string; // Mapped to value in logic
}

export interface DefensiveAnalysis {
  guardrail: string;
  rootCause: 'Math Issue' | 'Trust Issue' | 'Sequencing Issue' | 'Access Control' | 'Implementation Error';
  detectionLogic: string;
}

export interface Finding {
  id: string;
  projectId?: string;
  targetId?: string;
  title: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';
  description: string;
  rawEvidence?: string;
  pocCode?: string; // Legacy simple string
  status: 'open' | 'verified' | 'fixed' | 'triaged' | 'wont-fix';
  
  createdAt?: number;
  updatedAt?: number;

  // Risk Assessment Data
  cvssVector?: string;
  cvssScore?: number;
  businessImpact?: string; // "Allows full account takeover of admins"
  impactStatement?: string; // "If I was a malicious actor..."
  remediation?: string;
  exploitability?: 'Easy' | 'Medium' | 'Hard';
  likelihood?: 'Certain' | 'Probable' | 'Unlikely';
  
  // Pillar 3: Defensive Extraction
  defensiveAnalysis?: DefensiveAnalysis;
}

export interface PoC {
  id: string;
  findingId: string;
  projectId: string;
  targetId: string;
  summary: string;
  code: string;
  createdAt: number;
  updatedAt: number;
}

export interface SuggestedAction {
  id: string;
  label: string;
  description: string;
  type:
    | 'IMPORT_PROGRAM'
    | 'RUN_RECON'
    | 'GENERATE_PLAYBOOK'
    | 'HELP_FIND_BUGS'
    | 'DRAFT_REPORT'
    | 'AUDIT_CONTRACT'
    | 'GENERATE_THREAT_MODEL'
    | 'EXTRACT_DEFENSES'
    | 'COLLECT_INTEL'; // New
}

export type StreamCallback = (chunk: string, isThought: boolean) => void;
