// blockstar.fun - Bricks NFT Access Pass & Agent Marketplace
// Uses CONFIG from config.js

// ==================== STATE ====================
const state = {
    provider: null,
    signer: null,
    account: null,
    hasNFT: false,
    userBalance: 0,
    selectedAgent: null,
    lastExtractTime: null,
    canExtract: true,
    nftsOwned: [],
    extractsToday: []
};

// ==================== CONTRACT ABIs ====================
const NFT_ABI = [
    "function balanceOf(address owner) view returns (uint256)",
    "function hasAccess(address user) view returns (bool)",
    "function getTokensByOwner(address owner) view returns (uint256[])",
    "function currentTokenId() view returns (uint256)",
    "function mint() returns (uint256)",
    "function mintMultiple(uint256 quantity)"
];

const USDC_ABI = [
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
    "function balanceOf(address account) view returns (uint256)",
    "function decimals() view returns (uint8)"
];

// ==================== DOM ELEMENTS ====================
const elements = {
    // Pages
    landingPage: document.getElementById('landing-page'),
    dashboardPage: document.getElementById('dashboard-page'),
    
    // Landing
    connectBtn: document.getElementById('connect-wallet'),
    mintBtn: document.getElementById('mint-btn'),
    remainingCount: document.getElementById('remaining'),
    
    // Dashboard
    disconnectBtn: document.getElementById('disconnect-wallet'),
    withdrawBtn: document.getElementById('withdraw-btn'),
    userBalance: document.getElementById('user-balance'),
    nftId: document.getElementById('nft-id'),
    agentGrid: document.getElementById('agent-grid'),
    extractBtn: document.getElementById('extract-btn'),
    extractStatus: document.getElementById('extract-status'),
    countdown: document.getElementById('countdown'),
    historyList: document.getElementById('history-list'),
    
    // Overlay
    extractOverlay: document.getElementById('extract-overlay'),
    extractAmount: document.getElementById('extract-amount'),
    
    // Toast
    toast: document.getElementById('toast')
};

// ==================== INITIALIZATION ====================
async function init() {
    // Check if ethers loaded
    if (typeof ethers === 'undefined') {
        console.error('Ethers.js not loaded! Retrying...');
        setTimeout(init, 1000);
        return;
    }
    
    setupEventListeners();
    renderAgents();
    loadUserData();
    
    // Check if already connected
    if (window.ethereum) {
        try {
            const accounts = await window.ethereum.request({ method: 'eth_accounts' });
            if (accounts.length > 0) {
                await connectWallet();
            }
        } catch (err) {
            console.log('No existing connection');
        }
    }
    
    // Update remaining count
    updateRemainingCount();
}

function setupEventListeners() {
    elements.connectBtn.addEventListener('click', connectWallet);
    elements.mintBtn.addEventListener('click', mintNFT);
    elements.disconnectBtn.addEventListener('click', disconnectWallet);
    elements.withdrawBtn.addEventListener('click', withdrawBalance);
    elements.extractBtn.addEventListener('click', performExtract);
    
    // Close overlay on click
    elements.extractOverlay.addEventListener('click', () => {
        elements.extractOverlay.classList.add('hidden');
    });
    
    // Listen for account changes
    if (window.ethereum) {
        window.ethereum.on('accountsChanged', handleAccountsChanged);
        window.ethereum.on('chainChanged', () => window.location.reload());
    }
}

// ==================== WALLET CONNECTION ====================
async function connectWallet() {
    if (!window.ethereum) {
        showToast('Please install MetaMask', 'error');
        window.open('https://metamask.io', '_blank');
        return;
    }
    
    if (typeof ethers === 'undefined') {
        showToast('Loading libraries... please wait', 'warning');
        return;
    }
    
    try {
        elements.connectBtn.textContent = 'Connecting...';
        elements.connectBtn.disabled = true;
        
        // Request accounts
        const accounts = await window.ethereum.request({ 
            method: 'eth_requestAccounts' 
        });
        
        // Switch to Base if needed
        await ensureBaseNetwork();
        
        // Setup provider
        state.provider = new ethers.providers.Web3Provider(window.ethereum);
        state.signer = state.provider.getSigner();
        state.account = accounts[0];
        
        // Check NFT ownership
        await checkNFTOwnership();
        
        updateUI();
        showToast('Wallet connected!');
        
    } catch (err) {
        console.error('Connection error:', err);
        showToast('Failed to connect wallet', 'error');
        elements.connectBtn.textContent = 'Connect Wallet';
        elements.connectBtn.disabled = false;
    }
}

async function ensureBaseNetwork() {
    const chainId = await window.ethereum.request({ method: 'eth_chainId' });
    
    if (parseInt(chainId, 16) !== CONFIG.CHAIN_ID) {
        try {
            await window.ethereum.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: '0x2105' }]
            });
        } catch (switchError) {
            if (switchError.code === 4902) {
                await window.ethereum.request({
                    method: 'wallet_addEthereumChain',
                    params: [{
                        chainId: '0x2105',
                        chainName: 'Base',
                        nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
                        rpcUrls: ['https://mainnet.base.org'],
                        blockExplorerUrls: ['https://basescan.org']
                    }]
                });
            }
        }
    }
}

async function checkNFTOwnership() {
    if (!state.provider || !state.account) return;
    
    try {
        const nftContract = new ethers.Contract(CONFIG.NFT_CONTRACT, NFT_ABI, state.provider);
        const balance = await nftContract.balanceOf(state.account);
        
        state.hasNFT = balance.gt(0);
        
        if (state.hasNFT) {
            const tokens = await nftContract.getTokensByOwner(state.account);
            state.nftsOwned = tokens.map(t => t.toString());
        }
    } catch (err) {
        console.error('NFT check error:', err);
        state.hasNFT = false;
    }
}

async function updateRemainingCount() {
    // Mock for now - would call contract
    elements.remainingCount.textContent = '847';
}

// ==================== MINTING ====================
async function mintNFT() {
    if (!state.signer) {
        showToast('Connect wallet first', 'error');
        return;
    }
    
    try {
        elements.mintBtn.disabled = true;
        elements.mintBtn.textContent = 'Processing...';
        
        // Check USDC balance
        const usdcContract = new ethers.Contract(CONFIG.USDC_CONTRACT, USDC_ABI, state.signer);
        const usdcBalance = await usdcContract.balanceOf(state.account);
        const price = ethers.utils.parseUnits(CONFIG.NFT_PRICE_USD.toString(), 6);
        
        if (usdcBalance.lt(price)) {
            showToast(`Need ${CONFIG.NFT_PRICE_USD} USDC on Base`, 'error');
            return;
        }
        
        // Approve USDC spending
        const approveTx = await usdcContract.approve(CONFIG.NFT_CONTRACT, price);
        await approveTx.wait();
        
        // Mint NFT
        const nftContract = new ethers.Contract(CONFIG.NFT_CONTRACT, NFT_ABI, state.signer);
        const mintTx = await nftContract.mint();
        await mintTx.wait();
        
        showToast('NFT minted successfully! 🧱');
        
        // Refresh ownership
        await checkNFTOwnership();
        updateUI();
        
    } catch (err) {
        console.error('Mint error:', err);
        showToast(err.message || 'Mint failed', 'error');
    } finally {
        elements.mintBtn.disabled = false;
        elements.mintBtn.textContent = 'Mint for $100 USDC';
    }
}

// ==================== UI UPDATES ====================
function updateUI() {
    if (!state.account) {
        // Not connected
        elements.connectBtn.textContent = 'Connect Wallet';
        elements.mintBtn.disabled = true;
        elements.mintBtn.textContent = 'Connect Wallet to Mint';
        return;
    }
    
    const shortAddress = `${state.account.slice(0, 6)}...${state.account.slice(-4)}`;
    elements.connectBtn.textContent = shortAddress;
    
    if (state.hasNFT) {
        // Show dashboard
        elements.landingPage.classList.add('hidden');
        elements.dashboardPage.classList.remove('hidden');
        
        elements.nftId.textContent = `#${state.nftsOwned[0]}`;
        updateBalanceDisplay();
        updateExtractStatus();
    } else {
        // Show landing with mint button
        elements.landingPage.classList.remove('hidden');
        elements.dashboardPage.classList.add('hidden');
        
        elements.mintBtn.disabled = false;
        elements.mintBtn.textContent = 'Mint for $100 USDC';
    }
}

function disconnectWallet() {
    state.provider = null;
    state.signer = null;
    state.account = null;
    state.hasNFT = false;
    
    elements.landingPage.classList.remove('hidden');
    elements.dashboardPage.classList.add('hidden');
    
    updateUI();
    showToast('Wallet disconnected');
}

function handleAccountsChanged(accounts) {
    if (accounts.length === 0) {
        disconnectWallet();
    } else {
        state.account = accounts[0];
        checkNFTOwnership().then(updateUI);
    }
}

// ==================== AGENT MARKETPLACE ====================
function renderAgents() {
    elements.agentGrid.innerHTML = CONFIG.AGENTS.map(agent => `
        <div class="agent-card" data-agent-id="${agent.id}" onclick="selectAgent(${agent.id})">
            <div class="agent-avatar">${agent.emoji}</div>
            <div class="agent-name">${agent.name}</div>
            <div class="agent-type">${agent.type}</div>
            <div class="agent-reward">$${agent.minReward} - $${agent.maxReward} USDC</div>
        </div>
    `).join('');
}

function selectAgent(agentId) {
    if (!state.canExtract) {
        showToast('Wait for cooldown', 'warning');
        return;
    }
    
    // Deselect all
    document.querySelectorAll('.agent-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    // Select clicked
    const card = document.querySelector(`[data-agent-id="${agentId}"]`);
    card.classList.add('selected');
    
    state.selectedAgent = CONFIG.AGENTS.find(a => a.id === agentId);
    elements.extractBtn.disabled = false;
    elements.extractBtn.textContent = `Extract with ${state.selectedAgent.name}`;
}

// ==================== EXTRACT SYSTEM ====================
function updateExtractStatus() {
    // Load last extract time from localStorage
    const lastExtract = localStorage.getItem(`extract_${state.account}`);
    state.lastExtractTime = lastExtract ? new Date(lastExtract) : null;
    
    // Check if 24 hours passed
    if (state.lastExtractTime) {
        const nextExtract = new Date(state.lastExtractTime.getTime() + 24 * 60 * 60 * 1000);
        const now = new Date();
        
        if (now < nextExtract) {
            state.canExtract = false;
            startCountdown(nextExtract);
        } else {
            state.canExtract = true;
            elements.countdown.textContent = 'Ready!';
            elements.extractBtn.disabled = !state.selectedAgent;
        }
    } else {
        state.canExtract = true;
        elements.countdown.textContent = 'Ready!';
    }
    
    // Load today's extracts
    loadExtractHistory();
}

function startCountdown(targetTime) {
    const updateTimer = () => {
        const now = new Date();
        const diff = targetTime - now;
        
        if (diff <= 0) {
            state.canExtract = true;
            elements.countdown.textContent = 'Ready!';
            elements.extractBtn.disabled = !state.selectedAgent;
            return;
        }
        
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        
        elements.countdown.textContent = 
            `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    };
    
    updateTimer();
    setInterval(updateTimer, 1000);
}

async function performExtract() {
    if (!state.selectedAgent) {
        showToast('Select an agent first', 'error');
        return;
    }
    
    if (!state.canExtract) {
        showToast('Wait for cooldown', 'warning');
        return;
    }
    
    // Calculate random reward
    const agent = state.selectedAgent;
    const reward = (Math.random() * (agent.maxReward - agent.minReward) + agent.minReward);
    const roundedReward = Math.round(reward * 100) / 100;
    
    // Show animation
    elements.extractAmount.textContent = `+$${roundedReward.toFixed(2)}`;
    elements.extractOverlay.classList.remove('hidden');
    
    // Add to balance
    state.userBalance += roundedReward;
    saveUserData();
    updateBalanceDisplay();
    
    // Record extract
    const extract = {
        agent: agent.name,
        emoji: agent.emoji,
        amount: roundedReward,
        time: new Date().toISOString()
    };
    
    state.extractsToday.unshift(extract);
    state.lastExtractTime = new Date();
    localStorage.setItem(`extract_${state.account}`, state.lastExtractTime.toISOString());
    
    // Update UI
    addExtractToHistory(extract);
    updateExtractStatus();
    
    // Hide overlay after 2 seconds
    setTimeout(() => {
        elements.extractOverlay.classList.add('hidden');
    }, 2000);
    
    // Reset selection
    state.selectedAgent = null;
    elements.extractBtn.disabled = true;
    elements.extractBtn.textContent = 'Select an Agent First';
    document.querySelectorAll('.agent-card').forEach(card => {
        card.classList.remove('selected');
    });
}

// ==================== BALANCE & HISTORY ====================
function updateBalanceDisplay() {
    elements.userBalance.textContent = `$${state.userBalance.toFixed(2)} USDC`;
}

function addExtractToHistory(extract) {
    const emptyState = elements.historyList.querySelector('.empty-state');
    if (emptyState) emptyState.remove();
    
    const item = document.createElement('div');
    item.className = 'history-item';
    item.innerHTML = `
        <div class="history-agent">${extract.emoji} ${extract.agent}</div>
        <div class="history-amount">+$${extract.amount.toFixed(2)}</div>
    `;
    
    elements.historyList.insertBefore(item, elements.historyList.firstChild);
}

function loadExtractHistory() {
    const history = JSON.parse(localStorage.getItem(`history_${state.account}`) || '[]');
    state.extractsToday = history.slice(0, 10); // Last 10
    
    if (state.extractsToday.length === 0) {
        elements.historyList.innerHTML = '<div class="empty-state">No extracts yet today</div>';
    } else {
        elements.historyList.innerHTML = state.extractsToday.map(e => `
            <div class="history-item">
                <div class="history-agent">${e.emoji} ${e.agent}</div>
                <div class="history-amount">+$${e.amount.toFixed(2)}</div>
            </div>
        `).join('');
    }
}

function saveUserData() {
    if (!state.account) return;
    localStorage.setItem(`balance_${state.account}`, state.userBalance.toString());
    localStorage.setItem(`history_${state.account}`, JSON.stringify(state.extractsToday));
}

function loadUserData() {
    if (!state.account) return;
    const balance = localStorage.getItem(`balance_${state.account}`);
    if (balance) state.userBalance = parseFloat(balance);
}

async function withdrawBalance() {
    if (state.userBalance <= 0) {
        showToast('No balance to withdraw', 'error');
        return;
    }
    
    showToast(`Withdrawing $${state.userBalance.toFixed(2)} USDC... (Coming soon)`, 'warning');
    
    // In production: Call contract to transfer USDC to user's wallet
    // For now, just reset
    // state.userBalance = 0;
    // saveUserData();
    // updateBalanceDisplay();
}

// ==================== UTILITIES ====================
function showToast(message, type = 'success') {
    elements.toast.textContent = message;
    elements.toast.className = `toast show ${type}`;
    
    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, 3000);
}

// ==================== INIT ====================
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
