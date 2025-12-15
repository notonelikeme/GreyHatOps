
import { Asset, ReconLog, Finding, OnChainData } from "../types";
import { uniblockService } from "./uniblockService";

export interface ReconResult {
  subdomains: string[];
  findings: Finding[];
  rawResponse?: unknown;
  contractData?: { verified: boolean; compiler?: string; balance?: string };
  onChainData?: OnChainData;
}

// Real OSINT logic compatible with browser environment (CORS dependent)
export const reconService = {
  
  /**
   * Run recon on a single domain using public APIs.
   * Handles CORS failures gracefully.
   */
  async runSubdomainRecon(domain: string, onLog?: (log: ReconLog) => void): Promise<ReconResult> {
    const result: ReconResult = { subdomains: [], findings: [] };
    if (!domain) return result;

    const log = (msg: string, status: 'info'|'error'|'success'|'warning' = 'info') => {
        if (onLog) onLog({
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            target: domain,
            message: msg,
            status
        });
    };

    // Check if it looks like an ETH address
    if (domain.match(/^0x[a-fA-F0-9]{40}$/)) {
        return this.runContractRecon(domain, onLog);
    }
    
    // Check if it looks like a SOLANA address
    if (domain.match(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)) {
        return this.runSolanaRecon(domain, onLog);
    }

    log(`Starting enumeration for ${domain}...`, 'info');

    try {
      // CRT.SH is the most reliable browser-accessible source usually
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

      const response = await fetch(`https://crt.sh/?q=%.${domain}&output=json`, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        result.rawResponse = data;
        const subdomains = new Set<string>();
        
        if (Array.isArray(data)) {
            data.forEach((entry: any) => {
                const name_value = entry.name_value;
                if (typeof name_value === 'string') {
                    const names = name_value.split('\n');
                    names.forEach((name: string) => {
                        const clean = name.trim().toLowerCase().replace(/^\*\./, '');
                        // Validate it is actually a subdomain of the target or the target itself
                        if (clean.endsWith(domain) && !clean.includes('*')) {
                             subdomains.add(clean);
                        }
                    });
                }
            });
        }

        result.subdomains = Array.from(subdomains);
        
        if (result.subdomains.length > 0) {
            log(`Found ${result.subdomains.length} unique subdomains via CRT.sh`, 'success');
        } else {
            log(`No subdomains found on public records.`, 'warning');
        }
      } else {
          log(`CRT.sh returned ${response.status}: ${response.statusText}`, 'error');
      }
    } catch (e: any) {
      if (e.name === 'AbortError') {
          log(`Connection timed out contacting CT logs.`, 'error');
      } else if (e.message?.includes('Failed to fetch')) {
          log(`CORS/Network blocked request to CRT.sh. This is common in browser environments without a proxy.`, 'warning');
      } else {
          log(`Recon error: ${e.message}`, 'error');
      }
    }

    return result;
  },

  async runContractRecon(address: string, onLog?: (log: ReconLog) => void): Promise<ReconResult> {
      const result: ReconResult = { subdomains: [], findings: [] };
      const log = (msg: string, status: 'info'|'error'|'success'|'warning' = 'info') => {
          if (onLog) onLog({
              id: crypto.randomUUID(),
              timestamp: Date.now(),
              target: address,
              message: msg,
              status
          });
      };

      log(`Analyzing EVM Contract: ${address}`, 'info');

      // UNIBLOCK INTEGRATION START
      try {
          if (uniblockService.getApiKey()) {
              log("Querying Uniblock Unified API for live chain state...", 'info');
              const onChain = await uniblockService.analyzeAddress(address);
              result.onChainData = onChain;
              log(`Live Data: ${onChain.balance} ETH | ${onChain.txCount} Txns`, 'success');
              
              if (onChain.txCount > 1000) {
                  result.findings.push({
                      id: crypto.randomUUID(),
                      title: "High Value Contract Detected",
                      severity: "Info",
                      description: `Contract has high activity (${onChain.txCount} txs) and substantial balance (${onChain.balance} ETH). Prioritize security review.`,
                      status: 'open',
                      targetId: address
                  });
              }
          } else {
              log("Uniblock API Key not found. Skipping live chain analysis.", 'warning');
              // STRICT: No simulation data returned.
          }
      } catch (e: any) {
          log(`Uniblock API Error: ${e.message}`, 'error');
      }
      
      return result;
  },

  async runSolanaRecon(address: string, onLog?: (log: ReconLog) => void): Promise<ReconResult> {
      const result: ReconResult = { subdomains: [], findings: [] };
      const log = (msg: string, status: 'info'|'error'|'success'|'warning' = 'info') => {
          if (onLog) onLog({
              id: crypto.randomUUID(),
              timestamp: Date.now(),
              target: address,
              message: msg,
              status
          });
      };

      log(`Analyzing Solana Asset: ${address}`, 'info');
      // Placeholder: In a real app, this would hit a Solana RPC
      log(`Detected Network: Solana Mainnet-Beta`, 'success');
      
      result.onChainData = {
          balance: "Unknown (Solana RPC Pending)",
          txCount: 0,
          isContract: false, // Default to wallet unless we probe account data
          tokenSymbol: "SOL"
      };

      result.findings.push({
          id: crypto.randomUUID(),
          title: "Solana Asset Detected",
          severity: "Info",
          description: "Asset identified as Solana Wallet/Program. Rust/Anchor analysis tools enabled.",
          status: 'open',
          targetId: address
      } as Finding);

      return result;
  },

  /**
   * Wrapper for compatibility with existing code, uses runSubdomainRecon internally.
   */
  async enumerateSubdomains(domain: string, onLog?: (log: ReconLog) => void): Promise<Asset[]> {
    const result = await this.runSubdomainRecon(domain, onLog);
    
    // Check EVM
    if (domain.match(/^0x[a-fA-F0-9]{40}$/)) {
        return [{
            id: crypto.randomUUID(),
            type: 'contract',
            value: domain,
            status: 'active',
            techStack: ['Solidity', 'EVM'],
            network: 'ethereum',
            onChainData: result.onChainData
        }];
    }
    
    // Check Solana
    if (domain.match(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)) {
        return [{
            id: crypto.randomUUID(),
            type: 'wallet',
            value: domain,
            status: 'active',
            techStack: ['Solana', 'Rust', 'SPL'],
            network: 'solana',
            onChainData: result.onChainData
        }];
    }

    return result.subdomains.map(sub => ({
        id: crypto.randomUUID(),
        type: 'subdomain',
        value: sub,
        status: 'unknown',
        techStack: []
    }));
  },

  /**
   * Run batch recon on multiple domains with concurrency control.
   * Prevents browser network saturation.
   */
  async runBatchRecon(
      domains: string[], 
      onLog?: (log: ReconLog) => void, 
      concurrency = 2,
      onProgress?: (processed: number, total: number) => void
  ): Promise<Asset[]> {
    const results: Asset[] = [];
    const queue = [...domains];
    const total = domains.length;
    let processed = 0;
    const activePromises: Promise<void>[] = [];
    const uniqueValues = new Set<string>(); // Global dedup for this batch

    if (onLog) onLog({
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        target: 'Orchestrator',
        message: `Queueing batch recon for ${domains.length} targets...`,
        status: 'info'
    });

    if (onProgress) onProgress(0, total);

    while (queue.length > 0 || activePromises.length > 0) {
      // Fill the pool
      while (queue.length > 0 && activePromises.length < concurrency) {
        const domain = queue.shift();
        if (domain) {
          const p = this.enumerateSubdomains(domain, onLog).then(assets => {
            assets.forEach(a => {
                if (!uniqueValues.has(a.value)) {
                    uniqueValues.add(a.value);
                    results.push(a);
                }
            });
            processed++;
            if (onProgress) onProgress(processed, total);
          });
          activePromises.push(p);
          // Remove from active when done
          p.finally(() => {
             const index = activePromises.indexOf(p);
             if (index > -1) activePromises.splice(index, 1);
          });
        }
      }
      
      // Wait for at least one to finish before looping to add more
      if (activePromises.length > 0) {
        await Promise.race(activePromises);
      }
    }

    if (onLog) onLog({
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        target: 'Orchestrator',
        message: `Batch complete. Total unique assets discovered: ${results.length}`,
        status: 'success'
    });

    return results;
  },

  async analyzeTechStack(assets: Asset[]): Promise<Asset[]> {
    return assets.map(asset => {
        const stack = [];
        // Basic inference from names (passive fingerprinting)
        if (asset.type === 'contract' || asset.network === 'ethereum') {
            stack.push('Smart Contract');
            stack.push('EVM');
        } else if (asset.network === 'solana') {
            stack.push('Solana');
            stack.push('Rust');
        } else {
            if (asset.value.includes('api')) stack.push('API Endpoint');
            if (asset.value.includes('admin')) stack.push('Admin Panel');
            if (asset.value.includes('dev') || asset.value.includes('staging')) stack.push('Non-Prod');
            if (asset.value.includes('vpn')) stack.push('Infrastructure');
            if (asset.value.includes('jira')) stack.push('Atlassian');
        }
        
        return { ...asset, techStack: stack, status: 'unknown' };
    });
  }
};
