document.addEventListener('DOMContentLoaded', () => {
    new VerifierPortal();
});

class VerifierPortal {
    constructor() {
        // Ethers.js essentials
        this.provider = null;
        this.contract = null;

        // UI Elements
        this.connectWalletBtn = document.getElementById('connectWalletBtn');
        this.walletStatus = document.querySelector('.wallet-status span');
        this.contractAddressInput = document.getElementById('contractAddress');
        this.autoLoadBtn = document.getElementById('autoLoadBtn');
        this.loadContractBtn = document.getElementById('loadContractBtn');
        this.verifyAddressInput = document.getElementById('verifyAddress');
        this.verifyBtn = document.getElementById('verifyBtn');

        // Result Modal
        this.resultModal = document.getElementById('resultModal');
        this.modalIcon = document.getElementById('modalIcon');
        this.modalTitle = document.getElementById('modalTitle');
        this.modalBody = document.getElementById('modalBody');

        this.bindEvents();
        this.initProvider();
    }

    // Initialize a default provider for read-only operations
    initProvider() {
        if (typeof window.ethereum !== 'undefined') {
            this.provider = new ethers.BrowserProvider(window.ethereum);
        } else {
            // Fallback to a public provider if MetaMask is not available
            // This is good practice for read-only dApps
            console.log("MetaMask not found. Using a public RPC could be a fallback here, but we'll rely on user-provided wallet for now.");
        }
    }

    bindEvents() {
        this.connectWalletBtn.addEventListener('click', () => this.connectWallet());
        this.autoLoadBtn.addEventListener('click', () => this.autoLoadContract());
        this.loadContractBtn.addEventListener('click', () => this.loadContract());
        this.verifyBtn.addEventListener('click', () => this.verifyAddress());
    }

    async connectWallet() {
        if (typeof window.ethereum === 'undefined') {
            return this.showResult('error', 'MetaMask Not Found', 'Please install MetaMask to connect a wallet.');
        }
        try {
            const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
            this.provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await this.provider.getSigner();
            const address = await signer.getAddress();
            this.walletStatus.textContent = `Connected: ${address.slice(0, 6)}...${address.slice(-4)}`;
            this.connectWalletBtn.textContent = 'Connected';
            this.connectWalletBtn.disabled = true;
        } catch (error) {
            console.error('Wallet connection error:', error);
            this.showResult('error', 'Connection Failed', `Could not connect wallet: ${error.message}`);
        }
    }

    async autoLoadContract() {
        try {
            const response = await fetch('./contract-info.json');
            if (!response.ok) throw new Error('contract-info.json not found.');
            const { contractAddress } = await response.json();
            this.contractAddressInput.value = contractAddress;
            // Enable load button after autoloading address
            this.loadContractBtn.disabled = false;
        } catch (error) {
             this.showResult('error', 'Auto-Load Failed', error.message);
        }
    }

    async loadContract() {
        const address = this.contractAddressInput.value;
        if (!ethers.isAddress(address)) {
            return this.showResult('error', 'Invalid Address', 'The provided contract address is not valid.');
        }
        if (!this.provider) {
            return this.showResult('error', 'Provider Missing', 'Cannot connect to Ethereum. Please install MetaMask.');
        }
        
        try {
            const contractABI = [
                "function getBID(address user) view returns (tuple(bytes32 hashedPersonalInfo, address issuer, uint256 timestamp, bool isValid, string metadataHash))"
            ];
            this.contract = new ethers.Contract(address, contractABI, this.provider);
            this.loadContractBtn.textContent = 'Loaded';
            this.loadContractBtn.disabled = true;
            this.contractAddressInput.disabled = true;
            this.verifyBtn.disabled = false; // Enable verification button
        } catch (error) {
            console.error('Contract load error:', error);
            this.showResult('error', 'Contract Load Failed', 'Could not load the contract. Check the address and network.');
        }
    }

    async verifyAddress() {
        const addressToVerify = this.verifyAddressInput.value;
        if (!ethers.isAddress(addressToVerify)) {
            return this.showResult('error', 'Invalid Address', 'The citizen address you entered is not valid.');
        }
        if (!this.contract) {
            return this.showResult('error', 'Contract Not Loaded', 'Please load the BID contract before verifying an address.');
        }

        try {
            const bid = await this.contract.getBID(addressToVerify);
            if (bid.isValid) {
                const issueDate = new Date(Number(bid.timestamp) * 1000).toLocaleString();
                const body = `
                    <p><strong>Status:</strong> <span class='status-valid'>VALID</span></p>
                    <p><strong>Address:</strong> ${addressToVerify}</p>
                    <p><strong>Issuer:</strong> ${bid.issuer}</p>
                    <p><strong>Date Issued:</strong> ${issueDate}</p>
                `;
                this.showResult('valid', 'BID Verification Successful', body);
            } else {
                 const body = `
                    <p><strong>Status:</strong> <span class='status-invalid'>INVALID / NOT FOUND</span></p>
                    <p>No valid BID is associated with the address: ${addressToVerify}.</p>
                `;
                this.showResult('invalid', 'BID Not Found', body);
            }
        } catch (error) {
            console.error('Verification error:', error);
            this.showResult('error', 'Verification Failed', `An error occurred while checking the blockchain: ${error.message}`)
        }
    }

    showResult(type, title, message) {
        // Clear previous state
        this.modalIcon.innerHTML = '';
        this.modalIcon.className = '';

        switch (type) {
            case 'valid':
                this.modalIcon.innerHTML = '<i class="fas fa-check-circle"></i>';
                this.modalIcon.classList.add('icon-valid');
                break;
            case 'invalid':
                this.modalIcon.innerHTML = '<i class="fas fa-times-circle"></i>';
                this.modalIcon.classList.add('icon-invalid');
                break;
            case 'error':
                 this.modalIcon.innerHTML = '<i class="fas fa-exclamation-triangle"></i>';
                 this.modalIcon.classList.add('icon-error');
                break;
        }

        this.modalTitle.textContent = title;
        this.modalBody.innerHTML = message;
        this.resultModal.style.display = 'flex';
    }
}