
/**
 * Service for extracting structured targets from raw text blobs (e.g. Bug Bounty scope tables).
 */
export const scopeService = {
  /**
   * Extracts domains, wildcards, IPs, CIDRs, and Blockchain Addresses from a raw text string.
   * Handles multiline input, bullets, and standard separators.
   */
  parseScopeText(input: string): string[] {
    if (!input) return [];

    const targets = new Set<string>();

    // 1. Domains (including wildcards like *.example.com)
    const domainRegex = /(?:\*\.)?[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z]{2,})+/g;
    
    // 2. IPv4 / CIDR
    const ipRegex = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(?:\/\d{1,2})?\b/g;

    // 3. EVM Addresses (0x...)
    const evmRegex = /0x[a-fA-F0-9]{40}/g;

    // 4. Solana Addresses (Base58, 32-44 chars)
    const solanaRegex = /[1-9A-HJ-NP-Za-km-z]{32,44}/g;

    // Process input
    const domains = input.match(domainRegex) || [];
    const ips = input.match(ipRegex) || [];
    const evm = input.match(evmRegex) || [];
    const solana = input.match(solanaRegex) || [];
    
    [...domains, ...ips, ...evm, ...solana].forEach(t => {
        // Clean trailing punctuation often found in sentences (e.g. "target.com.")
        const clean = t.replace(/[.,;:]$/, '');
        
        // Basic noise filtering
        if (!this.isNoise(clean)) {
            // Additional check for Solana to avoid false positive random strings
            if (clean.match(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)) {
                // Verify it doesn't look like a standard word
                if (!clean.includes(' ') && clean.length >= 32) targets.add(clean);
            } else {
                targets.add(clean.toLowerCase());
            }
        }
    });

    return Array.from(targets);
  },

  isNoise(target: string): boolean {
      const noisyExtensions = ['png', 'jpg', 'jpeg', 'gif', 'css', 'js', 'json', 'svg', 'woff', 'ttf', 'eot', 'md', 'txt'];
      const parts = target.split('.');
      const ext = parts[parts.length - 1];
      
      // Filter images/assets
      if (noisyExtensions.includes(ext)) return true;
      
      // Filter obvious false positives
      if (target.length < 3) return true;
      
      return false;
  }
};
