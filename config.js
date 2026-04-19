// Blockstar Dashboard Configuration
const CONFIG = {
    // API Configuration - pointing to Fly.io backend
    API_BASE_URL: 'https://blockstar-api.fly.dev',
    
    // NFT Contract
    NFT_CONTRACT: '0x...', // UPDATE AFTER DEPLOYMENT
    NFT_PRICE_USD: 100,
    USDC_CONTRACT: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // Base USDC
    
    // Network
    CHAIN_ID: 8453, // Base mainnet
    RPC_URL: 'https://mainnet.base.org',
    
    // x402 Payment
    X402_RECEIVER: '0x...', // Your treasury wallet
    
    // Agents
    AGENTS: [
        { id: 1, name: 'Alpha Bot', emoji: '🤖', type: 'High Frequency', minReward: 0.5, maxReward: 5 },
        { id: 2, name: 'Beta Mind', emoji: '🧠', type: 'Neural Net', minReward: 1, maxReward: 8 },
        { id: 3, name: 'Gamma Scout', emoji: '🔭', type: 'Explorer', minReward: 0.25, maxReward: 3 },
        { id: 4, name: 'Delta Core', emoji: '⚡', type: 'Power Node', minReward: 2, maxReward: 12 },
        { id: 5, name: 'Epsilon Flow', emoji: '🌊', type: 'Liquidity', minReward: 0.75, maxReward: 6 },
        { id: 6, name: 'Zeta Shield', emoji: '🛡️', type: 'Security', minReward: 1.5, maxReward: 10 },
        { id: 7, name: 'Eta Spark', emoji: '✨', type: 'Creative', minReward: 0.1, maxReward: 15 },
        { id: 8, name: 'Theta Link', emoji: '🔗', type: 'Connector', minReward: 0.5, maxReward: 4 },
    ]
};

// Make it globally available
window.CONFIG = CONFIG;
