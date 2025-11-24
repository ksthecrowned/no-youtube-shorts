const NO_SHORTS_SETTINGS_KEY = 'noShortsSettings';

const NO_SHORTS_DEFAULT_SETTINGS = Object.freeze({
	blockShortsSections: true,
	hideShortVideoTiles: true,
	minVideoLengthSeconds: 60,
	blockPlayback: true,
	showOverlayMessage: true,
	overlayMessage: 'Lecture bloquée : vidéo trop courte (< 1 minute).',
	redirectShorts: true
});

function normalizeNoShortsSettings(raw = {}) {
	const normalized = {
		...NO_SHORTS_DEFAULT_SETTINGS,
		...raw
	};

	const minSeconds = Number(normalized.minVideoLengthSeconds);
	normalized.minVideoLengthSeconds = Number.isFinite(minSeconds)
		? Math.min(Math.max(minSeconds, 10), 600)
		: NO_SHORTS_DEFAULT_SETTINGS.minVideoLengthSeconds;

	normalized.blockShortsSections = Boolean(normalized.blockShortsSections);
	normalized.hideShortVideoTiles = Boolean(normalized.hideShortVideoTiles);
	normalized.blockPlayback = Boolean(normalized.blockPlayback);
	normalized.showOverlayMessage = Boolean(normalized.showOverlayMessage);
	normalized.overlayMessage = (normalized.overlayMessage || NO_SHORTS_DEFAULT_SETTINGS.overlayMessage).trim();
	normalized.redirectShorts = Boolean(normalized.redirectShorts);

	return normalized;
}

function getNoShortsSettings() {
	return new Promise(resolve => {
		if (!chrome?.storage?.sync) {
			resolve({ ...NO_SHORTS_DEFAULT_SETTINGS });
			return;
		}

		chrome.storage.sync.get(NO_SHORTS_SETTINGS_KEY, data => {
			const stored = data?.[NO_SHORTS_SETTINGS_KEY] ?? {};
			resolve(normalizeNoShortsSettings(stored));
		});
	});
}

function saveNoShortsSettings(nextSettings) {
	return new Promise((resolve, reject) => {
		if (!chrome?.storage?.sync) {
			resolve();
			return;
		}

		const normalized = normalizeNoShortsSettings(nextSettings);

		chrome.storage.sync.set(
			{
				[NO_SHORTS_SETTINGS_KEY]: normalized
			},
			() => {
				if (chrome.runtime.lastError) {
					reject(chrome.runtime.lastError);
				} else {
					resolve(normalized);
				}
			}
		);
	});
}

if (typeof window !== 'undefined') {
	window.NoShortsSharedSettings = {
		DEFAULTS: NO_SHORTS_DEFAULT_SETTINGS,
		STORAGE_KEY: NO_SHORTS_SETTINGS_KEY,
		get: getNoShortsSettings,
		save: saveNoShortsSettings,
		normalize: normalizeNoShortsSettings
	};
}

