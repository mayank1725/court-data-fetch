class CourtDataApp {
    constructor() {
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadHistory();
    }

    bindEvents() {
        // Form submission
        document.getElementById('caseForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.searchCase();
        });

        // History modal
        document.getElementById('historyBtn').addEventListener('click', () => {
            this.showHistory();
        });

        document.getElementById('closeHistoryBtn').addEventListener('click', () => {
            this.hideHistory();
        });

        // Close modal on backdrop click
        document.getElementById('historyModal').addEventListener('click', (e) => {
            if (e.target.id === 'historyModal') {
                this.hideHistory();
            }
        });
    }

    async searchCase() {
        const formData = this.getFormData();
        
        if (!this.validateForm(formData)) {
            return;
        }

        this.showLoading();
        this.hideError();
        this.hideResults();

        try {
            const response = await fetch('/api/fetch-case', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to fetch case data');
            }

            this.displayResults(data);
            this.loadHistory(); // Refresh history after new search
            
        } catch (error) {
            console.error('Search error:', error);
            this.showError(error.message);
        } finally {
            this.hideLoading();
        }
    }

    getFormData() {
        return {
            courtType: document.getElementById('courtType').value,
            caseType: document.getElementById('caseType').value,
            caseNumber: document.getElementById('caseNumber').value,
            filingYear: parseInt(document.getElementById('filingYear').value)
        };
    }

    validateForm(data) {
        const { courtType, caseType, caseNumber, filingYear } = data;

        if (!courtType || !caseType || !caseNumber || !filingYear) {
            this.showError('Please fill in all required fields');
            return false;
        }

        if (filingYear < 2000 || filingYear > new Date().getFullYear()) {
            this.showError('Please enter a valid filing year');
            return false;
        }

        if (!/^\d+$/.test(caseNumber)) {
            this.showError('Case number should contain only numbers');
            return false;
        }

        return true;
    }

    displayResults(data) {
        // Update case overview
        document.getElementById('caseId').textContent = data.caseId;
        document.getElementById('courtName').textContent = data.court;
        document.getElementById('filingDate').textContent = data.filingDate || 'N/A';
        document.getElementById('nextHearing').textContent = data.nextHearingDate || 'N/A';

        // Update status with appropriate styling
        const statusElement = document.getElementById('caseStatus');
        statusElement.textContent = data.status || 'Unknown';
        this.updateStatusStyling(statusElement, data.status);

        // Display parties
        const partiesList = document.getElementById('partiesList');
        partiesList.innerHTML = '';
        if (data.parties && data.parties.length > 0) {
            data.parties.forEach(party => {
                const p = document.createElement('p');
                p.textContent = party;
                partiesList.appendChild(p);
            });
        } else {
            partiesList.innerHTML = '<p class="text-gray-500">No party information available</p>';
        }

        // Display orders and judgments
        const ordersList = document.getElementById('ordersList');
        ordersList.innerHTML = '';
        if (data.ordersJudgments && data.ordersJudgments.length > 0) {
            data.ordersJudgments.forEach(order => {
                const orderDiv = document.createElement('div');
                orderDiv.className = 'border-l-2 border-blue-200 pl-4 py-2';
                orderDiv.innerHTML = `
                    <div class="flex items-center justify-between mb-1">
                        <span class="text-sm font-medium text-gray-900">${order.date}</span>
                        <span class="text-xs text-gray-500">Order</span>
                    </div>
                    <p class="text-sm text-gray-600">${order.description}</p>
                `;
                ordersList.appendChild(orderDiv);
            });
        } else {
            ordersList.innerHTML = '<p class="text-gray-500">No orders or judgments available</p>';
        }

        // Show mock data notice if applicable
        if (data.mockData) {
            document.getElementById('mockNotice').classList.remove('hidden');
        } else {
            document.getElementById('mockNotice').classList.add('hidden');
        }

        this.showResults();
    }

    updateStatusStyling(element, status) {
        // Remove existing classes
        element.className = element.className.replace(/bg-\w+-100 text-\w+-800/g, '');
        
        const statusLower = (status || '').toLowerCase();
        if (statusLower.includes('pending') || statusLower.includes('active')) {
            element.className += ' bg-yellow-100 text-yellow-800';
        } else if (statusLower.includes('disposed') || statusLower.includes('closed')) {
            element.className += ' bg-green-100 text-green-800';
        } else if (statusLower.includes('dismissed') || statusLower.includes('rejected')) {
            element.className += ' bg-red-100 text-red-800';
        } else {
            element.className += ' bg-gray-100 text-gray-800';
        }
    }

    async loadHistory() {
        try {
            const response = await fetch('/api/history');
            const history = await response.json();
            this.updateHistoryList(history);
        } catch (error) {
            console.error('Failed to load history:', error);
        }
    }

    updateHistoryList(history) {
        const historyList = document.getElementById('historyList');
        historyList.innerHTML = '';

        if (history.length === 0) {
            historyList.innerHTML = '<p class="text-gray-500 text-center py-4">No search history yet</p>';
            return;
        }

        history.forEach(item => {
            const historyItem = document.createElement('div');
            historyItem.className = 'bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors cursor-pointer';
            historyItem.innerHTML = `
                <div class="flex items-center justify-between mb-2">
                    <span class="text-sm font-medium text-gray-900">
                        ${item.case_type}/${item.case_number}/${item.case_year}
                    </span>
                    <span class="text-xs text-gray-500">
                        ${new Date(item.timestamp).toLocaleDateString()}
                    </span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-sm text-gray-600">${item.court_type.replace('_', ' ').toUpperCase()}</span>
                    ${item.case_title ? `<span class="text-xs text-gray-500">${item.case_title}</span>` : ''}
                </div>
            `;

            // Add click handler to repeat search
            historyItem.addEventListener('click', () => {
                this.fillFormFromHistory(item);
                this.hideHistory();
            });

            historyList.appendChild(historyItem);
        });
    }

    fillFormFromHistory(item) {
        document.getElementById('courtType').value = item.court_type;
        document.getElementById('caseType').value = item.case_type;
        document.getElementById('caseNumber').value = item.case_number;
        document.getElementById('filingYear').value = item.case_year || item.filing_year;
    }

    showHistory() {
        document.getElementById('historyModal').classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    hideHistory() {
        document.getElementById('historyModal').classList.add('hidden');
        document.body.style.overflow = 'auto';
    }

    showLoading() {
        document.getElementById('loadingState').classList.remove('hidden');
    }

    hideLoading() {
        document.getElementById('loadingState').classList.add('hidden');
    }

    showError(message) {
        document.getElementById('errorMessage').textContent = message;
        document.getElementById('errorState').classList.remove('hidden');
    }

    hideError() {
        document.getElementById('errorState').classList.add('hidden');
    }

    showResults() {
        document.getElementById('resultsContainer').classList.remove('hidden');
    }

    hideResults() {
        document.getElementById('resultsContainer').classList.add('hidden');
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new CourtDataApp();
});