// Ad tracking + cookie consent for www.wyrdhollow.com
// ------------------------------------------------------------------------------------------
// Paste your two IDs below. While both are empty, this file does nothing at all
// (no banner, no tracking), so the site works exactly as before.
//
//   GA_ID    – Google Analytics 4 "Measurement ID", looks like "G-ABC123XYZ"
//              (Google Analytics → Admin → Data streams → your web stream).
//   PIXEL_ID – Meta Pixel ID, a long number like "123456789012345"
//              (Meta Events Manager → Data sources → your pixel).
//
// Nothing is loaded until the visitor presses "Accept" on the cookie banner.
// The choice is remembered; "Cookie settings" in the footer lets them change it.
//
// Events sent:
//   play_started (GA4) / PlayStarted (Meta) – someone pressed Start on the Play page.
//   This is the number the ads are judged on.
//   play_returned (GA4) / PlayReturned (Meta) – the same browser started the game again on a later
//   day (play_days = how many different days so far, days_since_first = days since the first play).
//   play_5min, play_15min, play_30min – the game has been open and on screen for that long.
//
// The game's own page (play/index.html) loads this file with data-page="play". There it never shows
// the banner (it would cover the game): it only counts for visitors who already accepted on the site.
//   step_title, step_game_begun, step_letter_read, step_left_home, step_met_pip, step_first_spell,
//   step_quest_1, step_quest_3, step_first_night, step_day_3 – how far a player got in the game
//   (sent by the game itself, each one once per browser; the list is scripts/systems/play_steps.gd).
//   trailer_play – someone pressed Play on the trailer on the home page.
//   email_signup – someone joined the email list on the home page.
//   email_popup_shown – the email sign-up pop-up opened.
// ------------------------------------------------------------------------------------------
(() => {
	const PLAY_PAGE = Boolean(document.currentScript && document.currentScript.dataset.page === "play");
	// On computers the game runs in a frame inside the website, which does the counting itself.
	if (PLAY_PAGE && window.top !== window) return;
	const GA_ID = "G-SYL0TQYTLD";
	const PIXEL_ID = "1718837783293131";
	const HUBSPOT_ID = "343954210"; // HubSpot portal (tracking code from Settings > Tracking code)

	const KEY = "wh-consent"; // "yes" | "no"
	const on = Boolean(GA_ID || PIXEL_ID);
	let loaded = false;
	const queue = []; // events from before the visitor chose

	const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
	const save = (v) => { try { localStorage.setItem(KEY, v); } catch (e) {} };

	function load() {
		if (loaded) return;
		loaded = true;
		if (GA_ID) {
			const s = document.createElement("script");
			s.async = true;
			s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
			document.head.appendChild(s);
			window.dataLayer = window.dataLayer || [];
			window.gtag = function () { window.dataLayer.push(arguments); };
			window.gtag("js", new Date());
			window.gtag("config", GA_ID);
		}
		if (PIXEL_ID) {
			/* Meta's standard pixel loader */
			!function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
			window.fbq("init", PIXEL_ID);
			window.fbq("track", "PageView");
		}
		// HubSpot tracking code (portal 343954210): page views and visits for HubSpot's reports, and it links
		// visits to Owl Post sign-ups. Like the others it only loads after "Accept"; not on the game page.
		if (HUBSPOT_ID && !PLAY_PAGE && !document.getElementById("hs-script-loader")) {
			const h = document.createElement("script");
			h.id = "hs-script-loader";
			h.async = true;
			h.defer = true;
			h.src = "https://js-na3.hs-scripts.com/" + HUBSPOT_ID + ".js";
			document.body.appendChild(h);
		}
		queue.splice(0).forEach((q) => send(q[0], q[1]));
	}

	const META_NAMES = { play_started: "PlayStarted", play_returned: "PlayReturned" };
	function send(name, params) {
		if (GA_ID && window.gtag) window.gtag("event", name, Object.assign({ transport_type: "beacon" }, params || {}));
		if (PIXEL_ID && window.fbq) window.fbq("trackCustom", META_NAMES[name] || name, params || {});
	}

	// ---------- Coming back, and time played ---------------------------------------------------
	// Remembers (in this browser only, and only after "Accept") which days the game was started,
	// so a start on a later day can be counted as a returning player.
	const PLAYS = "wh-plays"; // {first: "YYYY-MM-DD", last: "YYYY-MM-DD", days: n}
	const dayNumber = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000);
	function noteReturn() {
		if (read() !== "yes") return;
		try {
			const d = new Date();
			const today = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
			let p = null;
			try { p = JSON.parse(localStorage.getItem(PLAYS)); } catch (e) {}
			if (!p || !p.first) p = { first: today, last: today, days: 1 };
			else if (p.last !== today) {
				p.days = (p.days || 1) + 1;
				p.last = today;
				window.WHTrack.event("play_returned", { play_days: p.days, days_since_first: Math.max(1, dayNumber(today) - dayNumber(p.first)) });
			}
			localStorage.setItem(PLAYS, JSON.stringify(p));
		} catch (e) {}
	}
	let clock = 0;
	function startClock() {
		if (clock) return;
		let secs = 0;
		const marks = { 300: "play_5min", 900: "play_15min", 1800: "play_30min" };
		clock = setInterval(() => {
			if (document.visibilityState !== "visible") return;
			secs += 5;
			if (marks[secs]) window.WHTrack.event(marks[secs]);
			if (secs >= 1800) clearInterval(clock);
		}, 5000);
	}

	// ---------- The banner ----------------------------------------------------------------------
	function banner() {
		if (document.getElementById("consent")) return;
		const d = document.createElement("div");
		d.id = "consent";
		d.setAttribute("role", "dialog");
		d.setAttribute("aria-label", "Cookies");
		d.innerHTML =
			'<p><b>Cookies?</b> With your OK, WyrdHollow uses Google Analytics, the Meta Pixel and HubSpot to count visits and how many people start the game, so we know which ads work. No names or emails are collected, and the game plays the same either way.</p>' +
			'<div class="consent-btns"><button type="button" data-c="no">No thanks</button><button type="button" data-c="yes" class="yes">Accept</button></div>';
		d.addEventListener("click", (e) => {
			const b = e.target.closest("[data-c]");
			if (!b) return;
			const v = b.dataset.c;
			save(v);
			d.remove();
			if (v === "yes") load();
			else if (loaded) location.reload(); // switch tracking off for this visit too
		});
		document.body.appendChild(d);
	}

	window.WHTrack = {
		active: () => loaded,
		event(name, params) {
			if (!on) return;
			if (loaded) send(name, params);
			else if (read() !== "no") queue.push([name, params]); // sent if they accept later this visit
		},
		// Someone started the game: count it, notice if they have come back, and time the session.
		play() {
			if (!on) return;
			this.event("play_started");
			noteReturn();
			startClock();
		},
		// The game reports a first-session step (e.g. "first_spell"): counted once per browser,
		// and only for visitors who accepted cookies. Nothing about the player is sent.
		step(name) {
			if (!on || read() !== "yes" || !/^[a-z0-9_]{1,30}$/.test(String(name))) return;
			try {
				let done = null;
				try { done = JSON.parse(localStorage.getItem("wh-steps")); } catch (e) {}
				if (!done || typeof done !== "object") done = {};
				if (done[name]) return;
				done[name] = 1;
				localStorage.setItem("wh-steps", JSON.stringify(done));
			} catch (e) {}
			this.event("step_" + name);
		},
		clock: () => { if (on) startClock(); },
		settings: () => { if (on) banner(); },
	};

	if (!on) return;
	const ready = () => {
		document.querySelectorAll("[data-cookie-settings]").forEach((a) => {
			a.hidden = false;
			a.addEventListener("click", (e) => { e.preventDefault(); banner(); });
		});
		const c = read();
		if (PLAY_PAGE) {
			if (c !== "yes") return;
			load();
			// Arriving from the Start button on the site: that press was already counted.
			let counted = null;
			try { counted = sessionStorage.getItem("wh-play-counted"); sessionStorage.removeItem("wh-play-counted"); } catch (e) {}
			if (counted) startClock(); else window.WHTrack.play();
			return;
		}
		if (c === "yes") load();
		else if (c !== "no") banner();
	};
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
	else ready();
})();
