
import { OnChainData } from "../types";

/**
 * Uniblock Unified API Service
 * Documentation reference: https://docs.uniblock.dev/
 */
export const uniblockService = {
    getApiKey(): string | undefined {
        return process.env.VITE_UNIBLOCK_API_KEY;
    },

    /**
     * Generic fetcher for Uniblock endpoints.
     */
    async fetchUniblock(endpoint: string, method: 'GET' | 'POST' = 'GET', body?: any) {
        const apiKey = this.getApiKey();
        if (!apiKey) throw new Error("VITE_UNIBLOCK_API_KEY is not configured.");

        // Uniblock uses specific chain IDs (1 = Eth Mainnet, 137 = Polygon)
        const chainId = 1; 
        const baseUrl = `https://api.uniblock.dev/v1/${chainId}`;

        try {
            const response = await fetch(`${baseUrl}${endpoint}`, {
                method,
                headers: {
                    'accept': 'application/json',
                    'content-type': 'application/json',
                    'x-api-key': apiKey
                },
                body: body ? JSON.stringify(body) : undefined
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Uniblock API Error ${response.status}: ${errText}`);
            }

            return await response.json();
        } catch (e) {
            console.error("Uniblock Service Error:", e);
            throw e;
        }
    },

    /**
     * Gets basic account balance and status.
     */
    async getAddressBalance(address: string): Promise<string> {
        try {
            const data = await this.fetchUniblock(`/address/${address}/balance`);
            if (data?.balance) return (parseInt(data.balance) / 1e18).toFixed(4);
            return "0.0000";
        } catch (e) {
            return "0.0000"; // Fallback
        }
    },

    /**
     * Orchestrates multiple calls to build a full OnChainData object.
     */
    async analyzeAddress(address: string): Promise<OnChainData> {
        if (!this.getApiKey()) {
            throw new Error("Uniblock API Key missing. Please check settings.");
        }

        let balanceEth = "0.0000";
        let txCount = 0;
        let gasPrice = "0";

        try {
            // 1. Get Balance (Native ETH)
            const rpcPayload = {
                "jsonrpc": "2.0",
                "method": "eth_getBalance",
                "params": [address, "latest"],
                "id": 1
            };
            const rpcResponse = await this.fetchUniblock(``, 'POST', rpcPayload);
            if (rpcResponse?.result) {
                const wei = parseInt(rpcResponse.result, 16);
                balanceEth = (wei / 1e18).toFixed(4);
            }

            // 2. Get Tx Count
            const countPayload = {
                "jsonrpc": "2.0",
                "method": "eth_getTransactionCount",
                "params": [address, "latest"],
                "id": 2
            };
            const countResponse = await this.fetchUniblock(``, 'POST', countPayload);
            if (countResponse?.result) {
                txCount = parseInt(countResponse.result, 16);
            }

            // 3. Get Current Gas Price (Network Context)
            const gasPayload = {
                "jsonrpc": "2.0",
                "method": "eth_gasPrice",
                "params": [],
                "id": 3
            };
            const gasResponse = await this.fetchUniblock(``, 'POST', gasPayload);
            if (gasResponse?.result) {
                gasPrice = parseInt(gasResponse.result, 16).toString();
            }

        } catch (e) {
            console.error("Uniblock RPC failed", e);
            throw e; // Rethrow to avoid silent failure/bad data
        }

        return {
            balance: balanceEth,
            txCount: txCount,
            gasPrice: gasPrice,
            isContract: true, 
            lastActiveBlock: 0
        };
    }
};
