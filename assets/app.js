import { compose } from "../vendor-studio/composition-engine/index.js";
import { mountMechanism } from "../vendor-studio/advanced-creative-library/index.js";
import { captureRects, playFlip } from "../vendor-studio/advanced-creative-library/engines/flip-core.js";

const DATA = window.ALEEM_DATA;
if (DATA) {
  const SUPPORTED_LANGS = ["en", "fr", "ar"];
  const CURRENCIES = DATA.config.currencies;
  const ARROW_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/></svg>';
  const ARROW_LEFT_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 6 5 12 11 18"/></svg>';

  let activeCleanups = [];
  let audioCtx = null;
  let activeOsc = null;

  function detectLang() {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get("lang");
    if (urlLang && SUPPORTED_LANGS.includes(urlLang)) {
      localStorage.setItem("aleem_lang", urlLang);
      return urlLang;
    }
    const stored = localStorage.getItem("aleem_lang");
    if (stored && SUPPORTED_LANGS.includes(stored)) return stored;
    return "en";
  }

  let currentLang = detectLang();
  let currentCurrency = localStorage.getItem("aleem_currency") || "USD";
  if (!CURRENCIES[currentCurrency]) currentCurrency = "USD";

  function isReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function destroyActiveEffects() {
    activeCleanups.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
    activeCleanups = [];
  }

  function trackHandle(handle) {
    if (handle && typeof handle.destroy === "function") {
      activeCleanups.push(() => handle.destroy());
    }
  }

  function applyLangMeta(lang) {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }

  function formatMoney(usdAmount) {
    const cur = CURRENCIES[currentCurrency];
    const converted = Math.round(usdAmount * cur.rate);
    const formatted = converted.toLocaleString("en-US");
    if (currentCurrency === "EUR") return `<span class="ltr-inline tabular">${formatted} ${cur.symbol}</span>`;
    return `<span class="ltr-inline tabular">${cur.symbol}${formatted}</span>`;
  }

  function localizeBookHours(raw, lang) {
    if (raw === "Advanced") {
      if (lang === "fr") return "Niveau avancé";
      if (lang === "ar") return "مستوى متقدم";
      return "Advanced";
    }
    if (lang === "ar") return raw.replace("h+", "+ ساعة").replace("h", " ساعة").replace("-", " إلى ");
    if (lang === "fr") return raw.replace("h+", " h+").replace("h", " h").replace("-", " à ");
    return raw;
  }

  function buildWhatsAppUrl(text) {
    return `https://wa.me/${DATA.config.whatsappNumber}?text=${encodeURIComponent(text)}`;
  }

  function pageHref(file, extraQuery) {
    const base = `${file}?lang=${currentLang}`;
    return extraQuery ? `${base}&${extraQuery}` : base;
  }

  function renderBtn(opts) {
    const variant = opts.variant || "primary";
    const classes = ["btn", `btn-${variant}`];
    if (opts.compact) classes.push("btn-compact");
    if (opts.extraClass) classes.push(opts.extraClass);
    const idAttr = opts.id ? ` id="${opts.id}"` : "";
    const extraAttrs = opts.attrs ? ` ${opts.attrs}` : "";
    const inner = `<span class="btn-label">${opts.label}</span><span class="btn-orb" aria-hidden="true">${ARROW_SVG}</span>`;
    if (opts.href) {
      const target = opts.external ? ' target="_blank" rel="noopener"' : "";
      return `<a class="${classes.join(" ")}" data-magnetic href="${opts.href}"${idAttr}${target}${extraAttrs}>${inner}</a>`;
    }
    const type = opts.type || "button";
    return `<button type="${type}" class="${classes.join(" ")}" data-magnetic${idAttr}${extraAttrs}>${inner}</button>`;
  }

  function renderAudioButton(tc, lbl) {
    return `
      <button type="button" class="audio-pill" data-freq="${tc.freq}" data-playing="false">
        <span class="audio-eq" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
        <span class="audio-pill-text">${lbl.listenSample}</span>
      </button>
    `;
  }

  function playDemoTone(btn, freq, labels) {
    const resetAll = () => {
      document.querySelectorAll(".audio-pill").forEach((b) => {
        b.dataset.playing = "false";
        const span = b.querySelector(".audio-pill-text");
        if (span) span.textContent = labels.listenSample;
      });
    };
    const wasPlaying = btn.dataset.playing === "true";
    if (activeOsc) {
      try {
        activeOsc.stop();
      } catch {}
      activeOsc = null;
      resetAll();
      if (wasPlaying) return;
    }
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) audioCtx = new AudioContextCtor();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq || 260;
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.04, audioCtx.currentTime + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 2.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 2.5);
      activeOsc = osc;
      btn.dataset.playing = "true";
      const labelSpan = btn.querySelector(".audio-pill-text");
      if (labelSpan) labelSpan.textContent = labels.stopSample;
      osc.onended = () => {
        activeOsc = null;
        resetAll();
      };
    } catch {}
  }

  function initScrollProgress() {
    const bar = document.getElementById("scroll-progress-bar");
    if (!bar) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / max));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
    activeCleanups.push(() => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    });
  }

  function initScrollReveals(scope) {
    const nodes = [...scope.querySelectorAll("[data-scroll-reveal]")];
    if (!nodes.length) return;
    if (isReducedMotion() || typeof IntersectionObserver !== "function") {
      nodes.forEach((n) => n.classList.add("is-revealed"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -4% 0px" }
    );
    nodes.forEach((n) => io.observe(n));
    activeCleanups.push(() => io.disconnect());
  }

  function initRotators(scope) {
    if (isReducedMotion()) return;
    scope.querySelectorAll("[data-rotator-words]").forEach((el) => {
      const words = (el.getAttribute("data-rotator-words") || "")
        .split("|")
        .map((w) => w.trim())
        .filter(Boolean);
      if (words.length < 2) return;
      let idx = 0;
      const timer = window.setInterval(() => {
        el.classList.add("is-swapping");
        window.setTimeout(() => {
          idx = (idx + 1) % words.length;
          el.textContent = words[idx];
          el.classList.remove("is-swapping");
        }, 210);
      }, 3000);
      activeCleanups.push(() => window.clearInterval(timer));
    });
  }

  async function mountGlobalShellMotion() {
    const nav = document.getElementById("aleem-main-nav");
    if (nav) {
      trackHandle(
        await mountMechanism("interaction-fluid-indicator", nav, {
          variant: "glass-nav-pill",
          accentColor: "#b84a2e",
          durationMs: 170
        })
      );
    }
    const langDock = document.getElementById("aleem-lang-dock");
    if (langDock) {
      trackHandle(
        await mountMechanism("interaction-fluid-indicator", langDock, {
          variant: "glass-nav-pill",
          accentColor: "#d8a142",
          durationMs: 160
        })
      );
    }
    const header = document.querySelector(".site-header");
    if (header) {
      trackHandle(
        await mountMechanism("physics-magnetic-field", header, {
          variant: "tactile-pill",
          selector: ".btn, .lang-btn",
          strength: 8,
          radius: 95
        })
      );
    }
    const main = document.getElementById("main-content");
    if (main) {
      trackHandle(
        await mountMechanism("physics-magnetic-field", main, {
          variant: "tactile-pill",
          selector: ".btn, .icon-circle-btn",
          strength: 10,
          radius: 110
        })
      );
    }
    trackHandle(
      await mountMechanism("transition-seamless-scene", document.body, {
        variant: "ink-curtain-wipe",
        curtainColor: "#062c27",
        durationMs: 360,
        bindLinks: true
      })
    );
  }

  function renderHeaderFooter() {
    const t = DATA.ui[currentLang];
    const page = document.body.dataset.page || "home";
    const navItems = [
      { id: "home", file: "index.html", label: t.nav.home },
      { id: "programs", file: "programs.html", label: t.nav.programs },
      { id: "calendar", file: "calendar-pricing.html", label: t.nav.calendar },
      { id: "cairo", file: "study-in-cairo.html", label: t.nav.cairo },
      { id: "teachers", file: "teachers.html", label: t.nav.teachers },
      { id: "guides", file: "guides-cairo.html", label: t.nav.guides }
    ];

    const headerMount = document.getElementById("site-header-mount");
    if (headerMount) {
      headerMount.innerHTML = `
        <a class="skip-link" href="#main-content">${t.skipLink}</a>
        <header class="site-header">
          <div class="container header-inner">
            <a class="brand-link" href="${pageHref("index.html")}" aria-label="${t.brandName}">
              <img class="brand-logo" src="assets/media/logo-aleem.png" alt="${t.brandName}" width="208" height="44">
            </a>
            <nav class="main-nav" id="aleem-main-nav" aria-label="Primary">
              ${navItems
                .map(
                  (n) =>
                    `<a href="${pageHref(n.file)}" data-fluid-item ${page === n.id ? 'aria-current="page" data-active="true"' : ""}>${n.label}</a>`
                )
                .join("")}
            </nav>
            <div class="header-controls">
              <div class="lang-dock" id="aleem-lang-dock" role="group" aria-label="Language">
                <button type="button" class="lang-btn" data-fluid-item data-set-lang="en" aria-pressed="${currentLang === "en"}" ${currentLang === "en" ? 'data-active="true"' : ""}>EN</button>
                <button type="button" class="lang-btn" data-fluid-item data-set-lang="fr" aria-pressed="${currentLang === "fr"}" ${currentLang === "fr" ? 'data-active="true"' : ""}>FR</button>
                <button type="button" class="lang-btn" data-fluid-item data-set-lang="ar" aria-pressed="${currentLang === "ar"}" ${currentLang === "ar" ? 'data-active="true"' : ""}>عربي</button>
              </div>
              ${renderBtn({
                href: pageHref("find-program.html"),
                label: t.nav.cta,
                variant: "primary",
                compact: true,
                extraClass: "header-cta-desktop"
              })}
              <button type="button" class="menu-toggle" id="open-mobile-menu" aria-label="Menu" aria-expanded="false" aria-controls="mobile-drawer">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
              </button>
            </div>
          </div>
        </header>
        <div class="mobile-drawer" id="mobile-drawer" aria-hidden="true">
          <div class="mobile-drawer-panel" role="dialog" aria-modal="true" aria-label="Navigation">
            <div class="mobile-drawer-head">
              <img class="brand-logo" src="assets/media/logo-aleem.png" alt="${t.brandName}" width="160" height="34">
              <button type="button" class="menu-toggle" id="close-mobile-menu" aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
              </button>
            </div>
            <nav class="mobile-nav-list">
              ${navItems.map((n) => `<a href="${pageHref(n.file)}" ${page === n.id ? 'aria-current="page"' : ""}>${n.label}</a>`).join("")}
              <a href="${pageHref("reviews.html")}" ${page === "reviews" ? 'aria-current="page"' : ""}>${t.nav.reviews}</a>
              <a href="${pageHref("apply.html")}" ${page === "apply" ? 'aria-current="page"' : ""}>${t.nav.apply}</a>
            </nav>
            ${renderBtn({ href: pageHref("find-program.html"), label: t.nav.cta, variant: "primary" })}
          </div>
        </div>
      `;
    }

    const footerMount = document.getElementById("site-footer-mount");
    if (footerMount) {
      const waMsg =
        currentLang === "ar"
          ? "السلام عليكم، أود الاستفسار عن الدورات القادمة في مركز عليم."
          : currentLang === "fr"
            ? "Bonjour Aleem Centre, je souhaite des informations sur les prochaines sessions."
            : "Hello Aleem Centre, I would like information about upcoming sessions.";

      footerMount.innerHTML = `
        <footer class="site-footer">
          <div class="container">
            <div class="footer-grid">
              <div>
                <a class="footer-brand-plaque" href="${pageHref("index.html")}" aria-label="${t.brandName}">
                  <img src="assets/media/logo-aleem.png" alt="${t.brandName}" width="171" height="36">
                </a>
                <p style="color: var(--ink-on-dark-muted); font-size: 0.94rem;">${t.footer.aboutText}</p>
              </div>
              <div>
                <div class="footer-heading">${t.footer.exploreTitle}</div>
                <ul class="footer-links">
                  <li><a href="${pageHref("find-program.html")}">${t.nav.cta}</a></li>
                  <li><a href="${pageHref("programs.html")}">${t.nav.programs}</a></li>
                  <li><a href="${pageHref("calendar-pricing.html")}">${t.nav.calendar}</a></li>
                  <li><a href="${pageHref("study-in-cairo.html")}">${t.nav.cairo}</a></li>
                  <li><a href="${pageHref("teachers.html")}">${t.nav.teachers}</a></li>
                  <li><a href="${pageHref("guides-cairo.html")}">${t.nav.guides}</a></li>
                  <li><a href="${pageHref("reviews.html")}">${t.nav.reviews}</a></li>
                </ul>
              </div>
              <div>
                <div class="footer-heading">${t.footer.contactTitle}</div>
                <ul class="footer-links">
                  <li style="color: var(--ink-on-dark-muted); font-size: 0.92rem;">${DATA.config.address[currentLang]}</li>
                  <li style="color: var(--ink-on-dark-muted); font-size: 0.88rem;">${DATA.config.hours[currentLang]}</li>
                  <li><a href="${buildWhatsAppUrl(waMsg)}" target="_blank" rel="noopener">WhatsApp: <span class="ltr-inline tabular">${DATA.config.whatsappDisplay}</span></a></li>
                  <li><a href="mailto:${DATA.config.email}"><span class="ltr-inline">${DATA.config.email}</span></a></li>
                  <li style="margin-top: 10px;">
                    ${renderBtn({ href: pageHref("apply.html"), label: t.nav.apply, variant: "on-dark", compact: true })}
                  </li>
                </ul>
              </div>
            </div>
            <div class="footer-bottom">
              <span>${t.footer.copyright}</span>
              <span class="tabular">${t.footer.colophon}</span>
            </div>
          </div>
        </footer>
        <div class="mobile-sticky-bar">
          ${renderBtn({ href: pageHref("find-program.html"), label: t.nav.cta, variant: "primary", compact: true })}
          ${renderBtn({ href: pageHref("apply.html"), label: t.nav.apply, variant: "secondary", compact: true })}
        </div>
      `;
    }

    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextLang = btn.getAttribute("data-set-lang");
        if (nextLang && nextLang !== currentLang) {
          currentLang = nextLang;
          localStorage.setItem("aleem_lang", currentLang);
          const url = new URL(window.location.href);
          url.searchParams.set("lang", currentLang);
          window.history.replaceState({}, "", url.toString());
          boot();
        }
      });
    });

    const drawer = document.getElementById("mobile-drawer");
    const openBtn = document.getElementById("open-mobile-menu");
    const closeBtn = document.getElementById("close-mobile-menu");
    if (drawer && openBtn && closeBtn) {
      const setOpen = (open) => {
        drawer.classList.toggle("is-open", open);
        drawer.setAttribute("aria-hidden", String(!open));
        openBtn.setAttribute("aria-expanded", String(open));
        if (open) closeBtn.focus();
        else openBtn.focus();
      };
      openBtn.addEventListener("click", () => setOpen(true));
      closeBtn.addEventListener("click", () => setOpen(false));
      drawer.addEventListener("click", (e) => {
        if (e.target === drawer) setOpen(false);
      });
      const onEsc = (e) => {
        if (e.key === "Escape" && drawer.classList.contains("is-open")) setOpen(false);
      };
      document.addEventListener("keydown", onEsc);
      activeCleanups.push(() => document.removeEventListener("keydown", onEsc));
    }
  }

  /* ============================================================
     PAGE 1 : INDEX.HTML : PORTAIL ARCHITECTURAL (3 ACTES COURTS)
     ============================================================ */
  async function renderHome() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const t = DATA.ui[currentLang];
    const h = t.home;
    const lbl = t.labels;
    const waText =
      currentLang === "ar"
        ? "السلام عليكم، أود معرفة مواعيد الدورات القادمة في مركز عليم."
        : currentLang === "fr"
          ? "Bonjour, je voudrais connaître les prochaines dates de session à Aleem Centre."
          : "Hello, I would like to know the upcoming session dates at Aleem Centre.";
    const firstRotator = h.rotatorWords.split("|")[0];

    main.innerHTML = `
      <section class="hero-section">
        <div class="container hero-grid">
          <div class="hero-copy-col">
            <h1 class="hero-title">
              <span id="home-hero-k1">${h.titleLine1}</span>
              <span class="hero-rotator" data-rotator-words="${h.rotatorWords}">${firstRotator}</span>
              <span id="home-hero-k2">${h.titleLine2}</span>
            </h1>
            <p class="hero-lead">${h.lead}</p>
            <div class="hero-actions">
              ${renderBtn({ href: pageHref("find-program.html"), label: h.ctaPrimary, variant: "primary" })}
              ${renderBtn({ href: pageHref("programs.html"), label: t.nav.programs, variant: "secondary" })}
            </div>
            <p class="hero-subnote">
              ${h.waPrefix} <a href="${buildWhatsAppUrl(waText)}" target="_blank" rel="noopener">${h.waLink}</a>
            </p>
            <div class="hero-ministry-crest">
              <img src="assets/media/ministry-badge.png" alt="${h.ministryCaption}" width="40" height="50">
              <div class="hero-ministry-text">
                <strong>${h.ministryCaption}</strong>
                <span class="tabular">${DATA.config.address[currentLang]}</span>
              </div>
            </div>
          </div>

          <aside class="hero-optical-chamber" aria-label="${t.brandName}">
            <div class="hero-optical-bg" id="home-fluted-glass" aria-hidden="true"></div>
            <div class="hero-optical-top">
              <span class="intake-capsule tabular">${h.showcaseNextIntake}</span>
            </div>
            <div class="hero-3d-plate" id="home-3d-edition">
              <img data-depth="1.1" src="${DATA.programs[0].image}" alt="${DATA.programs[0][currentLang].name}" width="175" height="196">
              <div data-depth="0.5" style="text-align: center;">
                <div style="font-weight: 600; font-size: 1rem; color: var(--ink-on-dark);">${DATA.programs[0][currentLang].name}</div>
                <div class="tabular" style="font-size: 0.84rem; color: var(--accent-brass); margin-top: 3px;">${DATA.programs[0][currentLang].levelSpan}</div>
              </div>
            </div>
            <div class="hero-optical-footer">
              <span style="font-size: 0.86rem; color: var(--ink-on-dark-muted);">${h.opticalTag}</span>
              ${renderBtn({ href: pageHref("calendar-pricing.html"), label: h.ctaSecondary, variant: "on-dark", compact: true })}
            </div>
          </aside>
        </div>
      </section>

      <section class="section section-nile">
        <div class="container arch-manifesto-grid">
          <figure class="arch-portal-shell" id="home-arch-portal">
            <img data-portal-media src="assets/media/editorial-courtyard.jpg" alt="${h.archCaption}" loading="lazy" width="1200" height="900">
            <figcaption class="arch-portal-caption">${h.archCaption}</figcaption>
          </figure>
          <div>
            <p class="manifesto-scrub" id="home-manifesto-scrub">${h.manifesto}</p>
            <div class="manifesto-facts">
              ${h.manifestoFacts
                .map(
                  (f) => `
                <div>
                  <div class="manifesto-fact-val tabular">${f.val}</div>
                  <div class="manifesto-fact-desc">${f.desc}</div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        </div>
      </section>

      <section class="section section-alabaster">
        <div class="container">
          <div class="section-head">
            <h2 class="section-title">${h.portalsTitle}</h2>
            <p class="section-subtitle">${h.portalsSub}</p>
          </div>
          <div class="portal-bento-grid" id="home-portal-bento">
            ${t.portals
              .map(
                (pt) => `
              <a class="portal-bento-card" data-spot-card data-scroll-reveal data-tone="${pt.tone}" href="${pageHref(pt.file)}">
                <div class="portal-card-head">
                  <span class="portal-meta-pill tabular"><span class="tone-dot" data-tone="${pt.tone}" aria-hidden="true"></span>${pt.meta}</span>
                  <span class="portal-card-orb" aria-hidden="true">${ARROW_SVG}</span>
                </div>
                <div>
                  <h3 style="font-size: 1.42rem; margin-bottom: 8px;">${pt.title}</h3>
                  <p style="color: var(--ink-secondary); font-size: 0.94rem;">${pt.desc}</p>
                </div>
              </a>
            `
              )
              .join("")}
          </div>
        </div>
      </section>
    `;

    const c = await compose(document, {
      version: 2,
      id: "aleem-home-v2",
      name: "Aleem Centre Accueil Portail",
      budgets: { maxWebglContexts: 1, targetFps: 60 },
      steps: [
        {
          id: "glass",
          mechanism: "glsl-refraction-glass",
          variant: "fluted-architectural",
          target: "#home-fluted-glass",
          layer: "ground",
          trigger: "load",
          at: 0,
          duration: 1000,
          options: { baseColor: "#062c27", warmLight: "#d8a142", coolLight: "#b84a2e", flutes: 16, ior: 0.36 }
        },
        {
          id: "hero-k1",
          mechanism: "typo-kinetic-choreography",
          variant: "editorial-mask-rise",
          target: "#home-hero-k1",
          layer: "focal",
          trigger: "load",
          at: 0,
          duration: 300,
          options: { duration: 300, stagger: 12 }
        },
        {
          id: "hero-k2",
          mechanism: "typo-kinetic-choreography",
          variant: "editorial-mask-rise",
          target: "#home-hero-k2",
          layer: "focal",
          trigger: "load",
          at: 40,
          duration: 300,
          options: { duration: 300, stagger: 12 }
        },
        {
          id: "card3d",
          mechanism: "spatial-layered-card-3d",
          variant: "editorial-plate",
          target: "#home-3d-edition",
          layer: "focal",
          trigger: "load",
          at: 0,
          duration: 400
        },
        {
          id: "arch",
          mechanism: "cinema-shaped-portal-wipe",
          variant: "roman-arch",
          target: "#home-arch-portal",
          layer: "mid",
          trigger: "scroll-scrub",
          scrollRange: [0.05, 0.78],
          at: 0,
          duration: 850,
          options: { shape: 0, progress: 0.66 }
        },
        {
          id: "manifesto",
          mechanism: "typo-kinetic-choreography",
          variant: "scroll-illumination",
          target: "#home-manifesto-scrub",
          layer: "focal",
          trigger: "scroll-scrub",
          scrollRange: [0.05, 0.78],
          at: 0,
          duration: 850,
          options: { mode: 1, dimOpacity: 0.80 }
        },
        {
          id: "bento-spot",
          mechanism: "interaction-spotlight-border",
          variant: "warm-brass-rim",
          target: "#home-portal-bento",
          layer: "focal",
          trigger: "load",
          at: 0,
          duration: 240,
          options: { color: "#c88732", radius: 320, alpha: 0.16 }
        }
      ]
    });
    trackHandle(c);
  }

  /* ============================================================
     PAGE 2 : PROGRAMS.HTML : CHAPITRES ÉPINGLÉS + FLIP 37 LIVRES
     ============================================================ */
  async function renderPrograms() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const lbl = DATA.ui[currentLang].labels;
    const copy = {
      en: {
        title: "Our 4 study tracks and library of 37 textbooks",
        sub: "Explore each structured pathway below, then filter or switch layout across all 37 classical and modern reference books.",
        booksTitle: "All 37 curriculum books organized by level",
        booksSub: "Filter by discipline or toggle between visual gallery cards and compact index view with FLIP transitions."
      },
      fr: {
        title: "Nos 4 parcours et la bibliothèque des 37 manuels",
        sub: "Parcourez chaque cursus structuré ci-dessous, puis filtrez ou changez de vue sur l'ensemble des 37 ouvrages classiques et contemporains.",
        booksTitle: "Les 37 ouvrages du cursus classés par niveau",
        booksSub: "Filtrez par spécialité ou basculez en FLIP entre la vue cartes galerie et la vue index académique."
      },
      ar: {
        title: "برامجنا الأربعة ومكتبة الكتب المنهجية (37 كتاباً)",
        sub: "تصفح المسارات الأربعة المنظمة، ثم صفِّ الكتب السبعة والثلاثين أو بدّل بين عرض البطاقات وعرض الفهرس.",
        booksTitle: "الكتب المنهجية السبعة والثلاثون حسب المستوى",
        booksSub: "اختر التخصص أو بدّل بسلاسة بين عرض البطاقات وعرض القائمة."
      }
    }[currentLang];

    main.innerHTML = `
      <section class="section section-alabaster">
        <div class="container">
          <div class="section-head">
            <h1 class="section-title" id="prog-hero-h1">${copy.title}</h1>
            <p class="section-subtitle">${copy.sub}</p>
          </div>
          <div class="pinned-chapters-grid" id="prog-chapters">
            <div class="chapter-triggers">
              ${DATA.programs
                .map((p, i) => {
                  const pt = p[currentLang];
                  return `
                  <button type="button" class="chapter-trigger-btn" data-chapter-step="${i}" data-tone="${p.tone}" data-active="${i === 0}">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                      <strong class="font-display" style="font-size: 1.3rem;">${pt.name}</strong>
                      <span class="tone-dot" data-tone="${p.tone}" aria-hidden="true"></span>
                    </div>
                    <span style="font-size: 0.9rem; color: var(--ink-secondary);">${pt.goalDesc}</span>
                    <span class="tabular" style="font-size: 0.85rem; font-weight: 600; color: var(--accent-terracotta);">${pt.priceNote}</span>
                  </button>
                `;
                })
                .join("")}
            </div>
            <div class="chapter-stage-host">
              ${DATA.programs
                .map((p, i) => {
                  const pt = p[currentLang];
                  return `
                  <article class="chapter-visual-panel" data-chapter-visual="${i}" data-tone="${p.tone}" data-active="${i === 0}">
                    <div class="chapter-visual-banner">
                      <div class="chapter-book-3d" data-book-3d>
                        <img data-depth="0.9" src="${p.image}" alt="${pt.name}" loading="lazy">
                      </div>
                      <div>
                        <h2 style="font-size: 1.55rem; color: var(--ink-on-dark); margin-bottom: 6px;">${pt.name}</h2>
                        <p style="font-size: 0.92rem; color: var(--ink-on-dark-muted);">${pt.shortTag}</p>
                        <div style="margin-top: 12px;">
                          <span class="tabular" style="font-size: 0.82rem; color: var(--accent-brass); font-weight: 600;">${lbl.levelGauge} · ${pt.levelSpan}</span>
                          <div class="deck-level-track"><div class="deck-level-fill" style="transform: scaleX(${(p.gaugePct / 100).toFixed(2)});"></div></div>
                        </div>
                      </div>
                    </div>
                    <div class="chapter-visual-body">
                      <p style="color: var(--ink-secondary);">${pt.summary}</p>
                      <div class="stage-meta-row">
                        <div><div class="meta-cell-label">${lbl.hours}</div><div class="meta-cell-val tabular">${pt.pace}</div></div>
                        <div><div class="meta-cell-label">${lbl.format}</div><div class="meta-cell-val">${pt.format}</div></div>
                      </div>
                      <ul class="clean-list">${pt.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
                      <div class="hero-actions" style="margin-top: auto;">
                        ${renderBtn({ href: pageHref("apply.html", "track=" + p.id), label: lbl.enrollTrack, variant: "primary", compact: true })}
                        ${renderBtn({ href: pageHref("calendar-pricing.html"), label: DATA.ui[currentLang].nav.calendar, variant: "secondary", compact: true })}
                      </div>
                    </div>
                  </article>
                `;
                })
                .join("")}
            </div>
          </div>
        </div>
      </section>

      <section class="section section-sand" id="prog-books-host">
        <div class="container">
          <div class="section-head">
            <h2 class="section-title">${copy.booksTitle}</h2>
            <p class="section-subtitle">${copy.booksSub}</p>
          </div>
          <div class="books-controls-row">
            <div class="pill-dock" id="books-filter-dock" role="group" aria-label="Book filters">
              ${[
                { id: "all", label: `${lbl.all} (37)` },
                { id: "beginner", label: lbl.beginner },
                { id: "intermediate", label: lbl.intermediate },
                { id: "advanced", label: lbl.advanced },
                { id: "quranCat", label: lbl.quranCat },
                { id: "islamicCat", label: lbl.islamicCat }
              ]
                .map(
                  (f, idx) =>
                    `<button type="button" class="pill-option" data-fluid-item data-flip-filter="${f.id}" aria-pressed="${idx === 0}" ${idx === 0 ? 'data-active="true"' : ""}>${f.label}</button>`
                )
                .join("")}
            </div>
            <div class="pill-dock" id="books-mode-dock" role="group" aria-label="Layout view">
              <button type="button" class="pill-option" data-fluid-item data-flip-mode="grid" aria-pressed="true" data-active="true">${lbl.viewGallery}</button>
              <button type="button" class="pill-option" data-fluid-item data-flip-mode="list" aria-pressed="false">${lbl.viewIndex}</button>
            </div>
          </div>
          <div class="books-flip-grid" data-flip-grid>
            ${DATA.books
              .map(
                (b) => `
              <article class="book-flip-card" data-flip-item data-cat="${b.group.toLowerCase()}">
                <div style="display:flex; flex-direction:column; gap:6px; flex: 1; min-width: 200px;">
                  <div class="book-ar-title" dir="rtl" lang="ar">${b.ar}</div>
                  <strong style="font-size: 1.06rem; color: var(--ink-primary);">${b.title}</strong>
                  <p style="font-size: 0.9rem; color: var(--ink-secondary);">${b.note[currentLang]}</p>
                </div>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
                  <span class="portal-meta-pill tabular">${localizeBookHours(b.hours, currentLang)}</span>
                  ${renderBtn({
                    href: pageHref("apply.html", "track=" + b.track + "&book=" + encodeURIComponent(b.title)),
                    label: lbl.enrollTrack,
                    variant: "ghost",
                    compact: true
                  })}
                </div>
              </article>
            `
              )
              .join("")}
          </div>
        </div>
      </section>
    `;

    const c = await compose(document, {
      version: 2,
      id: "aleem-programs-v2",
      name: "Aleem Programmes & 37 Livres",
      budgets: { maxWebglContexts: 0, targetFps: 60 },
      steps: [
        { id: "h1", mechanism: "typo-kinetic-choreography", variant: "editorial-mask-rise", target: "#prog-hero-h1", layer: "focal", trigger: "load", at: 0, duration: 300, options: { duration: 300, stagger: 12 } },
        { id: "chap", mechanism: "cinema-pinned-chapters", variant: "editorial-folio", target: "#prog-chapters", layer: "focal", trigger: "load", at: 0, duration: 400, options: { accentColor: "#b84a2e", bindScroll: true } },
        { id: "flip", mechanism: "layout-flip-morph-grid", variant: "index-to-gallery", target: "#prog-books-host", layer: "focal", trigger: "load", at: 0, duration: 460, options: { customGridCss: true } },
        { id: "fdock", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#books-filter-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#b84a2e" } },
        { id: "mdock", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#books-mode-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#14534a" } }
      ]
    });
    trackHandle(c);

    main.querySelectorAll("[data-chapter-step]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (window.innerWidth < 960) {
          main.querySelector(".chapter-stage-host")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      })
    );

    for (const el of main.querySelectorAll("[data-book-3d]")) {
      trackHandle(await mountMechanism("spatial-layered-card-3d", el, { variant: "editorial-plate" }));
    }
  }

  /* ============================================================
     PAGE 3 : CALENDAR-PRICING.HTML : CARTES SCULPTÉES FLIP + STUDIO DEVISES
     ============================================================ */
  async function renderCalendarPricing() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const lbl = DATA.ui[currentLang].labels;
    const copy = {
      en: {
        title: "Session calendar and tuition fees",
        sub: "Filter upcoming monthly and seasonal intakes, then compare Live Online, Cairo Campus and Immersion Stay fees in your preferred currency.",
        calHead: "Upcoming monthly intakes and seasonal intensives",
        allSess: "All sessions (6)",
        monthly: "Monthly intakes",
        intensive: "Seasonal intensives",
        deadline: "Registration closes",
        priceHead: "Tuition fees by study format",
        priceNote: "The 15-minute oral placement check is free before enrollment. Family discount (-15% from 2nd member), quarterly (-12%) and semi-annual (-20%) plans are available.",
        tabs: { online: "Live Online (Zoom)", campus: "Cairo Campus (7th District)", stays: "Cairo Immersion Stays (4 wks)" }
      },
      fr: {
        title: "Calendrier des sessions et tarifs",
        sub: "Filtrez les prochaines rentrées mensuelles et stages intensifs, puis comparez les frais de scolarité En ligne, Campus au Caire et Séjours dans votre devise.",
        calHead: "Prochaines rentrées mensuelles et stages saisonniers",
        allSess: "Toutes les sessions (6)",
        monthly: "Rentrées mensuelles",
        intensive: "Stages intensifs",
        deadline: "Clôture inscriptions",
        priceHead: "Frais de scolarité par format d'étude",
        priceNote: "Le test oral de niveau (15 min) est gratuit avant tout règlement. Remise famille (-15 % dès le 2e membre), engagement trimestre (-12 %) et semestre (-20 %).",
        tabs: { online: "En direct en ligne (Zoom)", campus: "Campus du Caire (Madinat Nasr)", stays: "Séjours d'immersion (4 sem.)" }
      },
      ar: {
        title: "مواعيد الدورات والرسوم الدراسية",
        sub: "صفِّ الدفعات الشهرية والدورات الموسمية القادمة، ثم قارن بين رسوم الدراسة أونلاين أو في مقر القاهرة أو برامج الإقامة بعملتك المفضلة.",
        calHead: "جدول الدفعات الشهرية والدورات المكثفة",
        allSess: "جميع الدورات (6)",
        monthly: "الدفعات الشهرية",
        intensive: "الدورات المكثفة",
        deadline: "آخر موعد للتسجيل",
        priceHead: "الرسوم الدراسية حسب نظام الدراسة",
        priceNote: "اختبار تحديد المستوى الشفهي (15 دقيقة) مجاني قبل السداد. خصم عائلي 15% للفرد الثاني وخصم ربع سنوي 12% ونصف سنوي 20%.",
        tabs: { online: "الدراسة أونلاين (زوم)", campus: "مقر مدينة نصر بالقاهرة", stays: "باقات الإقامة بالقاهرة (4 أسابيع)" }
      }
    }[currentLang];

    let priceTab = "online";

    const pricingData = {
      online: [
        { name: { en: "Small Group Live (max 6)", fr: "Petit groupe en ligne (max 6)", ar: "مجموعة صغيرة أونلاين (حتى 6)" }, hours: { en: "16h / month", fr: "16 h / mois", ar: "16 ساعة / شهر" }, usd: 79, note: { en: "Fixed cohort · 2 sessions/week", fr: "Groupe fixe · 2 séances/sem.", ar: "مجموعة منظمة · حصتان أسبوعياً" } },
        { name: { en: "Private 1-on-1 Starter", fr: "Individuel 1-to-1 Essentiel", ar: "فردي خاص (بداية)" }, hours: { en: "8h / month", fr: "8 h / mois", ar: "8 ساعات / شهر" }, usd: 99, note: { en: "Fits alongside full-time work or school", fr: "Adapté avec un emploi du temps chargé", ar: "مناسب مع العمل أو الدراسة" } },
        { name: { en: "Private 1-on-1 Standard", fr: "Individuel 1-to-1 Régulier", ar: "فردي خاص (قياسي)" }, hours: { en: "16h / month", fr: "16 h / mois", ar: "16 ساعة / شهر" }, usd: 179, note: { en: "Balanced progress (~1 level / 10 wks)", fr: "Rythme équilibré (~1 niveau / 10 sem.)", ar: "توازن ممتاز للتقدم السريع" } },
        { name: { en: "Private 1-on-1 Intensive", fr: "Individuel 1-to-1 Intensif", ar: "فردي خاص (مكثف)" }, hours: { en: "24h / month", fr: "24 h / mois", ar: "24 ساعة / شهر" }, usd: 249, note: { en: "Accelerated Fusha, Quran or Hifz track", fr: "Rythme accéléré Fusha, Coran ou Hifz", ar: "تسريع الفصحى أو حفظ القرآن" } }
      ],
      campus: [
        { name: { en: "Campus Group Level (Fusha / Egyptian)", fr: "Groupe campus (Fusha ou égyptien)", ar: "مجموعة حضورية بالمقر (فصحى أو عامية)" }, hours: { en: "40h / level", fr: "40 h / niveau", ar: "40 ساعة / مستوى" }, usd: 120, note: { en: "4 weeks · Sun-Thu in 7th District", fr: "4 semaines · dim. au jeu. à Madinat Nasr", ar: "4 أسابيع · الأحد للخميس بمدينة نصر" } },
        { name: { en: "Campus Private 1-on-1 Level", fr: "Individuel sur campus", ar: "دروس فردية خاصة بالمقر" }, hours: { en: "40h / level", fr: "40 h / niveau", ar: "40 ساعة / مستوى" }, usd: 300, note: { en: "Custom schedule · Male or female teacher", fr: "Emploi du temps choisi · Professeur H/F", ar: "جدول مخصص · اختيار معلم أو معلمة" } }
      ],
      stays: [
        { name: { en: "Option 1: Campus Essential (4 weeks)", fr: "Formule 1 : Campus Essentiel (4 sem.)", ar: "الباقة 1: الدراسة المكثفة فقط (4 أسابيع)" }, hours: { en: "80h tuition", fr: "80 h de cours", ar: "80 ساعة دراسة" }, usd: 240, note: { en: "20h/wk classes, placement check, certificate and enrollment letter", fr: "20 h/sem. de cours, test, attestation et certificat de niveau", ar: "20 ساعة/أسبوع + اختبار + شهادة + خطاب قيد" } },
        { name: { en: "Option 2: Guided Arrival Stay (4 weeks)", fr: "Formule 2 : Séjour Accompagné (4 sem.)", ar: "الباقة 2: باقة الاستقبال (4 أسابيع)" }, hours: { en: "80h + arrival", fr: "80 h et accueil", ar: "80 ساعة واستقبال" }, usd: 490, note: { en: "Adds airport pickup, local landlord introductions and SIM setup (rent paid directly)", fr: "Inclut accueil aéroport, contact propriétaire vérifié et orientation (loyer réglé à part)", ar: "تشمل استقبال المطار وتنسيق السكن الموثوق والإرشاد (الإيجار يُدفع مباشرة للمالك)" } },
        { name: { en: "Option 3: Total Immersion & Continuity", fr: "Formule 3 : Immersion Complète et Continuité", ar: "الباقة 3: الانغماس الكامل والاستمرارية" }, hours: { en: "88h + 1 mo Zoom", fr: "88 h + 1 mois Zoom", ar: "88 ساعة + شهر زوم" }, usd: 790, note: { en: "Adds 8h private coaching, 2 cultural outings and 1 month online after returning home", fr: "Ajoute 8 h en individuel, 2 sorties culturelles et 1 mois sur Zoom au retour", ar: "تضيف 8 ساعات فردية وجولتين ثقافيتين وشهراً أونلاين بعد العودة" } }
      ]
    };

    main.innerHTML = `
      <section class="section section-alabaster" id="cal-sessions-host">
        <div class="container">
          <div class="section-head">
            <h1 class="section-title" id="cal-hero-h1">${copy.title}</h1>
            <p class="section-subtitle">${copy.sub}</p>
          </div>
          <div class="section-head-row" style="margin-bottom: 24px;">
            <h2 style="font-size: 1.55rem;">${copy.calHead}</h2>
            <div class="pill-dock" id="cal-filter-dock" role="group" aria-label="Session filters">
              <button type="button" class="pill-option" data-fluid-item data-flip-filter="all" aria-pressed="true" data-active="true">${copy.allSess}</button>
              <button type="button" class="pill-option" data-fluid-item data-flip-filter="monthly" aria-pressed="false">${copy.monthly}</button>
              <button type="button" class="pill-option" data-fluid-item data-flip-filter="intensive" aria-pressed="false">${copy.intensive}</button>
            </div>
          </div>
          <div class="sessions-flip-grid" id="cal-sessions-grid" data-flip-grid>
            ${DATA.sessions
              .map(
                (s) => `
              <article class="session-sculpt-card" data-flip-item data-spot-card data-cat="${s.category}">
                <div>
                  <div class="session-card-top" style="margin-bottom: 14px;">
                    <span class="portal-meta-pill">${s[currentLang].seasonTag}</span>
                    <span class="status-pill ${s.statusType === "warm" ? "is-warm" : ""}">${s[currentLang].status}</span>
                  </div>
                  <h3 style="font-size: 1.32rem; margin-bottom: 8px;">${s[currentLang].name}</h3>
                  <div class="tabular" style="font-weight: 600; color: var(--accent-jade); margin-bottom: 4px;">${s[currentLang].dates}</div>
                  <div style="font-size: 0.9rem; color: var(--ink-secondary);">${s[currentLang].format} · <span class="tabular">${s[currentLang].durationLabel}</span></div>
                </div>
                <div>
                  <div style="display:flex; justify-content:space-between; font-size: 0.82rem; color: var(--ink-muted); margin-bottom: 6px;">
                    <span>${copy.deadline}</span>
                    <span class="tabular" style="font-weight: 600; color: var(--ink-primary);">${s[currentLang].deadline}</span>
                  </div>
                  <div class="intake-meter" aria-hidden="true"><div class="intake-meter-fill" style="width: ${s.fillPct}%;"></div></div>
                </div>
                <div>
                  ${renderBtn({ href: pageHref("apply.html", "session=" + s.id), label: lbl.reserveSeat, variant: "primary", compact: true })}
                </div>
              </article>
            `
              )
              .join("")}
          </div>
        </div>
      </section>

      <section class="section section-nile">
        <div class="container">
          <div class="section-head-row">
            <div>
              <h2 class="section-title">${copy.priceHead}</h2>
              <p class="section-subtitle" style="color: var(--ink-on-dark-muted);">${copy.priceNote}</p>
            </div>
            <div class="pill-dock" id="cal-currency-dock" role="group" aria-label="Currency">
              ${Object.keys(CURRENCIES)
                .map(
                  (c) =>
                    `<button type="button" class="pill-option" data-fluid-item data-cur="${c}" aria-pressed="${currentCurrency === c}" ${currentCurrency === c ? 'data-active="true"' : ""}>${c}</button>`
                )
                .join("")}
            </div>
          </div>

          <div style="margin-bottom: 28px;">
            <div class="pill-dock" id="cal-format-dock" role="group" aria-label="Study formats">
              ${Object.keys(copy.tabs)
                .map(
                  (tk) =>
                    `<button type="button" class="pill-option" data-fluid-item data-pt="${tk}" aria-pressed="${priceTab === tk}" ${priceTab === tk ? 'data-active="true"' : ""}>${copy.tabs[tk]}</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="tuition-grid" id="cal-tuition-grid"></div>
        </div>
      </section>
    `;

    const tuitionGrid = document.getElementById("cal-tuition-grid");
    let tuition3DHandles = [];
    async function paintTuition() {
      tuition3DHandles.forEach((h) => { try { h.destroy(); } catch {} });
      tuition3DHandles = [];
      const rows = pricingData[priceTab];
      tuitionGrid.innerHTML = rows
        .map(
          (row) => `
        <article class="tuition-sculpt-card" data-tuition-3d>
          <div>
            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:12px; flex-wrap:wrap; margin-bottom: 12px;">
              <h3 style="font-size: 1.38rem; color: var(--ink-on-dark);">${row.name[currentLang]}</h3>
              <span class="tabular" style="font-size: 0.88rem; color: var(--accent-brass); font-weight: 600;">${row.hours[currentLang]}</span>
            </div>
            <div class="tuition-amount" data-depth="0.7">${formatMoney(row.usd)}</div>
            <p style="margin-top: 12px; font-size: 0.94rem; color: var(--ink-on-dark-muted);">${row.note[currentLang]}</p>
          </div>
          <div>
            ${renderBtn({
              href: pageHref("apply.html", "track=" + (priceTab === "stays" ? "cairo" : "fusha")),
              label: lbl.enrollTrack,
              variant: "on-dark",
              compact: true
            })}
          </div>
        </article>
      `
        )
        .join("");

      for (const el of tuitionGrid.querySelectorAll("[data-tuition-3d]")) {
        const h = await mountMechanism("spatial-layered-card-3d", el, { variant: "editorial-plate" });
        tuition3DHandles.push(h);
        trackHandle(h);
      }
      trackHandle(
        await mountMechanism("physics-magnetic-field", tuitionGrid, {
          variant: "tactile-pill",
          selector: ".btn",
          strength: 10,
          radius: 100
        })
      );
    }

    await paintTuition();

    main.querySelectorAll("[data-pt]").forEach((btn) =>
      btn.addEventListener("click", () => {
        priceTab = btn.dataset.pt;
        main.querySelectorAll("[data-pt]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        paintTuition();
      })
    );
    main.querySelectorAll("[data-cur]").forEach((btn) =>
      btn.addEventListener("click", () => {
        currentCurrency = btn.dataset.cur;
        localStorage.setItem("aleem_currency", currentCurrency);
        main.querySelectorAll("[data-cur]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        paintTuition();
      })
    );

    const c = await compose(document, {
      version: 2,
      id: "aleem-calendar-v2",
      name: "Aleem Calendrier & Tarifs",
      budgets: { maxWebglContexts: 0, targetFps: 60 },
      steps: [
        { id: "h1", mechanism: "typo-kinetic-choreography", variant: "editorial-mask-rise", target: "#cal-hero-h1", layer: "focal", trigger: "load", at: 0, duration: 300, options: { duration: 300, stagger: 12 } },
        { id: "flip", mechanism: "layout-flip-morph-grid", variant: "snappy-filter", target: "#cal-sessions-host", layer: "focal", trigger: "load", at: 0, duration: 360, options: { customGridCss: true } },
        { id: "spot", mechanism: "interaction-spotlight-border", variant: "warm-brass-rim", target: "#cal-sessions-grid", layer: "focal", trigger: "load", at: 0, duration: 200, options: { color: "#c88732", alpha: 0.16 } },
        { id: "f1", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#cal-filter-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#b84a2e" } },
        { id: "f2", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#cal-currency-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#d8a142" } },
        { id: "f3", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#cal-format-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#d8a142" } }
      ]
    });
    trackHandle(c);
  }

  /* ============================================================
     PAGE 4 : STUDY-IN-CAIRO.HTML : ARCHE + FILMSTRIP + CONFIGURATEUR PILULES
     ============================================================ */
  async function renderCairoStay() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const lbl = DATA.ui[currentLang].labels;
    const copy = {
      en: {
        title: "Study in Cairo: immersion stays in the 7th District",
        sub: "Land at Cairo Airport, settle near our Hafez Badawi Street campus, study 20 hours a week and keep your classes running on Zoom after returning home.",
        filmTitle: "Your 4-stage journey from home to Cairo and back",
        calcTitle: "Estimate your Cairo study stay",
        durLabel: "Duration",
        tierLabel: "Support formula",
        houseLabel: "Partner housing estimate (paid directly to the landlord)",
        aleemTotal: "Tuition and arrival support (Aleem Centre)",
        houseTotal: "Estimated local partner rent (paid directly to landlord)",
        cta: "Request this custom stay plan",
        durs: [{ w: 2, t: "2 weeks (40h)", mult: 0.6 }, { w: 4, t: "4 weeks (80h)", mult: 1 }, { w: 12, t: "12 weeks (-12%)", mult: 2.65 }],
        tiers: [{ id: "essential", t: "Campus Essential ($240/4w)", base: 240 }, { id: "serenity", t: "Guided Arrival ($490/4w)", base: 490 }, { id: "total", t: "Total Immersion + Zoom ($790/4w)", base: 790 }],
        houses: [{ id: "own", t: "Own housing", mo: 0 }, { id: "shared", t: "Shared flat (~$200/mo)", mo: 200 }, { id: "private", t: "Private flat (~$450/mo)", mo: 450 }]
      },
      fr: {
        title: "Étudier au Caire : séjours d'immersion à Madinat Nasr",
        sub: "Arrivez à l'aéroport du Caire, installez-vous près de la rue Hafez Badawi, suivez 20 h par semaine et poursuivez sur Zoom à votre retour.",
        filmTitle: "Les 4 étapes de votre séjour, de chez vous au Caire puis au retour",
        calcTitle: "Calculer le budget de mon séjour au Caire",
        durLabel: "Durée du séjour",
        tierLabel: "Formule d'accompagnement",
        houseLabel: "Logement partenaire estimé (réglé directement au propriétaire)",
        aleemTotal: "Montant réglé à Aleem Centre",
        houseTotal: "Loyer local estimatif (réglé directement au bailleur)",
        cta: "Demander ce programme de séjour",
        durs: [{ w: 2, t: "2 semaines (40 h)", mult: 0.6 }, { w: 4, t: "4 semaines (80 h)", mult: 1 }, { w: 12, t: "12 semaines (-12 %)", mult: 2.65 }],
        tiers: [{ id: "essential", t: "Campus Essentiel (240 $)", base: 240 }, { id: "serenity", t: "Séjour Accompagné (490 $)", base: 490 }, { id: "total", t: "Immersion + Zoom (790 $)", base: 790 }],
        houses: [{ id: "own", t: "Logement autonome", mo: 0 }, { id: "shared", t: "Colocation (~200 $/mois)", mo: 200 }, { id: "private", t: "Appartement privé (~450 $/mois)", mo: 450 }]
      },
      ar: {
        title: "الدراسة في القاهرة: برامج الإقامة والانغماس بمدينة نصر",
        sub: "وصول منظم عبر مطار القاهرة، سكن قريب من الحي السابع، 20 ساعة دراسة أسبوعياً واستمرارية عبر زوم بعد عودتك لبلدك.",
        filmTitle: "رحلتك الدراسية في 4 مراحل من بلدك إلى القاهرة ثم بعد العودة",
        calcTitle: "حاسبة تكلفة الإقامة الدراسية بالقاهرة",
        durLabel: "مدة الإقامة",
        tierLabel: "باقة المرافقة",
        houseLabel: "السكن التقديري لدى الشركاء (يُدفع مباشرة للمالك)",
        aleemTotal: "الرسوم المستحقة لمركز عليم",
        houseTotal: "ميزانية الإيجار التقديرية (تُدفع مباشرة لصاحب الشقة)",
        cta: "اطلب خطة وتفاصيل هذه الإقامة",
        durs: [{ w: 2, t: "أسبوعان (40 ساعة)", mult: 0.6 }, { w: 4, t: "4 أسابيع (80 ساعة)", mult: 1 }, { w: 12, t: "12 أسبوعاً (-12%)", mult: 2.65 }],
        tiers: [{ id: "essential", t: "الدراسة فقط (240$)", base: 240 }, { id: "serenity", t: "باقة الاستقبال (490$)", base: 490 }, { id: "total", t: "الانغماس + زوم (790$)", base: 790 }],
        houses: [{ id: "own", t: "سكن مستقل بنفسي", mo: 0 }, { id: "shared", t: "سكن مشترك (~200$/شهر)", mo: 200 }, { id: "private", t: "شقة مفروشة (~450$/شهر)", mo: 450 }]
      }
    }[currentLang];

    let durIdx = 1;
    let tierIdx = 1;
    let houseIdx = 1;

    main.innerHTML = `
      <section class="section section-alabaster">
        <div class="container split-5-7" style="align-items: center;">
          <div>
            <h1 class="section-title" id="cairo-hero-h1" style="margin-bottom: 16px;">${copy.title}</h1>
            <p class="section-subtitle" style="margin-bottom: 24px;">${copy.sub}</p>
            <div class="hero-actions">
              ${renderBtn({ href: "#cairo-estimator", label: copy.calcTitle, variant: "primary" })}
              ${renderBtn({ href: pageHref("guides-cairo.html", "guide=housing-budget"), label: DATA.ui[currentLang].nav.guides, variant: "secondary" })}
            </div>
          </div>
          <figure class="arch-portal-shell" id="cairo-arch-portal" style="margin: 0;">
            <img data-portal-media src="assets/media/editorial-courtyard.jpg" alt="${copy.title}" width="1200" height="900">
          </figure>
        </div>
      </section>

      <section class="section section-sand">
        <div class="container">
          <div class="section-head-row">
            <div>
              <h2 class="section-title">${copy.filmTitle}</h2>
              <p class="section-subtitle">${lbl.dragHint}</p>
            </div>
            <div style="display:flex; gap:10px;">
              <button type="button" class="icon-circle-btn" id="cairo-rail-prev" aria-label="${lbl.prevPlate}">${ARROW_LEFT_SVG}</button>
              <button type="button" class="icon-circle-btn" id="cairo-rail-next" aria-label="${lbl.nextPlate}">${ARROW_SVG}</button>
            </div>
          </div>
          <div class="cairo-filmstrip-viewport" id="cairo-filmstrip" tabindex="0">
            <div class="cairo-filmstrip-track" data-filmstrip-track>
              ${DATA.cairoSteps
                .map(
                  (st) => `
                <article class="cairo-filmstrip-card">
                  <div class="cairo-filmstrip-media">
                    <img data-filmstrip-inner src="${st.image}" alt="${st[currentLang].title}" loading="lazy">
                  </div>
                  <div class="cairo-filmstrip-body">
                    <span class="portal-meta-pill" style="width: fit-content;">${st[currentLang].stage}</span>
                    <h3 style="font-size: 1.32rem; margin-top: 6px;">${st[currentLang].title}</h3>
                    <p style="font-size: 0.93rem; color: var(--ink-secondary);">${st[currentLang].text}</p>
                  </div>
                </article>
              `
                )
                .join("")}
            </div>
          </div>
        </div>
      </section>

      <section class="section section-alabaster" id="cairo-estimator">
        <div class="container">
          <div class="section-head-row">
            <h2 class="section-title">${copy.calcTitle}</h2>
            <div class="pill-dock" id="cairo-cur-dock" role="group" aria-label="Currency">
              ${Object.keys(CURRENCIES)
                .map(
                  (c) =>
                    `<button type="button" class="pill-option" data-fluid-item data-cur="${c}" aria-pressed="${currentCurrency === c}" ${currentCurrency === c ? 'data-active="true"' : ""}>${c}</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="split-5-7">
            <div class="form-panel" style="display:flex; flex-direction:column; gap:24px;">
              <div>
                <div class="meta-cell-label" style="margin-bottom: 10px; font-weight: 600; color: var(--ink-primary);">${copy.durLabel}</div>
                <div class="pill-dock" id="stay-dur-dock" role="group">
                  ${copy.durs
                    .map((d, i) => `<button type="button" class="pill-option" data-fluid-item data-dur="${i}" aria-pressed="${i === durIdx}" ${i === durIdx ? 'data-active="true"' : ""}>${d.t}</button>`)
                    .join("")}
                </div>
              </div>
              <div>
                <div class="meta-cell-label" style="margin-bottom: 10px; font-weight: 600; color: var(--ink-primary);">${copy.tierLabel}</div>
                <div class="pill-dock" id="stay-tier-dock" role="group">
                  ${copy.tiers
                    .map((t, i) => `<button type="button" class="pill-option" data-fluid-item data-tier="${i}" aria-pressed="${i === tierIdx}" ${i === tierIdx ? 'data-active="true"' : ""}>${t.t}</button>`)
                    .join("")}
                </div>
              </div>
              <div>
                <div class="meta-cell-label" style="margin-bottom: 10px; font-weight: 600; color: var(--ink-primary);">${copy.houseLabel}</div>
                <div class="pill-dock" id="stay-house-dock" role="group">
                  ${copy.houses
                    .map((h, i) => `<button type="button" class="pill-option" data-fluid-item data-house="${i}" aria-pressed="${i === houseIdx}" ${i === houseIdx ? 'data-active="true"' : ""}>${h.t}</button>`)
                    .join("")}
                </div>
              </div>
            </div>

            <div class="stay-summary-dark" id="cairo-summary-card">
              <div>
                <div style="font-size: 0.88rem; color: var(--ink-on-dark-muted); margin-bottom: 4px;">${copy.aleemTotal}</div>
                <div class="tuition-amount" id="stay-aleem-val"></div>
              </div>
              <div style="padding-top: 16px; border-top: 1px solid var(--border-on-dark);">
                <div style="font-size: 0.88rem; color: var(--ink-on-dark-muted); margin-bottom: 4px;">${copy.houseTotal}</div>
                <div style="font-size: 1.55rem; font-weight: 600; color: var(--ink-on-dark);" id="stay-house-val"></div>
              </div>
              <ul class="clean-list">
                ${DATA.programs[3][currentLang].bullets.map((b) => `<li>${b}</li>`).join("")}
              </ul>
              <div class="hero-actions">
                ${renderBtn({ href: pageHref("apply.html", "track=cairo"), label: copy.cta, variant: "on-dark" })}
                ${renderBtn({ href: pageHref("calendar-pricing.html"), label: DATA.ui[currentLang].nav.calendar, variant: "outline-dark" })}
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    function updateTotals() {
      const dur = copy.durs[durIdx];
      const tier = copy.tiers[tierIdx];
      const house = copy.houses[houseIdx];
      const aleemUsd = Math.round(tier.base * dur.mult);
      const houseUsd = Math.round(house.mo * (dur.w / 4));
      document.getElementById("stay-aleem-val").innerHTML = formatMoney(aleemUsd);
      document.getElementById("stay-house-val").innerHTML = houseUsd === 0 ? "0" : formatMoney(houseUsd);
    }
    updateTotals();

    main.querySelectorAll("[data-dur]").forEach((b) =>
      b.addEventListener("click", () => {
        durIdx = Number(b.dataset.dur);
        main.querySelectorAll("[data-dur]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        updateTotals();
      })
    );
    main.querySelectorAll("[data-tier]").forEach((b) =>
      b.addEventListener("click", () => {
        tierIdx = Number(b.dataset.tier);
        main.querySelectorAll("[data-tier]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        updateTotals();
      })
    );
    main.querySelectorAll("[data-house]").forEach((b) =>
      b.addEventListener("click", () => {
        houseIdx = Number(b.dataset.house);
        main.querySelectorAll("[data-house]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        updateTotals();
      })
    );
    main.querySelectorAll("[data-cur]").forEach((b) =>
      b.addEventListener("click", () => {
        currentCurrency = b.dataset.cur;
        localStorage.setItem("aleem_currency", currentCurrency);
        main.querySelectorAll("[data-cur]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        updateTotals();
      })
    );

    const rail = await mountMechanism("cinema-horizontal-filmstrip", document.getElementById("cairo-filmstrip"), {
      variant: "exhibition-wall"
    });
    trackHandle(rail);
    let railPos = 0;
    document.getElementById("cairo-rail-prev")?.addEventListener("click", () => {
      railPos = Math.max(0, railPos - 0.34);
      rail.setProgress(railPos);
    });
    document.getElementById("cairo-rail-next")?.addEventListener("click", () => {
      railPos = Math.min(1, railPos + 0.34);
      rail.setProgress(railPos);
    });

    const c = await compose(document, {
      version: 2,
      id: "aleem-cairo-v2",
      name: "Aleem Séjour au Caire",
      budgets: { maxWebglContexts: 0, targetFps: 60 },
      steps: [
        { id: "h1", mechanism: "typo-kinetic-choreography", variant: "editorial-mask-rise", target: "#cairo-hero-h1", layer: "focal", trigger: "load", at: 0, duration: 300, options: { duration: 300, stagger: 12 } },
        { id: "arch", mechanism: "cinema-shaped-portal-wipe", variant: "roman-arch", target: "#cairo-arch-portal", layer: "mid", trigger: "scroll-scrub", scrollRange: [0.05, 0.72], at: 0, duration: 800, options: { shape: 0, progress: 0.72 } },
        { id: "d1", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#stay-dur-dock", layer: "ui", trigger: "load", at: 0, duration: 150, options: { accentColor: "#b84a2e" } },
        { id: "d2", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#stay-tier-dock", layer: "ui", trigger: "load", at: 0, duration: 150, options: { accentColor: "#b84a2e" } },
        { id: "d3", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#stay-house-dock", layer: "ui", trigger: "load", at: 0, duration: 150, options: { accentColor: "#b84a2e" } },
        { id: "d4", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#cairo-cur-dock", layer: "ui", trigger: "load", at: 0, duration: 150, options: { accentColor: "#14534a" } }
      ]
    });
    trackHandle(c);
  }

  /* ============================================================
     PAGE 5 : TEACHERS.HTML : STUDIO VOCAL & FILTRE FLIP
     ============================================================ */
  async function renderTeachers() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const lbl = DATA.ui[currentLang].labels;
    const copy = {
      en: {
        title: "Our faculty and Cairo campus since 1997",
        sub: "Dedicated brothers, sisters and children sections. Audio introductions let female instructors share their teaching diction without camera requirements."
      },
      fr: {
        title: "Nos enseignants et notre campus du Caire depuis 1997",
        sub: "Équipes dédiées aux hommes, aux femmes et aux enfants. Les extraits audio permettent d'écouter la diction des enseignantes sans obligation de caméra."
      },
      ar: {
        title: "معلمو ومعلمات مركز عليم ومقر مدينة نصر منذ 1997",
        sub: "هيئة تدريس متخصصة للإخوة والأخوات والأطفال، مع عينات صوتية للمعلمات دون الحاجة لظهور الكاميرا."
      }
    }[currentLang];

    main.innerHTML = `
      <section class="section section-alabaster">
        <div class="container">
          <div class="section-head">
            <h1 class="section-title" id="teach-hero-h1">${copy.title}</h1>
            <p class="section-subtitle">${copy.sub}</p>
          </div>
          <div style="margin-bottom: 28px;">
            <div class="pill-dock" id="teach-filter-dock" role="group" aria-label="Faculty filter">
              <button type="button" class="pill-option" data-fluid-item data-tf="all" aria-pressed="true" data-active="true">${lbl.all}</button>
              <button type="button" class="pill-option" data-fluid-item data-tf="male" aria-pressed="false">${lbl.male}</button>
              <button type="button" class="pill-option" data-fluid-item data-tf="female" aria-pressed="false">${lbl.female}</button>
              <button type="button" class="pill-option" data-fluid-item data-tf="kids" aria-pressed="false">${lbl.kids}</button>
            </div>
          </div>
          <div class="teacher-grid" id="teachers-grid">
            ${DATA.teachers
              .map(
                (tc) => `
              <article class="teacher-card" data-spot-card data-gender="${tc.gender}" data-kids="${tc.kids}">
                <div class="teacher-head">
                  <div class="teacher-avatar ${tc.gender === "female" ? "is-female" : ""}">${tc.initials}</div>
                  <div>
                    <h2 style="font-size: 1.32rem;">${tc[currentLang].name}</h2>
                    <div style="font-size: 0.9rem; color: var(--accent-terracotta); font-weight: 500;">${tc[currentLang].role}</div>
                  </div>
                </div>
                <p style="color: var(--ink-secondary);">${tc[currentLang].bio}</p>
                <div class="stage-meta-row" style="padding-block: 12px;">
                  <div><div class="meta-cell-label">${lbl.spokenLangs}</div><div class="meta-cell-val">${tc[currentLang].langs}</div></div>
                  <div><div class="meta-cell-label">${lbl.books}</div><div class="meta-cell-val">${tc[currentLang].books}</div></div>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
                  ${renderAudioButton(tc, lbl)}
                  ${renderBtn({ href: pageHref("apply.html"), label: lbl.enrollTrack, variant: "ghost", compact: true })}
                </div>
              </article>
            `
              )
              .join("")}
          </div>
        </div>
      </section>
    `;

    const grid = document.getElementById("teachers-grid");
    const cards = [...grid.querySelectorAll(".teacher-card")];
    main.querySelectorAll("[data-tf]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const filter = btn.dataset.tf;
        main.querySelectorAll("[data-tf]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        const visibleBefore = cards.filter((c) => !c.hidden);
        const rects = captureRects(visibleBefore);
        cards.forEach((c) => {
          const match =
            filter === "all" ||
            (filter === "male" && c.dataset.gender === "male") ||
            (filter === "female" && c.dataset.gender === "female") ||
            (filter === "kids" && c.dataset.kids === "true");
          c.hidden = !match;
        });
        playFlip(cards.filter((c) => !c.hidden), rects, { duration: 380, stagger: 24, reducedMotion: isReducedMotion() });
      })
    );
    grid.querySelectorAll(".audio-pill").forEach((b) =>
      b.addEventListener("click", () => playDemoTone(b, Number(b.dataset.freq), lbl))
    );

    const c = await compose(document, {
      version: 2,
      id: "aleem-teachers-v2",
      name: "Aleem Enseignants",
      budgets: { maxWebglContexts: 0, targetFps: 60 },
      steps: [
        { id: "h1", mechanism: "typo-kinetic-choreography", variant: "editorial-mask-rise", target: "#teach-hero-h1", layer: "focal", trigger: "load", at: 0, duration: 300, options: { duration: 300, stagger: 12 } },
        { id: "dock", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#teach-filter-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#b84a2e" } },
        { id: "spot", mechanism: "interaction-spotlight-border", variant: "warm-brass-rim", target: "#teachers-grid", layer: "focal", trigger: "load", at: 0, duration: 200, options: { color: "#c88732", alpha: 0.14 } }
      ]
    });
    trackHandle(c);
  }

  /* ============================================================
     PAGE 6 : GUIDES-CAIRO.HTML : LECTEUR MAGAZINE + FAQ PRATIQUE
     ============================================================ */
  async function renderGuides() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const h = DATA.ui[currentLang].home;
    const params = new URLSearchParams(window.location.search);
    let activeId = params.get("guide") || DATA.guides[0].id;

    const copy = {
      en: {
        title: "Practical Cairo student guides",
        sub: "Field notes answering what future learners ask about Egyptian visas, 7th District housing, budgets and selecting a textbook."
      },
      fr: {
        title: "Guides pratiques pour étudier et vivre au Caire",
        sub: "Dossiers concrets sur les questions essentielles avant le départ : visa, logement à Madinat Nasr, budget mensuel et choix de méthode."
      },
      ar: {
        title: "أدلة عملية للطلاب القادمين إلى القاهرة",
        sub: "مقالات واضحة تجيب عن تساؤلات الطلاب الحقيقية حول التأشيرة والسكن في مدينة نصر واختيار المنهج."
      }
    }[currentLang];

    main.innerHTML = `
      <section class="section section-alabaster">
        <div class="container">
          <div class="section-head">
            <h1 class="section-title" id="guides-hero-h1">${copy.title}</h1>
            <p class="section-subtitle">${copy.sub}</p>
          </div>
          <div style="margin-bottom: 28px;">
            <div class="pill-dock" id="guides-dock" role="tablist">
              ${DATA.guides
                .map(
                  (g) =>
                    `<button type="button" class="pill-option" role="tab" data-fluid-item data-gid="${g.id}" aria-selected="${g.id === activeId}" ${g.id === activeId ? 'data-active="true"' : ""}>${g[currentLang].topic}</button>`
                )
                .join("")}
            </div>
          </div>
          <div class="split-4-8" id="guide-scene-host">
            <figure class="arch-portal-shell" style="margin: 0; background: var(--surface-sand); border-color: var(--border-warm);">
              <img src="assets/media/editorial-stone.jpg" alt="${copy.title}" loading="lazy">
              <figcaption style="padding: 18px 22px; font-size: 0.9rem; color: var(--ink-secondary);">${DATA.config.address[currentLang]}</figcaption>
            </figure>
            <article class="article-reader" id="guide-article-body"></article>
          </div>
        </div>
      </section>

      <section class="section section-sand">
        <div class="container split-4-8">
          <div>
            <h2 class="section-title" style="margin-bottom: 12px;">${h.faqTitle}</h2>
            <p class="section-subtitle" style="margin-bottom: 24px;">${h.faqSub}</p>
            ${renderBtn({ href: pageHref("apply.html"), label: h.closeSecondary, variant: "primary" })}
          </div>
          <div class="faq-list">
            ${DATA.faqs
              .map(
                (f, i) => `
              <details class="faq-item" ${i === 0 ? "open" : ""}>
                <summary>${f.q[currentLang]}</summary>
                <div class="faq-answer"><p>${f.a[currentLang]}</p></div>
              </details>
            `
              )
              .join("")}
          </div>
        </div>
      </section>
    `;

    const reader = document.getElementById("guide-article-body");
    const sceneTr = await mountMechanism("transition-seamless-scene", document.getElementById("guide-scene-host"), {
      variant: "cross-dissolve"
    });
    trackHandle(sceneTr);

    function paintArticle() {
      const currentGuide = DATA.guides.find((g) => g.id === activeId) || DATA.guides[0];
      const gt = currentGuide[currentLang];
      reader.innerHTML = `
        <div>
          <h2 style="font-size: clamp(1.55rem, 2.5vw, 2.15rem);">${gt.title}</h2>
          <div class="guide-byline" style="margin-bottom: 12px;">${gt.topic} · ${currentGuide.readTime[currentLang]}</div>
          <p style="font-size: 1.05rem; color: var(--ink-secondary);">${gt.summary}</p>
        </div>
        <div class="article-body" style="padding-top: 16px; border-top: 1px solid var(--border-hairline);">
          ${gt.sections.map((sec) => `<h3>${sec.h}</h3><p style="color: var(--ink-secondary);">${sec.p}</p>`).join("")}
        </div>
        <div class="hero-actions" style="padding-top: 18px; border-top: 1px solid var(--border-hairline);">
          ${renderBtn({ href: pageHref("calendar-pricing.html"), label: DATA.ui[currentLang].home.ctaSecondary, variant: "primary", compact: true })}
          ${renderBtn({ href: pageHref("study-in-cairo.html"), label: DATA.ui[currentLang].nav.cairo, variant: "secondary", compact: true })}
        </div>
      `;
    }
    paintArticle();

    main.querySelectorAll("[data-gid]").forEach((btn) =>
      btn.addEventListener("click", () => {
        activeId = btn.dataset.gid;
        main.querySelectorAll("[data-gid]").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        sceneTr.transition(() => paintArticle());
      })
    );

    const c = await compose(document, {
      version: 2,
      id: "aleem-guides-v2",
      name: "Aleem Guides Le Caire",
      budgets: { maxWebglContexts: 0, targetFps: 60 },
      steps: [
        { id: "h1", mechanism: "typo-kinetic-choreography", variant: "editorial-mask-rise", target: "#guides-hero-h1", layer: "focal", trigger: "load", at: 0, duration: 300, options: { duration: 300, stagger: 12 } },
        { id: "dock", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#guides-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#b84a2e" } }
      ]
    });
    trackHandle(c);
  }

  /* ============================================================
     PAGE 7 : REVIEWS.HTML : EMPILEMENT SPATIAL + MUR VÉRIFIÉ
     ============================================================ */
  async function renderReviews() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const copy = {
      en: {
        title: "Student and educator stories",
        sub: "Verified reviews from Aleem Centre's international community in Cairo and online. Scroll or step through the featured dossier below."
      },
      fr: {
        title: "Témoignages d'élèves et d'enseignants",
        sub: "Avis vérifiés de la communauté internationale d'Aleem Centre au Caire et en ligne. Parcourez les dossiers empilés ci-dessous."
      },
      ar: {
        title: "شهادات وتجارب طلاب مركز عليم",
        sub: "آراء حقيقية لطلاب ومعلمين درسوا في مقر مدينة نصر وعن بُعد. تصفح البطاقات المتتابعة أدناه."
      }
    }[currentLang];

    main.innerHTML = `
      <section class="section section-alabaster">
        <div class="container">
          <div class="section-head-row">
            <div>
              <h1 class="section-title" id="rev-hero-h1">${copy.title}</h1>
              <p class="section-subtitle">${copy.sub}</p>
            </div>
            <div class="pill-dock" id="rev-step-dock" role="group" aria-label="Featured review step">
              ${DATA.reviews
                .slice(0, 4)
                .map(
                  (r, i) =>
                    `<button type="button" class="pill-option" data-fluid-item data-rev-idx="${i}" aria-pressed="${i === 0}" ${i === 0 ? 'data-active="true"' : ""}>${r.author.split(" ")[0]}</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="reviews-depth-stage" id="reviews-depth-stage">
            ${DATA.reviews
              .slice(0, 4)
              .map(
                (r, i) => `
              <article class="review-slab ${i % 2 === 0 ? "is-dark" : ""}" data-stack-card>
                <blockquote>"${r.quote[currentLang]}"</blockquote>
                <div>
                  <div style="font-weight: 700; font-size: 1rem; color: ${i % 2 === 0 ? "var(--accent-brass)" : "var(--ink-primary)"};">${r.author}</div>
                  <div style="font-size: 0.86rem; color: ${i % 2 === 0 ? "var(--ink-on-dark-muted)" : "var(--ink-muted)"};">${r.role[currentLang]}</div>
                </div>
              </article>
            `
              )
              .join("")}
          </div>
        </div>
      </section>

      <section class="section section-sand">
        <div class="container">
          <div class="asymmetric-reviews" id="reviews-wall">
            ${DATA.reviews
              .map(
                (r) => `
              <article class="review-wall-card" data-spot-card data-scroll-reveal>
                <p style="font-size: 1rem; color: var(--ink-primary);">"${r.quote[currentLang]}"</p>
                <div>
                  <div style="font-weight: 700; color: var(--ink-primary);">${r.author}</div>
                  <div style="font-size: 0.85rem; color: var(--accent-terracotta);">${r.role[currentLang]}</div>
                </div>
              </article>
            `
              )
              .join("")}
          </div>
        </div>
      </section>
    `;

    const stack = await mountMechanism("cinema-depth-stack-cards", document.getElementById("reviews-depth-stage"), {
      variant: "editorial-dossier",
      progress: 0
    });
    trackHandle(stack);

    main.querySelectorAll("[data-rev-idx]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.revIdx);
        main.querySelectorAll("[data-rev-idx]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        stack.setProgress(idx / 3);
      })
    );

    const c = await compose(document, {
      version: 2,
      id: "aleem-reviews-v2",
      name: "Aleem Témoignages",
      budgets: { maxWebglContexts: 0, targetFps: 60 },
      steps: [
        { id: "h1", mechanism: "typo-kinetic-choreography", variant: "editorial-mask-rise", target: "#rev-hero-h1", layer: "focal", trigger: "load", at: 0, duration: 300, options: { duration: 300, stagger: 12 } },
        { id: "dock", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#rev-step-dock", layer: "ui", trigger: "load", at: 0, duration: 160, options: { accentColor: "#b84a2e" } },
        { id: "spot", mechanism: "interaction-spotlight-border", variant: "warm-brass-rim", target: "#reviews-wall", layer: "focal", trigger: "load", at: 0, duration: 200, options: { color: "#c88732", alpha: 0.14 } }
      ]
    });
    trackHandle(c);
  }

  /* ============================================================
     PAGE 8 : FIND-PROGRAM.HTML : AIGUILLEUR 60 S + PLAQUE 3D
     ============================================================ */
  async function renderFinder() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const copy = {
      en: {
        title: "Find your Aleem Centre program in 60 seconds",
        sub: "Answer 4 quick questions to get your recommended track, starting textbook and next group intake date.",
        steps: [
          { q: "1. Who is this program for?", opts: [{ v: "adult", t: "Myself (Adult)", d: "Individual or small-group tuition" }, { v: "kids", t: "My Child or Family (Ages 6-16)", d: "30-45 min sessions with parent updates" }] },
          { q: "2. What is your main goal?", opts: [{ v: "fusha", t: "Read and speak Classical / Standard Arabic", d: "14-level Fusha curriculum" }, { v: "quran", t: "Quran reading, Tajweed or Hifz", d: "Recitation accuracy and Quranic Arabic" }, { v: "egyptian", t: "Speak Egyptian Arabic quickly", d: "80% daily spoken practice" }, { v: "cairo", t: "Intensive immersion stay in Cairo", d: "2 to 24 weeks in the 7th District" }] },
          { q: "3. Where would you like to study?", opts: [{ v: "online", t: "Live Online (Zoom)", d: "Scheduled in your timezone" }, { v: "campus", t: "On Campus in Cairo's 7th District", d: "Full local immersion" }, { v: "hybrid", t: "Start Online, then come to Cairo", d: "Unified curriculum across both" }] },
          { q: "4. What is your current Arabic level?", opts: [{ v: "zero", t: "Complete beginner (no alphabet yet)", d: "Start with Nour Al-Bayan" }, { v: "read", t: "I read slowly, limited speaking", d: "Build speaking with Bayna Yadayk" }, { v: "inter", t: "Intermediate reading and conversation", d: "Grammar with Al-Ajurrumiyyah" }, { v: "adv", t: "Advanced texts or Ijazah track", d: "Balagha, Alfiyyah or senior Tajweed" }] }
        ],
        back: "Previous",
        restart: "Start over",
        recLabel: "Recommended study track",
        startBook: "Starting textbook",
        nextDate: "Next group intake",
        ctaApply: "Book my free 15-min assessment",
        ctaCal: "Dates and tuition fees"
      },
      fr: {
        title: "Trouvez votre parcours Aleem Centre en 60 secondes",
        sub: "Répondez à 4 questions courtes pour obtenir votre parcours adapté, votre manuel de départ et la prochaine rentrée.",
        steps: [
          { q: "1. Pour qui recherchez-vous des cours ?", opts: [{ v: "adult", t: "Pour moi-même (Adulte)", d: "Individuel ou petit groupe" }, { v: "kids", t: "Pour mon enfant ou ma famille (6-16 ans)", d: "Séances 30 à 45 min avec suivi parents" }] },
          { q: "2. Quel est votre objectif principal ?", opts: [{ v: "fusha", t: "Lire et parler l'arabe littéraire (Fusha)", d: "Cursus progressif en 14 niveaux" }, { v: "quran", t: "Coran, Tajweed, Hifz ou arabe coranique", d: "Récitation juste et compréhension" }, { v: "egyptian", t: "Parler l'arabe égyptien rapidement", d: "80 % pratique orale quotidienne" }, { v: "cairo", t: "Suivre un séjour d'immersion au Caire", d: "2 à 24 semaines à Madinat Nasr" }] },
          { q: "3. Où souhaitez-vous étudier ?", opts: [{ v: "online", t: "En direct en ligne (Zoom)", d: "Horaires dans votre fuseau" }, { v: "campus", t: "Sur campus à Madinat Nasr, Le Caire", d: "Immersion sur place" }, { v: "hybrid", t: "Commencer en ligne puis venir au Caire", d: "Un même cursus de bout en bout" }] },
          { q: "4. Quel est votre niveau actuel ?", opts: [{ v: "zero", t: "Grand débutant (je ne lis pas encore)", d: "Démarrage avec Nour Al-Bayan" }, { v: "read", t: "Je déchiffre mais je parle peu", d: "Progression orale Bayna Yadayk" }, { v: "inter", t: "Intermédiaire (bases acquises)", d: "Grammaire et Ajurrumiyyah" }, { v: "adv", t: "Avancé ou préparation Ijazah", d: "Balagha, Alfiyyah ou audition Ijazah" }] }
        ],
        back: "Retour",
        restart: "Recommencer",
        recLabel: "Parcours conseillé",
        startBook: "Manuel de départ",
        nextDate: "Prochaine rentrée groupe",
        ctaApply: "Réserver mon évaluation gratuite",
        ctaCal: "Voir le calendrier et les tarifs"
      },
      ar: {
        title: "اختر برنامجك المناسب في مركز عليم خلال 60 ثانية",
        sub: "أجب عن 4 أسئلة سريعة لنقترح لك المسار الأنسب وكتاب البداية وموعد الدفعة القادمة.",
        steps: [
          { q: "1. لمن تبحث عن الدراسة؟", opts: [{ v: "adult", t: "لنفسي (بالغ)", d: "دراسة فردية أو ضمن مجموعة صغيرة" }, { v: "kids", t: "لابني أو للعائلة (6 إلى 16 سنة)", d: "حصص مناسبة ومتابعة شهرية للوالدين" }] },
          { q: "2. ما هو هدفك الرئيسي؟", opts: [{ v: "fusha", t: "إتقان العربية الفصحى قراءة وتحدثاً", d: "منهج متدرج من 14 مستوى" }, { v: "quran", t: "القرآن والتجويد والحفظ أو العربية القرآنية", d: "تلاوة صحيحة وفهم للآيات" }, { v: "egyptian", t: "التحدث بالعامية المصرية بسرعة", d: "80% ممارسة شفهية يومية" }, { v: "cairo", t: "إقامة دراسية مكثفة في القاهرة", d: "من أسبوعين حتى 24 أسبوعاً بمدينة نصر" }] },
          { q: "3. أين تفضل الدراسة؟", opts: [{ v: "online", t: "مباشرة أونلاين عبر زوم", d: "مواعيد مرنة بتوقيت بلدك" }, { v: "campus", t: "حضورياً في مقر مدينة نصر بالقاهرة", d: "انغماس كامل في المقر" }, { v: "hybrid", t: "البدء أونلاين ثم السفر إلى القاهرة", d: "نفس المنهج والمعلم" }] },
          { q: "4. ما هو مستواك الحالي؟", opts: [{ v: "zero", t: "مبتدئ تماماً (لا أقرأ الحروف بعد)", d: "بداية بمنهج نور البيان" }, { v: "read", t: "أقرأ ببطء ولا أتحدث بطلاقة", d: "تطوير المحادثة بسلسلة بين يديك" }, { v: "inter", t: "مستوى متوسط", d: "تثبيت القواعد والآجرومية" }, { v: "adv", t: "متقدم أو تحضير للإجازة", d: "البلاغة والألفية أو مسار الإجازة" }] }
        ],
        back: "السابق",
        restart: "إعادة الاختبار",
        recLabel: "المسار المقترح لك",
        startBook: "كتاب البداية المقترح",
        nextDate: "موعد الدفعة القادمة",
        ctaApply: "احجز تقييم المستوى المجاني",
        ctaCal: "تصفح المواعيد والرسوم"
      }
    }[currentLang];

    let step = 0;
    const answers = {};

    function computeRec() {
      const trackId =
        answers[1] === "cairo" || answers[2] === "campus"
          ? answers[1] === "egyptian"
            ? "egyptian"
            : answers[1] === "quran"
              ? "quran"
              : "cairo"
          : answers[1] || "fusha";
      const prog = DATA.programs.find((p) => p.id === trackId) || DATA.programs[0];
      let book = "Al-Arabiyyah Bayna Yadayk";
      if (answers[3] === "zero" || answers[0] === "kids") book = "Nour Al-Bayan";
      else if (trackId === "egyptian") book = "Kallimni Arabi (Level 1)";
      else if (trackId === "quran") book = answers[3] === "adv" ? "At-Tajweed Al-Musawwar + Ijazah Track" : "Nour Al-Bayan & Tajweed Rules";
      else if (answers[3] === "inter") book = "Al-Ajurrumiyyah & Al-Nahw Al-Wadih";
      else if (answers[3] === "adv") book = "Al-Balagha Al-Wadiha & Alfiyat Ibn Malik";
      return { prog, book };
    }

    main.innerHTML = `
      <section class="section section-alabaster">
        <div class="container">
          <div class="section-head">
            <h1 class="section-title" id="find-hero-h1">${copy.title}</h1>
            <p class="section-subtitle">${copy.sub}</p>
          </div>
          <div id="finder-scene-host"></div>
        </div>
      </section>
    `;

    const host = document.getElementById("finder-scene-host");
    const tr = await mountMechanism("transition-seamless-scene", host, { variant: "cross-dissolve" });
    trackHandle(tr);

    async function draw() {
      if (step < copy.steps.length) {
        const s = copy.steps[step];
        const ratio = ((step + 1) / copy.steps.length).toFixed(2);
        host.innerHTML = `
          <div class="quiz-shell">
            <div class="quiz-progress-track"><div class="quiz-progress-fill" style="transform: scaleX(${ratio});"></div></div>
            <h2 style="font-size: 1.48rem;">${s.q}</h2>
            <div class="quiz-options">
              ${s.opts
                .map(
                  (o) => `
                <button type="button" class="quiz-opt ${answers[step] === o.v ? "is-selected" : ""}" data-val="${o.v}">
                  <strong>${o.t}</strong>
                  <span style="font-size: 0.88rem; color: var(--ink-secondary);">${o.d}</span>
                </button>
              `
                )
                .join("")}
            </div>
            ${step > 0 ? renderBtn({ label: copy.back, variant: "secondary", id: "quiz-back", compact: true }) : ""}
          </div>
        `;
        host.querySelectorAll(".quiz-opt").forEach((btn) =>
          btn.addEventListener("click", () => {
            answers[step] = btn.dataset.val;
            step += 1;
            tr.transition(() => draw());
          })
        );
        document.getElementById("quiz-back")?.addEventListener("click", () => {
          step -= 1;
          tr.transition(() => draw());
        });
      } else {
        const { prog, book } = computeRec();
        const pt = prog[currentLang];
        const nextSess = DATA.sessions[0][currentLang];
        host.innerHTML = `
          <div class="quiz-shell" id="finder-rec-3d">
            <div style="display:grid; grid-template-columns: auto 1fr; gap: 24px; align-items: center; margin-bottom: 20px;">
              <img data-depth="0.9" src="${prog.image}" alt="${pt.name}" style="width: 112px; height: 132px; object-fit: cover; border-radius: 14px;">
              <div>
                <h2 class="section-title" style="font-size: 1.9rem;">${pt.name}</h2>
                <div class="guide-byline">${copy.recLabel}</div>
              </div>
            </div>
            <p style="color: var(--ink-secondary); margin-bottom: 20px;">${pt.summary}</p>
            <div class="stage-meta-row">
              <div><div class="meta-cell-label">${copy.startBook}</div><div class="meta-cell-val">${book}</div></div>
              <div><div class="meta-cell-label">${copy.nextDate}</div><div class="meta-cell-val tabular">${nextSess.dates}</div></div>
              <div><div class="meta-cell-label">${DATA.ui[currentLang].labels.fromPrice}</div><div class="meta-cell-val tabular">${pt.priceNote}</div></div>
            </div>
            <div class="hero-actions" style="margin-top: 26px;">
              ${renderBtn({ href: pageHref("apply.html", "track=" + prog.id + "&book=" + encodeURIComponent(book)), label: copy.ctaApply, variant: "primary" })}
              ${renderBtn({ href: pageHref("calendar-pricing.html"), label: copy.ctaCal, variant: "secondary" })}
              ${renderBtn({ label: copy.restart, variant: "ghost", id: "quiz-restart", compact: true })}
            </div>
          </div>
        `;
        trackHandle(await mountMechanism("spatial-layered-card-3d", document.getElementById("finder-rec-3d"), { variant: "editorial-plate" }));
        document.getElementById("quiz-restart")?.addEventListener("click", () => {
          step = 0;
          tr.transition(() => draw());
        });
      }
    }
    await draw();

    trackHandle(
      await mountMechanism("typo-kinetic-choreography", document.getElementById("find-hero-h1"), { variant: "editorial-mask-rise", duration: 300, stagger: 12 })
    );
  }

  /* ============================================================
     PAGE 9 : APPLY.HTML : DOSSIER D'ADMISSION EN PILULES TACTILES
     ============================================================ */
  async function renderApply() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const lbl = DATA.ui[currentLang].labels;
    const params = new URLSearchParams(window.location.search);
    let selTrack = params.get("track") || "fusha";
    let selMod = "online";
    let selPref = "any";
    const preBook = params.get("book") || "";
    const preSession = params.get("session") || "";
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

    const copy = {
      en: {
        title: "Book your free 15-minute level check and apply",
        sub: "A 2-step form capturing both your email and international WhatsApp number so admissions can always reach you.",
        step1: "1. Your essential contact details",
        name: "Full name *",
        email: "Email address *",
        wa: "WhatsApp number (with country code) *",
        track: "Preferred track",
        mod: "Study format",
        step2: "2. Preferences and notes",
        pref: "Instructor preference",
        tzInfo: `Detected local timezone: ${tz} (aligned automatically with Cairo time)`,
        notes: "Questions, intake date or preferred textbook",
        submit: "Confirm demo assessment request",
        demoOkTitle: "Demo confirmation recorded",
        demoOkText: "In live production, this sends your dossier to Aleem Centre's admissions team, emails your summary and prepares your WhatsApp message.",
        waPreviewBtn: "Preview WhatsApp message",
        campusTitle: "Direct campus contact",
        campusReply: "Admissions replies within 2 Cairo business hours."
      },
      fr: {
        title: "Réserver mon évaluation gratuite (15 min) et m'inscrire",
        sub: "Un formulaire en 2 étapes incluant votre courriel obligatoire et votre WhatsApp international pour assurer le suivi de votre dossier.",
        step1: "1. Vos coordonnées essentielles",
        name: "Prénom et nom *",
        email: "Adresse courriel *",
        wa: "Numéro WhatsApp (avec indicatif pays, ex. +33...) *",
        track: "Parcours souhaité",
        mod: "Format d'étude",
        step2: "2. Préférences et précisions",
        pref: "Préférence d'enseignant",
        tzInfo: `Fuseau horaire détecté : ${tz} (aligné automatiquement avec l'heure du Caire)`,
        notes: "Précisions, date de rentrée ou manuel souhaité",
        submit: "Valider ma demande (mode démo)",
        demoOkTitle: "Demande enregistrée (aperçu démo V1)",
        demoOkText: "En version finale, cette action transmet le dossier au secrétariat, envoie un récapitulatif par courriel et ouvre votre message WhatsApp pré-rempli.",
        waPreviewBtn: "Voir l'aperçu du message WhatsApp",
        campusTitle: "Contact direct du campus",
        campusReply: "Réponse du secrétariat sous 2 heures ouvrées (heure du Caire)."
      },
      ar: {
        title: "احجز تقييم المستوى المجاني (15 دقيقة) والتسجيل",
        sub: "نموذج من خطوتين يشمل البريد الإلكتروني ورقم الواتساب الدولي لضمان التواصل معك بسهولة.",
        step1: "1. بيانات التواصل الأساسية",
        name: "الاسم الكامل *",
        email: "البريد الإلكتروني *",
        wa: "رقم الواتساب مع مفتاح الدولة *",
        track: "المسار المطلوب",
        mod: "نظام الدراسة",
        step2: "2. التفضيلات والملاحظات",
        pref: "تفضيل المعلم أو المعلمة",
        tzInfo: `المنطقة الزمنية المكتشفة: ${tz} (تُنسق تلقائياً مع توقيت القاهرة)`,
        notes: "ملاحظات أو موعد الدورة المطلوبة",
        submit: "تأكيد طلب التقييم (وضع تجريبي)",
        demoOkTitle: "تم تسجيل الطلب (معاينة V1)",
        demoOkText: "عند التشغيل الفعلي، يُرسل الطلب لقسم القبول مع رسالة بريد تأكيد ورسالة واتساب جاهزة.",
        waPreviewBtn: "معاينة رسالة واتساب الجاهزة",
        campusTitle: "التواصل المباشر مع مقر مدينة نصر",
        campusReply: "يرد فريق القبول خلال ساعتين في أوقات العمل بتوقيت القاهرة."
      }
    }[currentLang];

    const preNote = [preSession ? `Session: ${preSession}` : "", preBook ? `Book: ${preBook}` : ""].filter(Boolean).join(" | ");

    main.innerHTML = `
      <section class="section section-alabaster">
        <div class="container">
          <div class="section-head">
            <h1 class="section-title" id="apply-hero-h1">${copy.title}</h1>
            <p class="section-subtitle">${copy.sub}</p>
          </div>
          <div class="split-5-7">
            <div class="stay-summary-dark">
              <h2 style="font-size: 1.5rem; color: var(--ink-on-dark);">${copy.campusTitle}</h2>
              <p>${copy.campusReply}</p>
              <div style="display:flex; flex-direction:column; gap:14px; padding-top: 14px; border-top: 1px solid var(--border-on-dark);">
                <div><div style="font-size:0.84rem; color:var(--accent-brass);">${lbl.campusAddress}</div><div>${DATA.config.address[currentLang]}</div></div>
                <div><div style="font-size:0.84rem; color:var(--accent-brass);">${lbl.openingHours}</div><div>${DATA.config.hours[currentLang]}</div></div>
                <div><div style="font-size:0.84rem; color:var(--accent-brass);">${lbl.whatsappLabel}</div><div class="ltr-inline tabular">${DATA.config.whatsappDisplay}</div></div>
                <div><div style="font-size:0.84rem; color:var(--accent-brass);">${lbl.emailLabel}</div><div class="ltr-inline">${DATA.config.email}</div></div>
              </div>
            </div>

            <form class="form-panel" id="aleem-apply-form">
              <h2 class="form-step-heading">${copy.step1}</h2>
              <div class="field-grid two-col" style="margin-bottom: 20px;">
                <div class="field">
                  <label for="f-name">${copy.name}</label>
                  <input id="f-name" name="name" type="text" required autocomplete="name">
                </div>
                <div class="field">
                  <label for="f-email">${copy.email}</label>
                  <input id="f-email" name="email" type="email" required autocomplete="email">
                </div>
                <div class="field" style="grid-column: 1 / -1;">
                  <label for="f-wa">${copy.wa}</label>
                  <input id="f-wa" name="whatsapp" type="tel" required placeholder="+33 6 00 00 00 00">
                </div>
              </div>

              <div style="margin-bottom: 20px;">
                <div class="meta-cell-label" style="margin-bottom: 8px; font-weight: 600; color: var(--ink-primary);">${copy.track}</div>
                <div class="pill-dock" id="apply-track-dock" role="group">
                  ${DATA.programs
                    .map(
                      (p) =>
                        `<button type="button" class="pill-option" data-fluid-item data-ap-track="${p.id}" aria-pressed="${p.id === selTrack}" ${p.id === selTrack ? 'data-active="true"' : ""}>${p[currentLang].name}</button>`
                    )
                    .join("")}
                </div>
              </div>

              <h2 class="form-step-heading" style="padding-top: 18px; border-top: 1px solid var(--border-hairline);">${copy.step2}</h2>
              <div style="margin-bottom: 18px;">
                <div class="meta-cell-label" style="margin-bottom: 8px; font-weight: 600; color: var(--ink-primary);">${copy.mod}</div>
                <div class="pill-dock" id="apply-mod-dock" role="group">
                  <button type="button" class="pill-option" data-fluid-item data-ap-mod="online" aria-pressed="true" data-active="true">${lbl.modOnline}</button>
                  <button type="button" class="pill-option" data-fluid-item data-ap-mod="campus" aria-pressed="false">${lbl.modCampus}</button>
                  <button type="button" class="pill-option" data-fluid-item data-ap-mod="hybrid" aria-pressed="false">${lbl.modHybrid}</button>
                </div>
              </div>

              <div style="margin-bottom: 18px;">
                <div class="meta-cell-label" style="margin-bottom: 8px; font-weight: 600; color: var(--ink-primary);">${copy.pref}</div>
                <div class="pill-dock" id="apply-pref-dock" role="group">
                  <button type="button" class="pill-option" data-fluid-item data-ap-pref="any" aria-pressed="true" data-active="true">${lbl.prefAny}</button>
                  <button type="button" class="pill-option" data-fluid-item data-ap-pref="female" aria-pressed="false">${lbl.prefFemale}</button>
                  <button type="button" class="pill-option" data-fluid-item data-ap-pref="male" aria-pressed="false">${lbl.prefMale}</button>
                </div>
              </div>

              <p class="field-hint" style="margin-bottom: 14px;">${copy.tzInfo}</p>
              <div class="field" style="margin-bottom: 22px;">
                <label for="f-notes">${copy.notes}</label>
                <textarea id="f-notes" name="notes">${preNote}</textarea>
              </div>
              ${renderBtn({ type: "submit", label: copy.submit, variant: "primary" })}
              <div id="apply-result" style="margin-top: 20px;"></div>
            </form>
          </div>
        </div>
      </section>
    `;

    main.querySelectorAll("[data-ap-track]").forEach((b) =>
      b.addEventListener("click", () => {
        selTrack = b.dataset.apTrack;
        main.querySelectorAll("[data-ap-track]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      })
    );
    main.querySelectorAll("[data-ap-mod]").forEach((b) =>
      b.addEventListener("click", () => {
        selMod = b.dataset.apMod;
        main.querySelectorAll("[data-ap-mod]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      })
    );
    main.querySelectorAll("[data-ap-pref]").forEach((b) =>
      b.addEventListener("click", () => {
        selPref = b.dataset.apPref;
        main.querySelectorAll("[data-ap-pref]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      })
    );

    const form = document.getElementById("aleem-apply-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const msg = `Aleem Centre Demo | Name: ${fd.get("name")} | Email: ${fd.get("email")} | Track: ${selTrack} | Format: ${selMod} | Teacher: ${selPref}`;
      const res = document.getElementById("apply-result");
      res.innerHTML = `
        <div style="padding: 20px; border-radius: 18px; background: var(--state-success-soft); border: 1.5px solid var(--state-success);">
          <strong style="display:block; margin-bottom: 6px; color: var(--state-success);">${copy.demoOkTitle}</strong>
          <p style="font-size: 0.92rem; color: var(--ink-primary); margin-bottom: 14px;">${copy.demoOkText}</p>
          ${renderBtn({ href: buildWhatsAppUrl(msg), label: copy.waPreviewBtn, variant: "secondary", compact: true, external: true })}
        </div>
      `;
    });

    const c = await compose(document, {
      version: 2,
      id: "aleem-apply-v2",
      name: "Aleem Admission",
      budgets: { maxWebglContexts: 0, targetFps: 60 },
      steps: [
        { id: "h1", mechanism: "typo-kinetic-choreography", variant: "editorial-mask-rise", target: "#apply-hero-h1", layer: "focal", trigger: "load", at: 0, duration: 300, options: { duration: 300, stagger: 12 } },
        { id: "d1", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#apply-track-dock", layer: "ui", trigger: "load", at: 0, duration: 150, options: { accentColor: "#b84a2e" } },
        { id: "d2", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#apply-mod-dock", layer: "ui", trigger: "load", at: 0, duration: 150, options: { accentColor: "#14534a" } },
        { id: "d3", mechanism: "interaction-fluid-indicator", variant: "glass-nav-pill", target: "#apply-pref-dock", layer: "ui", trigger: "load", at: 0, duration: 150, options: { accentColor: "#14534a" } }
      ]
    });
    trackHandle(c);
  }

  async function boot() {
    destroyActiveEffects();
    applyLangMeta(currentLang);
    renderHeaderFooter();
    const page = document.body.dataset.page || "home";
    if (page === "home") await renderHome();
    else if (page === "finder") await renderFinder();
    else if (page === "programs") await renderPrograms();
    else if (page === "calendar") await renderCalendarPricing();
    else if (page === "cairo") await renderCairoStay();
    else if (page === "teachers") await renderTeachers();
    else if (page === "guides") await renderGuides();
    else if (page === "reviews") await renderReviews();
    else if (page === "apply") await renderApply();

    const main = document.getElementById("main-content") || document;
    initScrollProgress();
    initScrollReveals(main);
    initRotators(main);
    await mountGlobalShellMotion();
    document.documentElement.dataset.pageReady = "true";
  }

  window.addEventListener("pagehide", destroyActiveEffects);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { boot(); });
  } else {
    boot();
  }
}
