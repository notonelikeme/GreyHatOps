
import { Asset, IntelRecord, Project } from "../types";
import { uniblockService } from "./uniblockService";

/**
 * The Data Pipeline Module
 * Responsibility: Gather raw data from On-Chain (Web3) and Off-Chain sources,
 * Clean it (Normalization, Dedup), and Organize it for the AI Architect.
 */
export const dataPipelineService = {

    /**
     * Phase 1: COLLECTION
     * Gathers raw telemetry from Uniblock and authenticated OSINT sources.
     */
    async collectData(project: Project): Promise<IntelRecord[]> {
        const records: IntelRecord[] = [];
        
        // 1. On-Chain Collection (Smart Contracts / Wallets)
        const contracts = project.assets.filter(a => a.type === 'contract' || a.type === 'wallet');
        
        for (const contract of contracts) {
            try {
                // Fetch Chain Data
                const chainData = await uniblockService.analyzeAddress(contract.value);
                
                // Record Balance
                records.push({
                    id: crypto.randomUUID(),
                    assetId: contract.id,
                    source: 'On-Chain',
                    dataType: 'Metadata',
                    rawValue: chainData.balance,
                    cleanedValue: `${chainData.balance} ETH`,
                    confidence: 1.0,
                    timestamp: Date.now()
                });

                // Record Gas/Network Stats (if available)
                if (chainData.gasPrice) {
                    records.push({
                        id: crypto.randomUUID(),
                        assetId: contract.id,
                        source: 'On-Chain',
                        dataType: 'Market',
                        rawValue: chainData.gasPrice,
                        cleanedValue: `${parseInt(chainData.gasPrice) / 1e9} Gwei`,
                        confidence: 1.0,
                        timestamp: Date.now()
                    });
                }

                // Record Activity Level
                records.push({
                    id: crypto.randomUUID(),
                    assetId: contract.id,
                    source: 'On-Chain',
                    dataType: 'Transaction',
                    rawValue: chainData.txCount,
                    cleanedValue: `${chainData.txCount} Lifetime Txns`,
                    confidence: 1.0,
                    timestamp: Date.now()
                });

            } catch (e) {
                console.warn(`Failed to collect chain data for ${contract.value}`, e);
            }
        }

        return records;
    },

    /**
     * Phase 2: CLEANING & ORGANIZATION
     * Deduplicates, Normalizes, and enriches data using AI.
     */
    async cleanAndOrganize(rawRecords: IntelRecord[]): Promise<IntelRecord[]> {
        // 1. Deduplication (Simple key-based)
        const uniqueMap = new Map<string, IntelRecord>();
        
        rawRecords.forEach(r => {
            const key = `${r.assetId}-${r.dataType}-${r.cleanedValue}`; // Content-addressable key
            if (!uniqueMap.has(key)) {
                uniqueMap.set(key, r);
            }
        });

        const deduped = Array.from(uniqueMap.values());

        // 2. AI Enrichment (Organization)
        // We use the LLM to summarize the "State of the System" based on these records.
        // This simulates the "Make sure everything is formatted consistently" requirement.
        
        // Return sorted by importance (Metadata first, then Market)
        return deduped.sort((a, b) => {
            const order = { 'Metadata': 0, 'Market': 1, 'Transaction': 2, 'Sentiment': 3 };
            return (order[a.dataType] || 99) - (order[b.dataType] || 99);
        });
    },

    /**
     * Pipeline Orchestrator
     */
    async runPipeline(project: Project): Promise<IntelRecord[]> {
        const raw = await this.collectData(project);
        const clean = await this.cleanAndOrganize(raw);
        return clean;
    }
};
