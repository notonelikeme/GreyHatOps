
// Hardcoded Address - In production, this comes from environment variables
export const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3"; 

// Desired Network (e.g., Localhost Hardhat or Sepolia)
export const TARGET_CHAIN_ID = '0x7a69'; // 31337 in hex (Hardhat Localhost)
export const TARGET_NETWORK_NAME = 'Hardhat Localhost';

// ABI extracted from compilation artifacts (Optimized Map-based storage)
export const CONTRACT_ABI = [
  "function bountyCount() view returns (uint256)",
  "function bounties(uint256) view returns (uint256 id, address issuer, string name, uint256 rewardPool, bool isOpen, uint256 createdAt)",
  "function createBounty(string calldata _name) external payable",
  "function fundBounty(uint256 _id) external payable",
  "function payout(uint256 _id, address _hunter, uint256 _amount) external",
  "event BountyCreated(uint256 indexed id, address indexed issuer, string name, uint256 reward)",
  "event BountyFunded(uint256 indexed id, address indexed funder, uint256 amount)",
  "event PayoutExecuted(uint256 indexed id, address indexed hunter, uint256 amount)"
];
