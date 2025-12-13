/**
 * Main application JavaScript
 * Handles API calls, UI interactions, and coordination between map and UI
 */

class CouncilQueryApp {
	constructor() {
		this.mapManager = null;
		this.councils = [];
		this.selectedCouncil = null;
		
		// DOM elements
		this.councilSelect = document.getElementById('councilSelect');
		this.queryButton = document.getElementById('queryButton');
		this.queryButtonText = document.getElementById('queryButtonText');
		this.queryButtonSpinner = document.getElementById('queryButtonSpinner');
		this.infoPanel = document.getElementById('infoPanel');
		this.councilInfo = document.getElementById('councilInfo');
		this.errorPanel = document.getElementById('errorPanel');
		this.errorMessage = document.getElementById('errorMessage');
		this.loadingOverlay = document.getElementById('loadingOverlay');
	}

	/**
	 * Initialize the application
	 */
	async initialize() {
		console.log('Initializing Council Query App...');

		// Initialize map
		this.mapManager = new MapManager();
		this.mapManager.initialize();

		// Set up event listeners
		this.setupEventListeners();

		// Load councils
		await this.loadCouncils();

		// Hide loading overlay
		this.hideLoadingOverlay();
	}

	/**
	 * Set up event listeners
	 */
	setupEventListeners() {
		// Council selection
		this.councilSelect.addEventListener('change', (e) => {
			this.onCouncilSelected(e.target.value);
		});

		// Query button
		this.queryButton.addEventListener('click', () => {
			this.onQueryButtonClick();
		});
	}

	/**
	 * Load councils from API
	 */
	async loadCouncils() {
		try {
			console.log('Loading councils from API...');
			this.showLoadingOverlay('Loading Scottish councils...');

			const response = await fetch('/api/councils');
			
			if (!response.ok) {
				throw new Error(`HTTP error! status: ${response.status}`);
			}

			this.councils = await response.json();
			
			// Sort councils alphabetically
			this.councils.sort((a, b) => a.name.localeCompare(b.name));

			console.log(`Loaded ${this.councils.length} councils`);

			// Populate dropdown
			this.populateCouncilDropdown();

		} catch (error) {
			console.error('Error loading councils:', error);
			this.showError('Failed to load councils. Please refresh the page.');
		}
	}

	/**
	 * Populate council dropdown
	 */
	populateCouncilDropdown() {
		// Clear existing options
		this.councilSelect.innerHTML = '<option value="">Select a council...</option>';

		// Add council options
		this.councils.forEach((council) => {
			const option = document.createElement('option');
			option.value = council.id;
			option.textContent = council.name;
			this.councilSelect.appendChild(option);
		});

		console.log('Council dropdown populated');
	}

	/**
	 * Handle council selection
	 * @param {string} councilId - Selected council ID
	 */
	onCouncilSelected(councilId) {
		if (!councilId) {
			this.selectedCouncil = null;
			this.queryButton.disabled = true;
			this.hideInfo();
			this.hideError();
			return;
		}

		// Find selected council
		this.selectedCouncil = this.councils.find(
			(c) => c.id.toString() === councilId
		);

		if (this.selectedCouncil) {
			console.log('Council selected:', this.selectedCouncil.name);
			this.queryButton.disabled = false;
			this.showCouncilInfo(this.selectedCouncil);
			this.hideError();

			// Display council boundary immediately
			this.mapManager.displayCouncilBoundary(this.selectedCouncil);
		}
	}

	/**
	 * Handle query button click
	 */
	async onQueryButtonClick() {
		if (!this.selectedCouncil) {
			return;
		}

		try {
			console.log('Querying council:', this.selectedCouncil.name);
			this.setQueryButtonLoading(true);
			this.hideError();

			const response = await fetch(
				`/api/query?council=${encodeURIComponent(this.selectedCouncil.name)}`
			);

			if (!response.ok) {
				const errorData = await response.json();
				throw new Error(errorData.message || 'Query failed');
			}

			const results = await response.json();
			
			console.log('Query results:', results);

			// Display results on map
			this.mapManager.displayQueryResults(results);

			// Update info panel
			this.updateInfoWithResults(results);

		} catch (error) {
			console.error('Error querying council:', error);
			this.showError(error.message || 'Failed to query council data.');
		} finally {
			this.setQueryButtonLoading(false);
		}
	}

	/**
	 * Show council info
	 * @param {Object} council - Council data
	 */
	showCouncilInfo(council) {
		this.councilInfo.innerHTML = `
			<p class="mb-1"><strong>Name:</strong> ${council.name}</p>
			${council.tags['name:gd'] ? `<p class="mb-1"><strong>Gaelic:</strong> ${council.tags['name:gd']}</p>` : ''}
			<p class="mb-1"><strong>Type:</strong> ${council.tags.designation || 'Council'}</p>
			<p class="mb-0"><strong>Bounds:</strong> ${council.bounds.minlat.toFixed(4)}, ${council.bounds.minlon.toFixed(4)}</p>
		`;
		this.infoPanel.classList.remove('d-none');
		this.infoPanel.classList.add('fade-in');
	}

	/**
	 * Update info panel with query results
	 * @param {Object} results - Query results
	 */
	updateInfoWithResults(results) {
		const elementCount = results.elements ? results.elements.length : 0;
		
		const currentInfo = this.councilInfo.innerHTML;
		this.councilInfo.innerHTML = currentInfo + `
			<hr class="my-2">
			<p class="mb-0"><strong>Query Results:</strong> ${elementCount} elements found</p>
		`;
	}

	/**
	 * Hide info panel
	 */
	hideInfo() {
		this.infoPanel.classList.add('d-none');
	}

	/**
	 * Show error message
	 * @param {string} message - Error message
	 */
	showError(message) {
		this.errorMessage.textContent = message;
		this.errorPanel.classList.remove('d-none');
		this.errorPanel.classList.add('fade-in');
	}

	/**
	 * Hide error panel
	 */
	hideError() {
		this.errorPanel.classList.add('d-none');
	}

	/**
	 * Set query button loading state
	 * @param {boolean} loading - Loading state
	 */
	setQueryButtonLoading(loading) {
		if (loading) {
			this.queryButton.disabled = true;
			this.queryButtonText.textContent = 'Querying...';
			this.queryButtonSpinner.classList.remove('d-none');
		} else {
			this.queryButton.disabled = false;
			this.queryButtonText.textContent = 'Query Council';
			this.queryButtonSpinner.classList.add('d-none');
		}
	}

	/**
	 * Show loading overlay
	 * @param {string} message - Optional loading message
	 */
	showLoadingOverlay(message = 'Loading...') {
		if (message) {
			const loadingText = this.loadingOverlay.querySelector('p');
			if (loadingText) {
				loadingText.textContent = message;
			}
		}
		this.loadingOverlay.classList.remove('hidden');
	}

	/**
	 * Hide loading overlay
	 */
	hideLoadingOverlay() {
		this.loadingOverlay.classList.add('hidden');
	}
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
	const app = new CouncilQueryApp();
	app.initialize();
});
