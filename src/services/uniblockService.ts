
import { OnChainData } from "../types";
import { getEnv } from "../utils/env";

export const uniblockService = {
    getApiKey(): string | undefined {
        return getEnv("VITE_UNIBLOCK_API_KEY");
    },

    async fetchUniblock(endpoint: string, method: 'GET' | 'POST' = 'GET', body?: any) {
        const apiKey = this.getApiKey();
        if (!apiKey) throw new Error("VITE_UNIBLOCK_API_KEY is not configured.");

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

            if (!response.ok) throw new Error(`Uniblock API Error ${response.status}`);
            return await response.json();
        } catch (e) {
            console.error("Uniblock Service Error:", e);
            throw e;
        }
    },

    async getAddressBalance(address: string): Promise<string> {
        try {
            const data = await this.fetchUniblock(`/address/${address}/balance`);
            if (data?.balance) return (parseInt(data.balance) / 1e18).toFixed(4);
            return "0.0000";
        } catch (e) { return "0.0000"; }
    },

    async analyzeAddress(address: string): Promise<OnChainData> {
        if (!this.getApiKey()) throw new Error("Uniblock API Key missing.");

        let balanceEth = "0.0000";
        let txCount = 0;
        let gasPrice = "0";

        try {
            const rpcPayload = (method: string, params: any[] = []) => ({
                "jsonrpc": "2.0", "method": method, "params": params, "id": 1
            });

            const rpcRes = await this.fetchUniblock(``, 'POST', rpcPayload("eth_getBalance", [address, "latest"]));
            if (rpcRes?.result) balanceEth = (parseInt(rpcRes.result, 16) / 1e18).toFixed(4);

            const countRes = await this.fetchUniblock(``, 'POST', rpcPayload("eth_getTransactionCount", [address, "latest"]));
            if (countRes?.result) txCount = parseInt(countRes.result, 16);

            const gasRes = await this.fetchUniblock(``, 'POST', rpcPayload("eth_gasPrice", []));
            if (gasRes?.result) gasPrice = parseInt(gasRes.result, 16).toString();

        } catch (e) {
            console.error("Uniblock RPC failed", e);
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
