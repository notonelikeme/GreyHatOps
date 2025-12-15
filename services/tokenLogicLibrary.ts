
export interface TokenStandard {
    name: string;
    type: 'ERC20' | 'ERC721' | 'ERC1155' | 'ERC4626' | 'AMM' | 'Lending';
    invariants: string[];
    risks: {
        name: string;
        severity: 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';
        description: string;
        checkLogic: string;
    }[];
}

export const TOKEN_LOGIC_LIBRARY: Record<string, TokenStandard> = {
    "ERC20": {
        name: "Fungible Token Standard",
        type: 'ERC20',
        invariants: [
            "totalSupply() == sum(all_balances)",
            "balanceOf(user) <= totalSupply()",
            "transfer(sender, recipient, amount) must decrease sender balance by amount",
            "transfer(sender, recipient, amount) must increase recipient balance by amount (unless fee-on-transfer)"
        ],
        risks: [
            {
                name: "Fee-on-Transfer Incompatibility",
                severity: "High",
                description: "Tokens that burn or take a fee on transfer will break protocols expecting `amount` sent to equal `amount` received (e.g., Uniswap V2 pairs sync).",
                checkLogic: "Measure balance change of recipient vs input amount."
            },
            {
                name: "Reentrancy via Hooks",
                severity: "Critical",
                description: "Tokens (like ERC777 or custom implementations) calling `onTokenTransfer` can allow reentrancy into the calling contract.",
                checkLogic: "Check for external calls to sender/recipient before state updates."
            },
            {
                name: "Unlimited Allowance Race Condition",
                severity: "Medium",
                description: "Front-running an `approve` call to spend the old allowance before the new one is set.",
                checkLogic: "Check if approve(0) is required before changing allowance."
            }
        ]
    },
    "ERC4626": {
        name: "Tokenized Vault Standard",
        type: 'ERC4626',
        invariants: [
            "convertToAssets(convertToShares(assets)) == assets (approx)",
            "totalAssets() must be trackable on-chain",
            "deposit() must mint shares >= 0"
        ],
        risks: [
            {
                name: "Inflation Attack (First Depositor)",
                severity: "Critical",
                description: "Attacker deposits 1 wei, then donates assets directly to vault to inflate share price, causing subsequent user deposits to round down to zero shares.",
                checkLogic: "Check if internal balance accounting handles direct transfers (donations) or if initial dead shares are minted."
            },
            {
                name: "Rounding Direction Error",
                severity: "High",
                description: "Vaults must round DOWN on asset withdrawals and round UP on share minting (in favor of the protocol).",
                checkLogic: "Verify rounding direction in convertToShares and convertToAssets."
            }
        ]
    },
    "AMM_PAIR": {
        name: "Constant Product AMM (Uniswap V2 Style)",
        type: 'AMM',
        invariants: [
            "K (reserve0 * reserve1) must check >= K_last (after swap)",
            "Balances must match reserves (call sync() if not)",
            "Minimum liquidity (MINIMUM_LIQUIDITY) locked permanently"
        ],
        risks: [
            {
                name: "K-Value Manipulation",
                severity: "Critical",
                description: "Manipulation of reserves via flash loans before a sync/skim operation.",
                checkLogic: "Simulate massive swap and check if K invariant holds."
            },
            {
                name: "Skim/Sync Public Access",
                severity: "Low",
                description: "Public calling of sync() can be used to game oracles relying on spot price.",
                checkLogic: "Check access controls on sync() functions."
            }
        ]
    },
    "ERC721": {
        name: "Non-Fungible Token Standard",
        type: 'ERC721',
        invariants: [
            "ownerOf(tokenId) must be unique",
            "balanceOf(user) == count(tokens owned by user)",
            "tokenURI must point to valid metadata"
        ],
        risks: [
            {
                name: "Reentrancy (safeTransferFrom)",
                severity: "High",
                description: "The `safeTransferFrom` function triggers `onERC721Received` on the recipient, handing over control flow.",
                checkLogic: "Check for state changes AFTER the safeTransferFrom call."
            },
            {
                name: "Metadata Spoofing",
                severity: "Medium",
                description: "Centralized or mutable metadata URIs allowing rug pulls of NFT assets.",
                checkLogic: "Check if baseURI is immutable or controllable by admin."
            }
        ]
    }
};
