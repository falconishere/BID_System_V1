
document.addEventListener('DOMContentLoaded', () => {
    new AdminPortal();
});

class AdminPortal {
    constructor() {
        this.provider = null;
        this.signer = null;
        this.userAddress = null;
        this.contract = null;
        this.ownerAddress = null;

        this.connectWalletBtn = document.getElementById('connectWalletBtn');
        this.autoLoadBtn = document.getElementById('autoLoadBtn');
        this.contractAddressInput = document.getElementById('contractAddress');
        this.loadContractBtn = document.getElementById('loadContractBtn');
        this.verifyOwnerBtn = document.getElementById('verifyOwnerBtn');

        this.walletStatus = document.querySelector('.wallet-status span');
        this.step1 = document.getElementById('step1');
        this.step2 = document.getElementById('step2');
        this.step3 = document.getElementById('step3');

        this.authScreen = document.getElementById('authScreen');
        this.adminDashboard = document.getElementById('adminDashboard');
        
        this.loadingModal = document.getElementById('loadingModal');
        this.loadingMessage = document.getElementById('loadingMessage');

        this.bindEvents();
        this.checkConnection();
    }

    bindEvents() {
        this.connectWalletBtn.addEventListener('click', () => this.connectWallet());
        this.autoLoadBtn.addEventListener('click', () => this.autoLoadContract());
        this.loadContractBtn.addEventListener('click', () => this.loadContract());
        this.verifyOwnerBtn.addEventListener('click', () => this.verifyOwnership());
    }

    async checkConnection() {
        if (window.ethereum) {
            try {
                const accounts = await window.ethereum.request({ method: 'eth_accounts' });
                if (accounts.length > 0) {
                    await this.connectWallet();
                }
            } catch (error) {
                console.error("Error checking for existing connection:", error);
            }
        }
    }

    showLoading(message) {
        this.loadingMessage.textContent = message;
        this.loadingModal.style.display = 'flex';
    }

    hideLoading() {
        this.loadingModal.style.display = 'none';
    }

    showSuccess(message) {
        alert(message); // Using simple alert for now
    }
    
    showError(message) {
        alert(message); // Using simple alert for now
    }

    async connectWallet() {
        if (typeof window.ethereum === 'undefined') {
            return this.showError('MetaMask is not installed. Please install it to continue.');
        }
        try {
            this.showLoading('Connecting to wallet...');
            const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
            this.provider = new ethers.BrowserProvider(window.ethereum);
            this.signer = await this.provider.getSigner();
            this.userAddress = accounts[0];

            this.walletStatus.textContent = `Connected: ${this.userAddress.slice(0, 6)}...${this.userAddress.slice(-4)}`;
            
            this.step1.classList.add('completed');
            this.connectWalletBtn.innerHTML = '<i class="fas fa-check"></i> Connected';
            this.connectWalletBtn.disabled = true;

            this.autoLoadBtn.disabled = false;
            this.contractAddressInput.disabled = false;
            this.loadContractBtn.disabled = false;
            
            this.showSuccess('Wallet connected successfully!');
        } catch (error) {
            console.error('Wallet connection error:', error);
            this.showError('Failed to connect wallet: ' + error.message);
        } finally {
            this.hideLoading();
        }
    }

    async autoLoadContract() {
        this.showLoading('Attempting to auto-load contract...');
        try {
            const response = await fetch('./contract-info.json');
            if (!response.ok) {
                throw new Error('Contract info file (contract-info.json) not found in the frontend directory.');
            }
            const { contractAddress } = await response.json();
            this.contractAddressInput.value = contractAddress;
            await this.loadContract();
        } catch (error) {
            console.error('Auto-load error:', error);
            this.showError(error.message);
        } finally {
            this.hideLoading();
        }
    }

    async loadContract() {
        const address = this.contractAddressInput.value;
        if (!ethers.isAddress(address)) {
            return this.showError('Invalid contract address.');
        }

        if (!this.provider) {
            return this.showError('Please connect your wallet first.');
        }
        
        this.showLoading('Loading contract...');
        try {
            const contractABI = [ "function owner() view returns (address)" ];
            const tempContract = new ethers.Contract(address, contractABI, this.provider);
            this.ownerAddress = await tempContract.owner();
            
            this.contract = tempContract; // Save contract instance

            this.step2.classList.add('completed');
            this.loadContractBtn.innerHTML = '<i class="fas fa-check"></i> Loaded';
            this.loadContractBtn.disabled = true;
            this.verifyOwnerBtn.disabled = false;

            this.showSuccess(`Contract loaded. Owner is ${this.ownerAddress.slice(0, 6)}...`);
        } catch (error) {
            console.error('Contract load error:', error);
            this.showError('Failed to load contract. Make sure the address is correct and you are on the right network.');
        } finally {
            this.hideLoading();
        }
    }

    verifyOwnership() {
        if (!this.userAddress || !this.ownerAddress) {
            return this.showError('Wallet and contract must be loaded first.');
        }

        if (this.userAddress.toLowerCase() === this.ownerAddress.toLowerCase()) {
            this.step3.classList.add('completed');
            this.verifyOwnerBtn.innerHTML = '<i class="fas fa-check"></i> Verified';
            this.verifyOwnerBtn.disabled = true;
            this.showSuccess('Ownership verified! Access granted.');
            
            // Transition to dashboard
            this.authScreen.style.display = 'none';
            this.adminDashboard.style.display = 'block';
        } else {
            this.showError(`Verification failed. The connected wallet address (${this.userAddress.slice(0,6)}...) does not match the contract owner address (${this.ownerAddress.slice(0,6)}...).`);
        }
    }
}
