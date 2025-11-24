const SHORT_SELECTORS = [
	'ytd-rich-shelf-renderer[is-shorts]',
	'ytd-rich-shelf-renderer[is-shorts-home-shelf]',
	'ytd-reel-shelf-renderer',
	'ytd-rich-section-renderer[reel-shelf-renderer]',
	'ytd-guide-entry-renderer a[href*="shorts"]',
	'ytd-mini-guide-entry-renderer a[href*="shorts"]',
	'ytd-compact-video-renderer a[href*="/shorts/"]'
];

const SHORT_KEYWORDS = ['shorts', 'short', 'courtes', 'court'];
const HIDDEN_ATTR = 'data-no-shorts-hidden';
const VIDEO_GUARD_ATTR = 'data-no-shorts-guarded';
const VIDEO_OVERLAY_ATTR = 'data-no-shorts-overlay-id';
const VIDEO_CANDIDATE_SELECTORS = [
	'ytd-video-renderer',
	'ytd-grid-video-renderer',
	'ytd-compact-video-renderer',
	'ytd-rich-item-renderer'
];

const FALLBACK_SETTINGS = {
	blockShortsSections: true,
	hideShortVideoTiles: true,
	minVideoLengthSeconds: 60,
	blockPlayback: true,
	showOverlayMessage: true,
	overlayMessage: 'Lecture bloquée : vidéo trop courte (< 1 minute).',
	redirectShorts: true
};

const SETTINGS_MANAGER = window.NoShortsSharedSettings ?? null;
let activeSettings = SETTINGS_MANAGER?.DEFAULTS ? { ...SETTINGS_MANAGER.DEFAULTS } : { ...FALLBACK_SETTINGS };
let extensionReady = false;
const SHORT_LINK_SELECTOR = 'a[href^="/shorts/"], a[href*="youtube.com/shorts"]';

function normalizeSettings(raw = {}) {
	if (SETTINGS_MANAGER?.normalize) {
		return SETTINGS_MANAGER.normalize(raw);
	}

	const normalized = {
		...FALLBACK_SETTINGS,
		...raw
	};

	const minSeconds = Number(normalized.minVideoLengthSeconds);
	normalized.minVideoLengthSeconds = Number.isFinite(minSeconds)
		? Math.min(Math.max(minSeconds, 10), 600)
		: FALLBACK_SETTINGS.minVideoLengthSeconds;

	normalized.blockShortsSections = Boolean(normalized.blockShortsSections);
	normalized.hideShortVideoTiles = Boolean(normalized.hideShortVideoTiles);
	normalized.blockPlayback = Boolean(normalized.blockPlayback);
	normalized.showOverlayMessage = Boolean(normalized.showOverlayMessage);
	normalized.overlayMessage = (normalized.overlayMessage || FALLBACK_SETTINGS.overlayMessage).trim();

	return normalized;
}

function setActiveSettings(rawSettings, options = {}) {
	activeSettings = normalizeSettings(rawSettings);

	if (!extensionReady || options.skipEffects) {
		return;
	}

	redirectShortsRoute();
	restoreHiddenElements();
	resetOverlays();
	cleanShorts();
	attachPlaybackGuards();
}

function restoreHiddenElements() {
	document.querySelectorAll(`[${HIDDEN_ATTR}="true"]`).forEach(element => {
		element.style.removeProperty('display');
		element.removeAttribute(HIDDEN_ATTR);
	});
}

function resetOverlays() {
	document.querySelectorAll(`[${VIDEO_OVERLAY_ATTR}]`).forEach(video => {
		const overlayId = video.getAttribute(VIDEO_OVERLAY_ATTR);
		const overlay = overlayId ? document.getElementById(overlayId) : null;
		if (overlay) {
			overlay.remove();
		}
		video.removeAttribute(VIDEO_OVERLAY_ATTR);
	});
}

function hideElement(element) {
	if (!element || element.getAttribute(HIDDEN_ATTR) === 'true') {
		return;
	}

	element.style.setProperty('display', 'none', 'important');
	element.setAttribute(HIDDEN_ATTR, 'true');

	const parentSection = element.closest('ytd-rich-section-renderer, ytd-rich-grid-row');
	if (parentSection && parentSection.getAttribute(HIDDEN_ATTR) !== 'true') {
		parentSection.style.setProperty('display', 'none', 'important');
		parentSection.setAttribute(HIDDEN_ATTR, 'true');
	}
}

function shouldHideByText(element) {
	const text = element.innerText?.toLowerCase() ?? '';
	return SHORT_KEYWORDS.some(keyword => text.includes(keyword));
}

function getDurationFromTimestamp(text) {
	if (!text) {
		return null;
	}

	const match = text.replace(/\s/g, '').match(/(\d+:)*\d+/);
	if (!match) {
		return null;
	}

	const parts = match[0].split(':').map(Number);
	if (parts.some(Number.isNaN)) {
		return null;
	}

	return parts.reverse().reduce((seconds, value, index) => seconds + value * 60 ** index, 0);
}

function getDurationFromAria(text) {
	if (!text) {
		return null;
	}

	const unitMap = {
		hour: 3600,
		hours: 3600,
		heure: 3600,
		heures: 3600,
		minute: 60,
		minutes: 60,
		seconde: 1,
		secondes: 1,
		second: 1,
		seconds: 1
	};

	let total = 0;
	const matches = text.matchAll(/(\d+)\s+([a-z]+)/gi);
	for (const [, value, unitRaw] of matches) {
		const unit = unitMap[unitRaw.toLowerCase()];
		if (unit) {
			total += Number(value) * unit;
		}
	}

	return total || null;
}

function getVideoDurationSeconds(candidate) {
	const overlay = candidate.querySelector('ytd-thumbnail-overlay-time-status-renderer');
	const spanText = overlay?.textContent ?? '';
	const ariaLabel = overlay?.getAttribute('aria-label') ?? '';

	return (
		getDurationFromTimestamp(spanText) ??
		getDurationFromTimestamp(ariaLabel) ??
		getDurationFromAria(ariaLabel)
	);
}

function isTooShort(candidate) {
	const duration = getVideoDurationSeconds(candidate);
	return typeof duration === 'number' && duration > 0 && duration < activeSettings.minVideoLengthSeconds;
}

function cleanShorts(root = document) {
	if (!root) {
		return;
	}

	if (activeSettings.blockShortsSections) {
		const nodes = root.querySelectorAll(SHORT_SELECTORS.join(','));
		nodes.forEach(hideElement);
		hideShortGridRows(root);
	}

	if (activeSettings.hideShortVideoTiles) {
		const videoCandidates = root.querySelectorAll(VIDEO_CANDIDATE_SELECTORS.join(','));
		videoCandidates.forEach(candidate => {
			if (candidate.getAttribute(HIDDEN_ATTR) === 'true') {
				return;
			}

			const hasShortLink = candidate.querySelector('a[href*="/shorts/"]');
			if (hasShortLink || shouldHideByText(candidate) || isTooShort(candidate)) {
				hideElement(candidate);
			}
		});
	}
}

function hideShortGridRows(root) {
	const rows = root.querySelectorAll('ytd-rich-grid-row');
	rows.forEach(row => {
		if (row.getAttribute(HIDDEN_ATTR) === 'true') {
		 return;
		}

		const hasShortLink = row.querySelector(SHORT_LINK_SELECTOR);
		if (hasShortLink || shouldHideByText(row)) {
			hideElement(row);
		}
	});
}

function ensureOverlay(video) {
	const existingId = video.getAttribute(VIDEO_OVERLAY_ATTR);
	let overlay = existingId ? document.getElementById(existingId) : null;

	if (!overlay) {
		overlay = document.createElement('div');
		overlay.id = `no-shorts-overlay-${Math.random().toString(36).slice(2)}`;
		overlay.style.position = 'absolute';
		overlay.style.top = '0';
		overlay.style.left = '0';
		overlay.style.width = '100%';
		overlay.style.height = '100%';
		overlay.style.display = 'flex';
		overlay.style.alignItems = 'center';
		overlay.style.justifyContent = 'center';
		overlay.style.background = 'rgba(0, 0, 0, 0.9)';
		overlay.style.color = '#fff';
		overlay.style.fontSize = '1.1rem';
		overlay.style.zIndex = '9999';
		overlay.style.textAlign = 'center';
		overlay.style.padding = '16px';
		overlay.style.boxSizing = 'border-box';
		overlay.textContent = activeSettings.overlayMessage;

		const container = video.parentElement ?? document.body;
		if (container.style.position === '' || container.style.position === 'static') {
			container.style.position = 'relative';
		}
		container.appendChild(overlay);
		video.setAttribute(VIDEO_OVERLAY_ATTR, overlay.id);
	}

	overlay.style.display = 'flex';
	return overlay;
}

function hideOverlay(video) {
	const overlayId = video.getAttribute(VIDEO_OVERLAY_ATTR);
	const overlay = overlayId ? document.getElementById(overlayId) : null;
	if (overlay) {
		overlay.style.display = 'none';
	}
}

function blockVideoPlayback(video) {
	video.pause();
	video.currentTime = 0;
	video.muted = true;
	video.style.visibility = 'hidden';
	video.style.pointerEvents = 'none';

	if (activeSettings.showOverlayMessage) {
		ensureOverlay(video);
	} else {
		hideOverlay(video);
	}
}

function allowVideoPlayback(video) {
	video.style.removeProperty('visibility');
	video.style.removeProperty('pointer-events');
	hideOverlay(video);
}

function shouldBlockVideoPlayback(video) {
	if (!activeSettings.blockPlayback || !video) {
		return false;
	}

	if (location.pathname.startsWith('/shorts')) {
		return true;
	}

	const duration = video.duration;
	return Number.isFinite(duration) && duration > 0 && duration < activeSettings.minVideoLengthSeconds;
}

function updatePlaybackState(video) {
	const shouldBlock = shouldBlockVideoPlayback(video);
	if (shouldBlock) {
		blockVideoPlayback(video);
	} else {
		allowVideoPlayback(video);
	}
	return shouldBlock;
}

function attachPlaybackGuards(root = document) {
	if (!root) {
		return;
	}

	const videos = root.querySelectorAll('video');
	videos.forEach(video => {
		if (video.getAttribute(VIDEO_GUARD_ATTR) === 'true') {
			return;
		}

		video.setAttribute(VIDEO_GUARD_ATTR, 'true');

		const enforce = () => updatePlaybackState(video);

		video.addEventListener('loadedmetadata', enforce);
		video.addEventListener('durationchange', enforce);
		video.addEventListener('play', event => {
			if (shouldBlockVideoPlayback(video)) {
				event.preventDefault();
				event.stopImmediatePropagation();
				blockVideoPlayback(video);
			}
		});

		enforce();
	});
}

function boot() {
	redirectShortsRoute();
	cleanShorts();
	attachPlaybackGuards();
	extensionReady = true;

	const observer = new MutationObserver(mutations => {
		for (const mutation of mutations) {
			for (const node of mutation.addedNodes) {
				if (node.nodeType === Node.ELEMENT_NODE) {
					cleanShorts(node);
					attachPlaybackGuards(node);
				}
			}
		}
	});

	if (document.body) {
		observer.observe(document.body, { childList: true, subtree: true });
	}

	window.addEventListener('yt-navigate-finish', () => {
		redirectShortsRoute();
		cleanShorts();
		attachPlaybackGuards();
	});
}

function waitForDomAndBoot() {
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', boot);
	} else {
		boot();
	}
}

function subscribeToSettingsChanges() {
	if (!chrome?.storage?.onChanged || !SETTINGS_MANAGER?.STORAGE_KEY) {
		return;
	}

	chrome.storage.onChanged.addListener((changes, areaName) => {
		if (areaName !== 'sync') {
			return;
		}

		const change = changes[SETTINGS_MANAGER.STORAGE_KEY];
		if (!change) {
			return;
		}

		setActiveSettings(change.newValue ?? SETTINGS_MANAGER.DEFAULTS);
	});
}

function initializeExtension() {
	if (!SETTINGS_MANAGER?.get) {
		waitForDomAndBoot();
		return;
	}

	SETTINGS_MANAGER.get()
		.then(settings => {
			setActiveSettings(settings, { skipEffects: true });
		})
		.catch(() => {
			setActiveSettings(FALLBACK_SETTINGS, { skipEffects: true });
		})
		.finally(() => {
			waitForDomAndBoot();
		});

	subscribeToSettingsChanges();
}

initializeExtension();

function redirectShortsRoute() {
	if (!activeSettings.redirectShorts || !location.pathname.startsWith('/shorts')) {
		return;
	}

	const segments = location.pathname.split('/').filter(Boolean);
	const shortId = segments[1];
	const target = shortId ? `${location.origin}/watch?v=${shortId}` : `${location.origin}/`;

	location.replace(target);
}
  