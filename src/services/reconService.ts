
import { Asset, ReconLog, Finding, OnChainData } from "../types";
import { uniblockService } from "./uniblockService";
import { getEnv } from "../utils/env";

export interface ReconResult {
  subdomains: string[];
  findings: Finding[];
  rawResponse?: unknown;
  contractData?: { verified: boolean; compiler?: string; balance?: string };
  onChainData?: OnChainData;
}

const ETH_RPC = getEnv("ETH_RPC_URL") || "https://mainnet.infura.io/v3/dd1af500808440899e9dff2f81fef10b";

export const reconService = {
  
  async runSubdomainRecon(domain: string, onLog?: (log: ReconLog) => void): Promise<ReconResult> {
    const result: ReconResult = { subdomains: [], findings: [] };
    if (!domain) return result;

    const log = (msg: string, status: 'info'|'error'|'success'|'warning' = 'info') => {
        if (onLog) onLog({ id: crypto.randomUUID(), timestamp: Date.now(), target: domain, message: msg, status });
    };

    if (domain.match(/^0x[a-fA-F0-9]{40}$/)) return this.runContractRecon(domain, onLog);
    if (domain.match(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)) {
        log(`Solana address detected: ${domain}.`, 'info');
        return result; 
    }

    log(`Starting enumeration for ${domain}...`, 'info');

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); 
      const response = await fetch(`https://crt.sh/?q=%.${domain}&output=json`, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const subdomains = new Set<string>();
        if (Array.isArray(data)) {
            data.forEach((entry: any) => {
                const name_value = entry.name_value;
                if (typeof name_value === 'string') {
                    const names = name_value.split('\n');
                    names.forEach((name: string) => {
                        const clean = name.trim().toLowerCase().replace(/^\*\./, '');
                        if (clean.endsWith(domain) && !clean.includes('*')) subdomains.add(clean);
                    });
                }
            });
        }
        result.subdomains = Array.from(subdomains);
        log(`Found ${result.subdomains.length} unique subdomains`, 'success');
      }
    } catch (e: any) {
        log(`Recon error: ${e.message}`, 'error');
    }
    return result;
  },

  async runContractRecon(address: string, onLog?: (log: ReconLog) => void): Promise<ReconResult> {
      const result: ReconResult = { subdomains: [], findings: [] };
      const log = (msg: string, status: 'info'|'error'|'success'|'warning' = 'info') => {
          if (onLog) onLog({ id: crypto.randomUUID(), timestamp: Date.now(), target: address, message: msg, status });
      };

      log(`Analyzing EVM Contract: ${address}`, 'info');

      try {
          if (uniblockService.getApiKey()) {
              log("Querying Uniblock Unified API...", 'info');
              const onChain = await uniblockService.analyzeAddress(address);
              result.onChainData = onChain;
              log(`Live Data: ${onChain.balance} ETH | ${onChain.txCount} Txns`, 'success');
          }
      } catch (e: any) {
          log(`Uniblock API Error: ${e.message}`, 'error');
      }
      return result;
  },

  async enumerateSubdomains(domain: string, onLog?: (log: ReconLog) => void): Promise<Asset[]> {
    const result = await this.runSubdomainRecon(domain, onLog);
    if (domain.match(/^0x[a-fA-F0-9]{40}$/)) {
        return [{ id: crypto.randomUUID(), type: 'contract', value: domain, status: 'active', techStack: ['Solidity', 'EVM'], network: 'ethereum', onChainData: result.onChainData }];
    }
    return result.subdomains.map(sub => ({ id: crypto.randomUUID(), type: 'subdomain', value: sub, status: 'unknown', techStack: [] }));
  },

  async runBatchRecon(domains: string[], onLog?: (log: ReconLog) => void, concurrency = 2, onProgress?: (processed: number, total: number) => void): Promise<Asset[]> {
    const results: Asset[] = [];
    const queue = [...domains];
    const total = domains.length;
    let processed = 0;
    const activePromises: Promise<void>[] = [];
    const uniqueValues = new Set<string>(); 

    if (onProgress) onProgress(0, total);

    while (queue.length > 0 || activePromises.length > 0) {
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
          p.finally(() => {
             const index = activePromises.indexOf(p);
             if (index > -1) activePromises.splice(index, 1);
          });
        }
      }
      if (activePromises.length > 0) await Promise.race(activePromises);
    }
    return results;
  },

  async analyzeTechStack(assets: Asset[]): Promise<Asset[]> {
    return assets.map(asset => {
        const stack = [];
        if (asset.type === 'contract') stack.push('EVM');
        else if (asset.value.includes('api')) stack.push('API');
        return { ...asset, techStack: stack };
    });
  }
};
