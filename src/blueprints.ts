
export const MASTER_BLUEPRINT_CODE = `
# GREYHAT OS - MASTER SECURITY ARCHITECTURE (v8.0-OMNI-VECTOR)
# CLASSIFICATION: GREY OPS / AUTHORIZED AUDIT ONLY
# ARCHITECT: AI CORE

## 1. Executive Summary

**Greyhat OS v8.0** expands beyond standard scanning into **Deep Inspection and Logic Exploitation**. 
It integrates specialized agents for Code Review (Metis), Token Forgery (JWT), WAF Evasion (Polyglot/Non-Alphanumeric XSS), and Infrastructure Analysis (Misconfig Mapper).

## 2. System Topology

\`\`\`mermaid
graph TD
    User[Researcher] -->|Prompt/File| UI[Frontend (The Brain)]
    UI -->|JSON Plan| API[Orchestrator API]
    
    subgraph Execution Plane [Docker Swarm]
        API --> Redis[Redis Event Bus]
        Redis --> AgentA[Recon Agent]
        Redis --> AgentB[Vuln Scanner]
        Redis --> AgentC[Logic Probe]
        Redis --> AgentD[Web3 Auditor]
        Redis --> AgentE[Metis Code Review]
        Redis --> AgentF[JWT Forge]
        Redis --> AgentG[Cloud Mapper]
    end
    
    AgentE -->|Anomalies| DB
    AgentF -->|Forged Tokens| DB
\`\`\`

## 3. New Module Specifications

### A. Metis (AI Code Review Agent)
*   **Role**: Static Analysis & Anomaly Detection.
*   **Engine**: LLM-driven AST analysis.
*   **Focus**: Logic flaws, hardcoded secrets, insecure deserialization, race conditions.

### B. JWT Forge (Auth Auditor)
*   **Role**: Authentication Bypass.
*   **Vectors**: None Algo, Weak Secret (Brute-force), Key Injection (KID), Algorithm Confusion.

### C. JS-DOMestify (WAF Evasion)
*   **Role**: Client-side Exploitation.
*   **Tech**: Converts JS to non-alphanumeric symbols ([, ], (, ), !, +) to bypass strict filters.

### D. Misconfig Mapper
*   **Role**: Third-Party Risk Management.
*   **Targets**: S3 Buckets, Firebase Configs, Git Exposure, Unclaimed DNS.

---
`;

export const METIS_CODE_REVIEW_CODE = `
# MODULE: METIS - AI-POWERED CODE REVIEW AGENT
# Save as: agents/metis/reviewer.py

import os
import glob

class MetisReviewer:
    def __init__(self, api_key):
        self.api_key = api_key
        # In prod: use Gemini or OpenAI client
        
    def scan_directory(self, target_dir):
        print(f"[*] Metis: Scanning {target_dir} for security anomalies...")
        findings = []
        
        # 1. Identify interesting files
        files = glob.glob(f"{target_dir}/**/*.js", recursive=True) + \\
                glob.glob(f"{target_dir}/**/*.py", recursive=True) + \\
                glob.glob(f"{target_dir}/**/*.sol", recursive=True)

        for file_path in files:
            with open(file_path, 'r') as f:
                content = f.read()
                
            # 2. Chunk and Analyze
            if len(content) > 0:
                print(f"[-] Analyzing {file_path}...")
                analysis = self.analyze_code_chunk(content, file_path)
                if analysis:
                    findings.append(analysis)
        
        return findings

    def analyze_code_chunk(self, code, filename):
        prompt = f"""
        You are Metis, an expert Secure Code Reviewer.
        Review the following code file: {filename}
        
        Look for:
        1. Hardcoded Secrets (API Keys, JWT Secrets)
        2. Injection Vulnerabilities (SQLi, XSS, Command Inj)
        3. Logic Flaws (Race conditions, Improper Auth)
        4. Insecure Configuration (SAML, OAuth)
        
        Return JSON format.
        CODE:
        {code[:4000]} # Limit context
        """
        # Mock LLM Call
        # response = openai.ChatCompletion.create(...)
        return {"file": filename, "status": "Analyzed (Mock)"}

if __name__ == "__main__":
    metis = MetisReviewer(os.getenv("API_KEY"))
    # metis.scan_directory("./src")
`;

export const MISCONFIG_MAPPER_CODE = `
# MODULE: MISCONFIG MAPPER (3RD PARTY RISKS)
# Save as: agents/cloud/misconfig_mapper.py

import requests
import dns.resolver

class CloudMapper:
    def __init__(self, domain):
        self.domain = domain
        self.permutations = self.generate_permutations(domain)

    def generate_permutations(self, domain):
        base = domain.split('.')[0]
        words = ['dev', 'test', 'staging', 'prod', 'internal', 'backup', 's3', 'assets']
        return [f"{base}-{w}" for w in words] + [f"{base}{w}" for w in words]

    def check_s3(self):
        """
        Checks for open AWS S3 Buckets.
        """
        print("[*] Checking S3 Buckets...")
        for p in self.permutations:
            url = f"http://{p}.s3.amazonaws.com"
            try:
                r = requests.get(url, timeout=2)
                if r.status_code == 200:
                    print(f"[!] OPEN BUCKET: {url} - Listing Enabled")
                elif r.status_code == 403:
                    print(f"[+] FOUND BUCKET: {url} - Protected")
            except:
                pass

    def check_firebase(self):
        """
        Checks for open Firebase databases.
        """
        print("[*] Checking Firebase Configs...")
        for p in self.permutations:
            url = f"https://{p}.firebaseio.com/.json"
            try:
                r = requests.get(url, timeout=2)
                if r.status_code == 200:
                    print(f"[!] OPEN FIREBASE: {url}")
            except:
                pass

    def check_cors(self):
        """
        Checks for CORS misconfigurations (Reflection of Origin).
        """
        print("[*] Checking CORS...")
        headers = {'Origin': 'https://evil.com'}
        try:
            r = requests.get(f"https://{self.domain}", headers=headers, timeout=5)
            if 'Access-Control-Allow-Origin' in r.headers:
                val = r.headers['Access-Control-Allow-Origin']
                if val == 'https://evil.com' or val == '*':
                    print(f"[!] CORS MISCONFIG: {self.domain} allows {val}")
                    if r.headers.get('Access-Control-Allow-Credentials') == 'true':
                        print("    [CRITICAL] Credentials allowed!")
        except:
            pass

if __name__ == "__main__":
    mapper = CloudMapper("targetcompany")
    mapper.check_s3()
    mapper.check_cors()
`;

export const BUG_BOUNTY_SOL = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract BugBountyVault is ReentrancyGuard, Ownable {
    
    struct Bounty {
        uint256 id;
        address issuer;
        string name;
        uint256 rewardPool;
        bool isOpen;
        uint256 createdAt;
    }

    mapping(uint256 => Bounty) public bounties;
    uint256 public bountyCount;
    
    event BountyCreated(uint256 indexed id, address indexed issuer, string name, uint256 reward);
    event BountyFunded(uint256 indexed id, address indexed funder, uint256 amount);
    event PayoutExecuted(uint256 indexed id, address indexed hunter, uint256 amount);

    constructor() Ownable(msg.sender) {}

    function createBounty(string calldata _name) external payable nonReentrant {
        uint256 newId = bountyCount++;
        bounties[newId] = Bounty({
            id: newId,
            issuer: msg.sender,
            name: _name,
            rewardPool: msg.value,
            isOpen: true,
            createdAt: block.timestamp
        });
        emit BountyCreated(newId, msg.sender, _name, msg.value);
    }

    function fundBounty(uint256 _id) external payable nonReentrant {
        require(bounties[_id].isOpen, "Bounty is closed");
        bounties[_id].rewardPool += msg.value;
        emit BountyFunded(_id, msg.sender, msg.value);
    }

    function payout(uint256 _id, address _hunter, uint256 _amount) external nonReentrant {
        Bounty storage b = bounties[_id];
        require(msg.sender == b.issuer || msg.sender == owner(), "Unauthorized");
        require(b.rewardPool >= _amount, "Insufficient Funds");
        b.rewardPool -= _amount;
        (bool success, ) = payable(_hunter).call{value: _amount}("");
        require(success, "Transfer failed");
        emit PayoutExecuted(_id, _hunter, _amount);
    }
}`;

export const FOUNDRY_POC_CODE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;
import "forge-std/Test.sol";

interface ITarget {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}

contract ExploitTest is Test {
    ITarget public target;
    address public attacker = address(0xBAD);

    function setUp() public {
        vm.createSelectFork("https://eth-mainnet.alchemyapi.io/v2/YOUR_KEY");
        target = ITarget(0xTargetAddressHere);
        vm.label(address(target), "TARGET_PROTOCOL");
        vm.label(attacker, "ATTACKER");
        vm.deal(attacker, 100 ether);
    }

    function testExploitLogic() public {
        vm.startPrank(attacker);
        // Exploit Logic
        vm.stopPrank();
    }
}`;

export const FOUNDRY_HARNESS_BLUEPRINT = `# MODULE H: MAINNET FORKING HARNESS (FOUNDRY)
import subprocess
class FoundryHarness:
    def __init__(self, target, rpc):
        self.target = target
        self.rpc = rpc
    def run_simulation(self):
        return "Simulating..."
`;

export const SMART_CONTRACT_SCANNER_CODE = `
# MODULE 1: SMART CONTRACT AUDITOR
# Save as: web3_auditor.py
import subprocess
import json
class ContractAuditor:
    def __init__(self, target):
        self.target = target
    def run_slither(self):
        return []
`;

export const THREAT_MODEL_AGENT_CODE = `
# PILLAR 1: ADVERSARIAL THREAT MODELER
import json
class AdversarialModeler:
    def __init__(self, context):
        self.context = context
`;

export const MEV_DETECTOR_CODE = `
# MODULE M: MEV SNIPER
import asyncio
class AsyncMEVSniper:
    def __init__(self):
        pass
`;

export const RISK_ASSESSMENT_CODE = `
# MODULE R: RISK CALCULATOR
class RiskAssessor:
    def calculate(self):
        pass
`;

export const SCOPE_GUARDIAN_CODE = `
# MODULE T: SCOPE GUARDIAN
import re
class ScopeManager:
    def is_target_allowed(self, target):
        return True
`;

export const TRIAGE_ENGINE_CODE = `
# MODULE: TRIAGE ENGINE
class IntelligenceTriage:
    def analyze(self):
        pass
`;

export const BUSINESS_LOGIC_CODE = `
# MODULE Z: LOGIC ANALYZER
class LogicAnalyzer:
    def analyze(self):
        pass
`;

export const RECON_MASTER_CODE = `
# MODULE A: RECON MASTER
class ReconMaster:
    def run(self):
        pass
`;

export const ACTIVE_PROBE_CODE = `
# MODULE B: ACTIVE PROBE
class ActiveProbe:
    def run(self):
        pass
`;

export const VULN_SCANNER_CODE = `
# MODULE C: VULN SCANNER
class VulnScanner:
    def run(self):
        pass
`;

export const API_AUDITOR_CODE = `
# MODULE D: API AUDITOR
class ApiAuditor:
    def run(self):
        pass
`;

export const POC_BUILDER_CODE = `
# MODULE E: POC BUILDER
class PoCBuilder:
    def generate(self):
        pass
`;

export const CHAIN_RUNNER_CODE = `
# MODULE F: CHAIN RUNNER
class TaskChain:
    def run(self):
        pass
`;

export const SANDBOX_BLUEPRINT_CODE = `
# DETONATION CHAMBER
# Dockerfile and Driver
`;

export const C2_IMPLANT_CODE = `
# MODULE X: SHADOW BEACON
# Save as: shadow_agent.py
import asyncio
`;

export const DNS_EXFIL_CODE = `
# MODULE Y: DNS TUNNEL
import base64
`;

export const PERSISTENCE_CODE = `
# MODULE P: LINUX PERSISTENCE
import os
`;

export const TOKEN_LOGIC_BLUEPRINT = `
# MODULE L: TOKEN LOGIC
import json
`;

export const DOCKER_COMPOSE_SOURCE = `version: '3.8'
services:
  redis:
    image: redis:7-alpine
  postgres:
    image: postgres:15-alpine
  orchestrator:
    build: ./orchestrator
    environment:
      - REDIS_URL=redis://redis:6379/0
      - API_KEY=\${API_KEY}
`;

export const ENV_TEMPLATE = `# CONFIG
API_KEY=
VITE_UNIBLOCK_API_KEY=
`;

export const SETUP_SCRIPT = `#!/bin/bash
mkdir -p orchestrator agents/recon
python3 -m venv venv
docker-compose up -d
`;

export const LOCAL_README_CONTENT = `# GREYHAT OS MANUAL
1. Install Docker
2. Run ./setup.sh
3. Access Dashboard at localhost:5173
`;
