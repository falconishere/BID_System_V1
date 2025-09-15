
document.addEventListener('DOMContentLoaded', () => {
    new UserPortal();
});

class UserPortal {
    constructor() {
        this.provider = null;
        this.signer = null;
        this.userAddress = null;
        this.contract = null;
        this.contractAddress = null;

        // Connection Screen
        this.connectWalletBtn = document.getElementById('connectWalletBtn');
        this.autoLoadBtn = document.getElementById('autoLoadBtn');
        this.contractAddressInput = document.getElementById('contractAddress');
        this.loadContractBtn = document.getElementById('loadContractBtn');

        // Navbar
        this.walletStatus = document.querySelector('.wallet-status span');

        // Main Screens
        this.connectionScreen = document.getElementById('connectionScreen');
        this.userDashboard = document.getElementById('userDashboard');

        // Dashboard - Status Card
        this.statusCard = document.getElementById('statusCard');
        this.statusIcon = document.getElementById('statusIcon');
        this.statusTitle = document.getElementById('statusTitle');
        this.statusDescription = document.getElementById('statusDescription');
        this.statusDetails = document.getElementById('statusDetails');
        this.userAddressDisplay = document.getElementById('userAddressDisplay');
        this.issuerDisplay = document.getElementById('issuerDisplay');
        this.issueDateDisplay = document.getElementById('issueDateDisplay');
        this.refreshBtn = document.getElementById('refreshBtn');

        // Dashboard - Action Cards
        this.generateQRBtn = document.getElementById('generateQRBtn');
        this.downloadCertBtn = document.getElementById('downloadCertBtn');

        // Modals
        this.loadingModal = document.getElementById('loadingModal');
        this.loadingMessage = document.getElementById('loadingMessage');
        this.qrModal = document.getElementById('qrModal');
        this.qrModalCanvas = document.getElementById('qrModalCanvas');
        this.downloadQRBtn = document.getElementById('downloadQRBtn');

        this.bindEvents();
    }

    bindEvents() {
        this.connectWalletBtn.addEventListener('click', () => this.connectWallet());
        this.autoLoadBtn.addEventListener('click', () => this.autoLoadContract());
        this.loadContractBtn.addEventListener('click', () => this.loadContract());
        this.refreshBtn.addEventListener('click', () => this.checkBIDStatus());
        this.generateQRBtn.addEventListener('click', () => this.showQRModal());
        this.downloadQRBtn.addEventListener('click', () => this.downloadQR());
        this.downloadCertBtn.addEventListener('click', () => this.downloadCertificate());
    }

    showLoading(message) {
        this.loadingMessage.textContent = message;
        this.loadingModal.style.display = 'flex';
    }

    hideLoading() {
        this.loadingModal.style.display = 'none';
    }

    showError(message) {
        alert(message); // Simple alert for now
    }

    async connectWallet() {
        if (typeof window.ethereum === 'undefined') {
            return this.showError('MetaMask is not installed. Please install it to continue.');
        }
        this.showLoading('Connecting to wallet...');
        try {
            const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
            this.provider = new ethers.BrowserProvider(window.ethereum);
            this.signer = await this.provider.getSigner();
            this.userAddress = accounts[0];

            this.walletStatus.textContent = `Connected: ${this.userAddress.slice(0, 6)}...${this.userAddress.slice(-4)}`;
            this.connectWalletBtn.innerHTML = '<i class="fas fa-check"></i> Connected';
            this.connectWalletBtn.disabled = true;
            document.querySelector('.flow-step:nth-child(1)').classList.add('completed');

            this.loadContractBtn.disabled = false;
            this.autoLoadBtn.disabled = false;
            this.contractAddressInput.disabled = false;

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
                throw new Error('contract-info.json not found in the frontend directory.');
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
        if (!this.signer) {
            return this.showError('Please connect your wallet first.');
        }
        
        this.showLoading('Loading contract and checking status...');
        try {
            this.contractAddress = address;
            const contractABI = [
                "function getBID(address user) view returns (tuple(bytes32 hashedPersonalInfo, address issuer, uint256 timestamp, bool isValid, string metadataHash))"
            ];
            this.contract = new ethers.Contract(address, contractABI, this.signer);

            document.querySelector('.flow-step:nth-child(2)').classList.add('completed');
            this.loadContractBtn.innerHTML = '<i class="fas fa-check"></i> Loaded';
            
            await this.checkBIDStatus();

            this.connectionScreen.style.display = 'none';
            this.userDashboard.style.display = 'block';

        } catch (error) {
            console.error('Contract load error:', error);
            this.showError('Failed to load contract. Make sure the address is correct and you are on the right network.');
        } finally {
            this.hideLoading();
        }
    }

    async checkBIDStatus() {
        if (!this.contract || !this.userAddress) {
            return this.showError('Contract not loaded or wallet not connected.');
        }

        this.showLoading('Checking your BID status...');
        try {
            const bid = await this.contract.getBID(this.userAddress);
            
            this.statusCard.classList.remove('valid', 'invalid', 'default');

            if (bid.isValid) {
                this.statusCard.classList.add('valid');
                this.statusIcon.innerHTML = '<i class="fas fa-check-circle"></i>';
                this.statusTitle.textContent = 'BID ACTIVE';
                this.statusDescription.textContent = 'Your Blockchain Identity Document is valid and recognized on the network.';
                
                this.userAddressDisplay.textContent = this.userAddress;
                this.issuerDisplay.textContent = bid.issuer;
                this.issueDateDisplay.textContent = new Date(Number(bid.timestamp) * 1000).toLocaleString();
                this.statusDetails.style.display = 'block';

                this.generateQRBtn.disabled = false;
                this.downloadCertBtn.disabled = false;
            } else {
                this.statusCard.classList.add('invalid');
                this.statusIcon.innerHTML = '<i class="fas fa-times-circle"></i>';
                this.statusTitle.textContent = 'BID NOT FOUND / INVALID';
                this.statusDescription.textContent = 'No valid BID is associated with your connected wallet address. It may have been revoked or never issued.';
                this.statusDetails.style.display = 'none';
                this.generateQRBtn.disabled = true;
                this.downloadCertBtn.disabled = true;
            }
        } catch (error) {
            console.error('Error checking BID status:', error);
            this.statusCard.classList.add('default');
            this.statusIcon.innerHTML = '<i class="fas fa-question-circle"></i>';
            this.statusTitle.textContent = 'Error';
            this.statusDescription.textContent = 'Could not retrieve BID status. Please ensure you are on the correct network and try again.';
            this.generateQRBtn.disabled = true;
            this.downloadCertBtn.disabled = true;
        } finally {
            this.hideLoading();
        }
    }

    showQRModal() {
        const data = JSON.stringify({ userAddress: this.userAddress, contractAddress: this.contractAddress });
        QRCode.toCanvas(this.qrModalCanvas, data, { width: 256, errorCorrectionLevel: 'H' }, (error) => {
            if (error) {
                console.error('QR generation error:', error);
                return this.showError('Failed to generate QR code.');
            }
            this.qrModal.style.display = 'flex';
        });
    }

    downloadQR() {
        const link = document.createElement('a');
        link.download = 'BID-QR-Code.png';
        link.href = this.qrModalCanvas.toDataURL('image/png');
        link.click();
    }

    downloadCertificate() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // This is a placeholder for a more elaborate certificate design
        doc.setFontSize(22);
        doc.text("Blockchain Identity Document", 20, 30);
        doc.setFontSize(16);
        doc.text(`User Address: ${this.userAddress}`, 20, 50);
        doc.text(`Issuer Address: ${this.issuerDisplay.textContent}`, 20, 60);
        doc.text(`Issue Date: ${this.issueDateDisplay.textContent}`, 20, 70);
        doc.text("Status: VALID", 20, 80);
        
        doc.save("BID-Certificate.pdf");
    }
}
