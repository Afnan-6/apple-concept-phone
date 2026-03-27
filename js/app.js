/* ============================================
   iPhone Aether — Scroll-Driven App
   ============================================ */

(function () {
  "use strict";

  const FRAME_COUNT = 194;
  const IMAGE_SCALE = 0.88;

  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const frames = new Array(FRAME_COUNT);
  let currentFrame = -1;
  let loadedCount = 0;

  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPercent = document.getElementById("loader-percent");
  const heroSection = document.querySelector(".hero-standalone");
  const canvasWrap = document.querySelector(".canvas-wrap");
  const scrollContainer = document.getElementById("scroll-container");
  const darkOverlay = document.getElementById("dark-overlay");

  /* ---- Lenis Smooth Scroll ---- */
  const lenis = new Lenis({
    duration: 1.6,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.stop();

  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  /* ---- Canvas Setup ---- */
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (currentFrame >= 0) drawFrame(currentFrame);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  /* ---- Draw Frame ---- */
  function drawFrame(index) {
    const img = frames[index];
    if (!img) return;

    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  /* ---- Frame Preloader ---- */
  function framePath(index) {
    return "frames/frame_" + String(index + 1).padStart(4, "0") + ".webp";
  }

  function loadFrame(index) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        frames[index] = img;
        loadedCount++;
        const pct = Math.floor((loadedCount / FRAME_COUNT) * 100);
        loaderBar.style.width = pct + "%";
        loaderPercent.textContent = pct + "%";
        resolve();
      };
      img.onerror = () => {
        loadedCount++;
        resolve();
      };
      img.src = framePath(index);
    });
  }

  async function preloadFrames() {
    // Phase 1: first 10 frames for fast first paint
    const first = [];
    for (let i = 0; i < Math.min(10, FRAME_COUNT); i++) {
      first.push(loadFrame(i));
    }
    await Promise.all(first);

    // Draw first frame immediately
    currentFrame = 0;
    drawFrame(0);

    // Phase 2: load remaining in batches of 10
    const remaining = [];
    for (let i = 10; i < FRAME_COUNT; i++) {
      remaining.push(i);
    }

    for (let b = 0; b < remaining.length; b += 10) {
      const batch = remaining.slice(b, b + 10).map((i) => loadFrame(i));
      await Promise.all(batch);
    }

    // All loaded — hide loader
    setTimeout(() => {
      loader.classList.add("loaded");
      lenis.start();
      animateHero();
      initScrollAnimations();
    }, 200);
  }

  /* ---- Hero Load Animation ---- */
  function animateHero() {
    const label = heroSection.querySelector(".hero-label");
    const words = heroSection.querySelectorAll(".hero-word");
    const tagline = heroSection.querySelector(".hero-tagline");
    const indicator = heroSection.querySelector(".scroll-indicator");

    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

    tl.to(label, { opacity: 1, duration: 0.6 })
      .to(
        words,
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          stagger: 0.1,
        },
        "-=0.3"
      )
      .to(tagline, { opacity: 1, duration: 0.7 }, "-=0.4")
      .to(indicator, { opacity: 1, duration: 0.6 }, "-=0.2");
  }

  /* ---- Snap Points (section midpoints) ---- */
  const SNAP_POINTS = [0, 0.04, 0.12, 0.28, 0.44, 0.61, 0.78, 0.92];

  /* ---- Scroll Animations Init ---- */
  function initScrollAnimations() {
    initFrameScroll();
    initHeroTransition();
    positionSections();
    setupSections();
    initDarkOverlay(0.52, 0.70);
    initMarquee();
    initCounters();
    initSnap();
  }

  /* ---- Scroll Snap ---- */
  function initSnap() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      snap: {
        snapTo: SNAP_POINTS,
        duration: { min: 0.4, max: 1.0 },
        delay: 0.15,
        ease: "power2.inOut",
      },
    });
  }

  /* ---- Frame-to-Scroll Binding (bell curve: assemble → deconstruct → reassemble) ---- */
  function initFrameScroll() {
    const peak = 0.30; // scroll progress where phone is most deconstructed
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        let frameProgress;
        if (p <= peak) {
          frameProgress = p / peak; // 0→1
        } else {
          frameProgress = 1 - (p - peak) / (1 - peak); // 1→0
          frameProgress = Math.max(0, frameProgress);
        }
        const index = Math.min(
          Math.floor(frameProgress * FRAME_COUNT),
          FRAME_COUNT - 1
        );
        if (index !== currentFrame) {
          currentFrame = index;
          requestAnimationFrame(() => drawFrame(currentFrame));
        }
      },
    });
  }

  /* ---- Circle-Wipe Hero Reveal ---- */
  function initHeroTransition() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;

        // Hero fades out (faster)
        heroSection.style.opacity = Math.max(0, 1 - p * 25);

        // Canvas reveals via expanding circle (starts sooner, completes faster)
        const wipeProgress = Math.min(1, Math.max(0, (p - 0.005) / 0.035));
        const radius = wipeProgress * 75;
        canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;

        // After wipe completes, go full viewport
        if (wipeProgress >= 1) {
          canvasWrap.style.clipPath = "none";
        }
      },
    });
  }

  /* ---- Position Sections ---- */
  function positionSections() {
    const sections = document.querySelectorAll(".scroll-section");
    sections.forEach((section) => {
      const enter = parseFloat(section.dataset.enter) / 100;
      const leave = parseFloat(section.dataset.leave) / 100;
      const midpoint = (enter + leave) / 2;
      section.style.top = midpoint * 100 + "%";
      section.style.transform = "translateY(-50%)";
    });
  }

  /* ---- Section Animation System ---- */
  function setupSections() {
    const sections = document.querySelectorAll(".scroll-section");

    sections.forEach((section) => {
      const type = section.dataset.animation;
      const persist = section.dataset.persist === "true";
      const enter = parseFloat(section.dataset.enter) / 100;
      const leave = parseFloat(section.dataset.leave) / 100;

      const children = section.querySelectorAll(
        ".section-label, .section-heading, .section-body, .cta-button, .stat, .stats-label"
      );

      const tl = gsap.timeline({ paused: true });

      switch (type) {
        case "fade-up":
          tl.from(children, {
            y: 50,
            opacity: 0,
            stagger: 0.12,
            duration: 0.9,
            ease: "power3.out",
          });
          break;
        case "slide-left":
          tl.from(children, {
            x: -80,
            opacity: 0,
            stagger: 0.14,
            duration: 0.9,
            ease: "power3.out",
          });
          break;
        case "slide-right":
          tl.from(children, {
            x: 80,
            opacity: 0,
            stagger: 0.14,
            duration: 0.9,
            ease: "power3.out",
          });
          break;
        case "scale-up":
          tl.from(children, {
            scale: 0.85,
            opacity: 0,
            stagger: 0.12,
            duration: 1.0,
            ease: "power2.out",
          });
          break;
        case "stagger-up":
          tl.from(children, {
            y: 60,
            opacity: 0,
            stagger: 0.15,
            duration: 0.8,
            ease: "power3.out",
          });
          break;
        case "clip-reveal":
          tl.from(children, {
            clipPath: "inset(100% 0 0 0)",
            opacity: 0,
            stagger: 0.15,
            duration: 1.2,
            ease: "power4.inOut",
          });
          break;
      }

      let isVisible = false;
      let hasPersistedPastLeave = false;
      const fadeZone = 0.02;

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          const inRange = p >= enter && p <= leave;
          const pastLeave = p > leave;

          // Smooth opacity fade at edges
          let opacity = 0;
          if (inRange) {
            if (p < enter + fadeZone) {
              opacity = (p - enter) / fadeZone;
            } else if (p > leave - fadeZone) {
              opacity = (leave - p) / fadeZone;
            } else {
              opacity = 1;
            }
          }

          if (inRange && !isVisible) {
            isVisible = true;
            tl.play();
          } else if (!inRange && isVisible && !pastLeave) {
            isVisible = false;
            tl.reverse();
          } else if (pastLeave && persist && !hasPersistedPastLeave) {
            hasPersistedPastLeave = true;
            opacity = 1;
          } else if (!inRange && !persist && isVisible) {
            isVisible = false;
            tl.reverse();
          }

          if (persist && hasPersistedPastLeave) opacity = 1;
          section.style.opacity = opacity;
        },
      });
    });
  }

  /* ---- Dark Overlay ---- */
  function initDarkOverlay(enter, leave) {
    const fadeRange = 0.04;
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        let opacity = 0;
        if (p >= enter - fadeRange && p <= enter) {
          opacity = (p - (enter - fadeRange)) / fadeRange;
        } else if (p > enter && p < leave) {
          opacity = 0.9;
        } else if (p >= leave && p <= leave + fadeRange) {
          opacity = 0.9 * (1 - (p - leave) / fadeRange);
        }
        darkOverlay.style.opacity = opacity;
      },
    });
  }

  /* ---- Marquee ---- */
  function initMarquee() {
    const marqueeWrap = document.querySelector(".marquee-wrap");
    const marqueeText = marqueeWrap.querySelector(".marquee-text");
    const speed = parseFloat(marqueeWrap.dataset.scrollSpeed) || -25;

    gsap.to(marqueeText, {
      xPercent: speed,
      ease: "none",
      scrollTrigger: {
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
      },
    });

    // Fade marquee in/out for the middle range (36%-50%)
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        let opacity = 0;
        if (p >= 0.34 && p <= 0.36) {
          opacity = (p - 0.34) / 0.02;
        } else if (p > 0.36 && p < 0.50) {
          opacity = 1;
        } else if (p >= 0.50 && p <= 0.52) {
          opacity = 1 - (p - 0.50) / 0.02;
        }
        marqueeWrap.style.opacity = opacity;
      },
    });
  }

  /* ---- Counter Animations ---- */
  function initCounters() {
    document.querySelectorAll(".stat-number").forEach((el) => {
      const target = parseFloat(el.dataset.value);
      const decimals = parseInt(el.dataset.decimals || "0");

      const obj = { val: 0 };

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: false,
        onUpdate: (self) => {
          const p = self.progress;
          // Trigger counting when stats section is visible (54%-70%)
          if (p >= 0.52 && p <= 0.72) {
            if (obj.val === 0 && !obj.started) {
              obj.started = true;
              gsap.to(obj, {
                val: target,
                duration: 2,
                ease: "power1.out",
                onUpdate: () => {
                  if (decimals > 0) {
                    el.textContent = obj.val.toFixed(decimals);
                  } else {
                    el.textContent = Math.round(obj.val);
                  }
                },
              });
            }
          } else if (p < 0.50) {
            obj.val = 0;
            obj.started = false;
            el.textContent = "0";
          }
        },
      });
    });
  }

  /* ---- Start ---- */
  preloadFrames();
})();
