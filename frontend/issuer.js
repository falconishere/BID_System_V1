
document.addEventListener('DOMContentLoaded', () => {
    new IssuerPortal();
});

class IssuerPortal {
    constructor() {
        this.provider = null;
        this.signer = null;
        this.userAddress = null;
        this.contract = null;

        this.connectWalletBtn = document.getElementById('connectWalletBtn');
        this.autoLoadBtn = document.getElementById('autoLoadBtn');
        this.contractAddressInput = document.getElementById('contractAddress');
        this.loadContractBtn = document.getElementById('loadContractBtn');
        
        this.issueAddressInput = document.getElementById('issueAddress');
        this.issueBtn = document.getElementById('issueBtn');
        
        this.revokeAddressInput = document.getElementById('revokeAddress');
        this.revokeBtn = document.getElementById('revokeBtn');

        this.walletStatus = document.querySelector('.wallet-status span');
        this.connectionScreen = document.getElementById('connectionScreen');
        this.issuerDashboard = document.getElementById('issuerDashboard');

        this.loadingModal = document.getElementById('loadingModal');
        this.loadingMessage = document.getElementById('loadingMessage');

        this.bindEvents();
    }

    bindEvents() {
        this.connectWalletBtn.addEventListener('click', () => this.connectWallet());
        this.autoLoadBtn.addEventListener('click', () => this.autoLoadContract());
        this.loadContractBtn.addEventListener('click', () => this.loadContract());
        this.issueBtn.addEventListener('click', () => this.issueBID());
        this.revokeBtn.addEventListener('click', () => this.revokeBID());
    }

    showLoading(message) {
        this.loadingMessage.textContent = message;
        this.loadingModal.style.display = 'flex';
    }

    hideLoading() {
        this.loadingModal.style.display = 'none';
    }

    showModal(title, message) {
        // A simple alert for now, can be replaced with a proper modal
        alert(`${title}\n\n${message}`);
    }

    async connectWallet() {
        if (typeof window.ethereum === 'undefined') {
            return this.showModal('Error', 'MetaMask is not installed. Please install it to continue.');
        }
        try {
            this.showLoading('Connecting to wallet...');
            const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
            this.provider = new ethers.BrowserProvider(window.ethereum);
            this.signer = await this.provider.getSigner();
            this.userAddress = accounts[0];

            this.walletStatus.textContent = `Connected: ${this.userAddress.slice(0, 6)}...${this.userAddress.slice(-4)}`;
            this.connectWalletBtn.innerHTML = '<i class="fas fa-check"></i> Connected';
            this.connectWalletBtn.disabled = true;

            this.loadContractBtn.disabled = false;
            this.autoLoadBtn.disabled = false;
            this.contractAddressInput.disabled = false;

            this.showModal('Success', 'Wallet connected successfully!');
        } catch (error) {
            console.error('Wallet connection error:', error);
            this.showModal('Error', 'Failed to connect wallet: ' + error.message);
        } finally {
            this.hideLoading();
        }
    }

    async autoLoadContract() {
        this.showLoading('Attempting to auto-load contract...');
        try {
            const response = await fetch('./contract-info.json');
            if (!response.ok) throw new Error('contract-info.json not found.');
            const { contractAddress } = await response.json();
            this.contractAddressInput.value = contractAddress;
            await this.loadContract();
        } catch (error) {
            this.showModal('Auto-Load Failed', error.message);
        } finally {
            this.hideLoading();
        }
    }

    async loadContract() {
        const address = this.contractAddressInput.value;
        if (!ethers.isAddress(address)) {
            return this.showModal('Error', 'Invalid contract address.');
        }
        if (!this.signer) {
            return this.showModal('Error', 'Please connect your wallet first.');
        }
        
        this.showLoading('Loading contract...');
        try {
            const contractABI = [
                "function issueBID(address user, bytes32 hashedPersonalInfo, string memory metadataHash)",
                "function revokeBID(address user)",
                "function authorizedIssuers(address) view returns (bool)",
                "function getBID(address user) view returns (tuple(bytes32 hashedPersonalInfo, address issuer, uint256 timestamp, bool isValid, string metadataHash))"
            ];
            this.contract = new ethers.Contract(address, contractABI, this.signer);

            const isIssuer = await this.contract.authorizedIssuers(this.userAddress);
            if (!isIssuer) {
                this.contract = null;
                throw new Error('The connected wallet is not an authorized issuer on this contract.');
            }
            
            this.connectionScreen.style.display = 'none';
            this.issuerDashboard.style.display = 'block';
            this.showModal('Success', 'Contract loaded and issuer status verified.');

        } catch (error) {
            console.error('Contract load error:', error);
            this.showModal('Contract Load Failed', error.message);
        } finally {
            this.hideLoading();
        }
    }

    async issueBID() {
        const targetAddress = this.issueAddressInput.value;
        if (!ethers.isAddress(targetAddress)) {
            return this.showModal('Error', 'Invalid target address for issuing.');
        }
        
        this.showLoading('Issuing BID...');
        try {
            // In a real application, these would be collected from the user.
            const dummyHash = ethers.id('dummy-personal-info'); 
            const dummyMetadata = 'ipfs://Q...';

            const tx = await this.contract.issueBID(targetAddress, dummyHash, dummyMetadata);
            await tx.wait();
            this.showModal('Success', `BID issued successfully for ${targetAddress}.`);
            this.issueAddressInput.value = '';
        } catch (error) {
            console.error('Issue BID error:', error);
            this.showModal('Error', 'Failed to issue BID. Check console for details.');
        } finally {
            this.hideLoading();
        }
    }

    async revokeBID() {
        const targetAddress = this.revokeAddressInput.value;
        if (!ethers.isAddress(targetAddress)) {
            return this.showModal('Error', 'Invalid target address for revoking.');
        }

        this.showLoading('Revoking BID...');
        try {
            const tx = await this.contract.revokeBID(targetAddress);
            await tx.wait();
            this.showModal('Success', `BID revoked successfully for ${targetAddress}.`);
            this.revokeAddressInput.value = '';
        } catch (error) {
            console.error('Revoke BID error:', error);
            this.showModal('Error', 'Failed to revoke BID. Check console for details.');
        } finally {
            this.hideLoading();
        }
    }
}
