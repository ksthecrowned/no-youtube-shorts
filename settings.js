function getSettingsManager() {
	return window.NoShortsSharedSettings;
}

function formatSeconds(value) {
	return `${value} s`;
}

function readFormValues(form) {
	return {
		blockShortsSections: form.blockShortsSections.checked,
		hideShortVideoTiles: form.hideShortVideoTiles.checked,
		minVideoLengthSeconds: Number(form.minVideoLengthSeconds.value),
		blockPlayback: form.blockPlayback.checked,
		redirectShorts: form.redirectShorts.checked,
		showOverlayMessage: form.showOverlayMessage.checked,
		overlayMessage: form.overlayMessage.value.trim()
	};
}

function applySettingsToForm(form, settings) {
	form.blockShortsSections.checked = settings.blockShortsSections;
	form.hideShortVideoTiles.checked = settings.hideShortVideoTiles;
	form.minVideoLengthSeconds.value = settings.minVideoLengthSeconds;
	form.blockPlayback.checked = settings.blockPlayback;
	form.redirectShorts.checked = settings.redirectShorts;
	form.showOverlayMessage.checked = settings.showOverlayMessage;
	form.overlayMessage.value = settings.overlayMessage;

	updateRangeLabel(form);
	updateOverlayState(form);
}

function updateRangeLabel(form) {
	const label = document.getElementById('minVideoLengthSecondsValue');
	if (label) {
		label.textContent = formatSeconds(form.minVideoLengthSeconds.value);
	}
}

function updateOverlayState(form) {
	const textarea = form.overlayMessage;
	if (textarea) {
		textarea.disabled = !form.showOverlayMessage.checked;
	}
}

function showStatus(message, tone = 'info') {
	const status = document.getElementById('settings-status');
	if (!status) {
		return;
	}
	status.textContent = message;
	status.dataset.tone = tone;
	setTimeout(() => {
		if (status.textContent === message) {
			status.textContent = '';
		}
	}, 4000);
}

document.addEventListener('DOMContentLoaded', async () => {
	const form = document.getElementById('settings-form');
	const manager = getSettingsManager();

	if (!form || !manager) {
		showStatus('Impossible de charger les paramètres.', 'error');
		return;
	}

	try {
		const currentSettings = await manager.get();
		applySettingsToForm(form, currentSettings);
	} catch (error) {
		console.error('NoYouTubeShorts: load settings failed', error);
		showStatus('Erreur lors du chargement des paramètres.', 'error');
	}

	form.addEventListener('input', event => {
		if (event.target.name === 'minVideoLengthSeconds') {
			updateRangeLabel(form);
		}

		if (event.target.name === 'showOverlayMessage') {
			updateOverlayState(form);
		}
	});

	form.addEventListener('submit', async event => {
		event.preventDefault();
		const payload = readFormValues(form);

		try {
			await manager.save(payload);
			showStatus('Paramètres enregistrés ✅', 'success');
		} catch (error) {
			console.error('NoYouTubeShorts: save settings failed', error);
			showStatus('Échec de l’enregistrement', 'error');
		}
	});
});

