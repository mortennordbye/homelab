"use client";

import { useEffect } from "react";
import { parseCover, setupScene, step, type Scene } from "@/components/blog/living-covers";

/**
 * Everything on /blog that moves. The page is complete without it: this only
 * adds the lamp and shadows that follow the pointer, the tilt, the prints
 * developing as they scroll in, the tool filter, the spine filling, the next
 * post typing out and the living covers. Renders nothing.
 */
export function BlogIndexMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-blog-index]");
    if (!root) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const ac = new AbortController();
    const on = { signal: ac.signal, passive: true } as const;
    const observers: IntersectionObserver[] = [];
    const timers: number[] = [];
    let raf = 0;

    const tl = root.querySelector<HTMLElement>(".bi-tl")!;
    const items = [...root.querySelectorAll<HTMLElement>(".bi-ti")];
    const prints = [...root.querySelectorAll<HTMLElement>(".bi-print")];

    /* lamp and shadows: the pointer is the lamp, every print casts away from it */
    let mx = innerWidth * 0.3;
    let my = innerHeight * 0.1;
    let lightQueued = 0;
    const light = () => {
      lightQueued = 0;
      root.style.setProperty("--mx", `${mx}px`);
      root.style.setProperty("--my", `${my}px`);
      for (const p of prints) {
        const r = p.getBoundingClientRect();
        if (r.bottom < -200 || r.top > innerHeight + 200) continue;
        const dx = r.left + r.width / 2 - mx;
        const dy = r.top + r.height / 2 - my;
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, 700 / d) * 22;
        p.style.setProperty("--sx", `${((dx / d) * k).toFixed(1)}px`);
        p.style.setProperty("--sy", `${Math.max(10, (dy / d) * k + 14).toFixed(1)}px`);
      }
    };
    const queueLight = () => {
      if (!lightQueued) lightQueued = requestAnimationFrame(light);
    };
    if (fine) {
      addEventListener("pointermove", (e) => ((mx = e.clientX), (my = e.clientY), queueLight()), on);
      addEventListener("scroll", queueLight, on);
      light();
    }

    /* tilt and glare under the pointer */
    if (fine && !reduce) {
      for (const it of items) {
        const pr = it.querySelector<HTMLElement>(".bi-print")!;
        it.addEventListener(
          "pointermove",
          (e) => {
            const r = pr.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width;
            const y = (e.clientY - r.top) / r.height;
            pr.style.setProperty("--ry", `${((x - 0.5) * 9).toFixed(2)}deg`);
            pr.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
            pr.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
            pr.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
          },
          on,
        );
        it.addEventListener("pointerleave", () => (pr.style.setProperty("--ry", "0deg"), pr.style.setProperty("--rx", "0deg")), on);
      }
    }

    /* prints below the fold develop as they come in; the first screen never starts hidden */
    if (!reduce) {
      const io = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            if (!e.isIntersecting) return;
            const el = e.target as HTMLElement;
            el.style.transitionDelay = el.closest(".bi-col--r") && innerWidth > 900 ? "0.12s" : "0s";
            el.classList.remove("is-pending");
            el.classList.add("is-in");
            io.unobserve(el);
          }),
        { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
      );
      observers.push(io);
      for (const it of items) {
        if (it.getBoundingClientRect().top > innerHeight) {
          it.classList.add("is-pending");
          io.observe(it);
        }
      }
    }

    /* counters count up */
    if (!reduce) {
      const locale = document.documentElement.lang === "nb" ? "nb-NO" : "en-GB";
      root.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
        const to = Number(el.dataset.count);
        const t0 = performance.now();
        const tick = (t: number) => {
          const k = Math.min(1, (t - t0) / 1800);
          el.textContent = Math.round(to * (1 - (1 - k) ** 4)).toLocaleString(locale);
          if (k < 1) timers.push(requestAnimationFrame(tick));
        };
        tick(t0);
      });
    }

    /* the tool filter; the room takes the tool's colour */
    const chips = [...root.querySelectorAll<HTMLButtonElement>(".bi-chip")];
    for (const c of chips) {
      c.addEventListener(
        "click",
        () => {
          const pick = c.getAttribute("aria-pressed") !== "true";
          chips.forEach((x) => x.setAttribute("aria-pressed", String(pick && x === c)));
          const tool = pick ? c.dataset.tool! : null;
          for (const it of items) it.classList.toggle("is-off", !!tool && !it.dataset.tools!.split(" ").includes(tool));
          const col = pick ? getComputedStyle(c).getPropertyValue("--tc").trim() : "";
          root.style.setProperty("--amb", col ? `color-mix(in srgb, ${col} 16%, transparent)` : "transparent");
        },
        { signal: ac.signal },
      );
    }
    // A post's tag chips link here as /blog/?tool=<key>.
    const wanted = new URLSearchParams(location.search).get("tool");
    chips.find((c) => c.dataset.tool === wanted)?.click();

    /* the spine: starts under the next post, fills to mid-screen, lights the dots it passes */
    const fill = tl.querySelector<HTMLElement>(".bi-fill")!;
    const spineStart = () => {
      const top = tl.getBoundingClientRect().top;
      const nd = tl.querySelector(".bi-ndot")?.getBoundingClientRect();
      const yr = tl.querySelector(".bi-year")?.getBoundingClientRect();
      const st = nd ? nd.bottom - top + 4 : yr ? yr.bottom - top : 0;
      const dash = nd && yr ? yr.top - top - st : 0;
      tl.style.setProperty("--st", `${st}px`);
      tl.style.setProperty("--dash", `${Math.max(0, dash)}px`);
      return { st, dash: Math.max(0, dash) };
    };
    let spine = spineStart();
    const progress = () => {
      const r = tl.getBoundingClientRect();
      const mid = innerHeight * 0.55;
      fill.style.height = `${Math.max(0, Math.min(r.height - spine.st - spine.dash - 60, mid - r.top - spine.st - spine.dash))}px`;
      for (const it of items) it.classList.toggle("is-past", it.querySelector(".bi-dot")!.getBoundingClientRect().top < mid);
    };
    addEventListener("scroll", progress, on);
    addEventListener("resize", () => ((spine = spineStart()), progress()), on);
    document.fonts.ready.then(() => {
      if (ac.signal.aborted) return;
      spine = spineStart();
      progress();
    });
    progress();

    /* the next post types itself when it comes into view */
    const typed = root.querySelector<HTMLElement>("[data-type]");
    if (typed && !reduce) {
      const title = typed.textContent ?? "";
      const io = new IntersectionObserver(
        (es) => {
          if (!es[0].isIntersecting) return;
          io.disconnect();
          let i = 0;
          typed.textContent = "";
          const tick = () => {
            typed.textContent = title.slice(0, ++i);
            if (i < title.length) timers.push(window.setTimeout(tick, 38 + Math.random() * 60));
          };
          tick();
        },
        { threshold: 0.5 },
      );
      observers.push(io);
      io.observe(typed);
    }

    /* living covers: fetched when near the screen, animated only while on it */
    const scenes: Scene[] = [];
    if (!reduce) {
      const visible = new IntersectionObserver(
        (es) => es.forEach((e) => {
          const s = scenes.find((x) => x.svg === e.target);
          if (s) s.on = e.isIntersecting;
        }),
        { rootMargin: "100px" },
      );
      const near = new IntersectionObserver(
        (es) =>
          es.forEach(async (e) => {
            if (!e.isIntersecting) return;
            const print = e.target as HTMLElement;
            near.unobserve(print);
            try {
              const res = await fetch(print.dataset.cover!, { signal: ac.signal });
              if (!res.ok) return;
              const src = parseCover(await res.text());
              if (!src || ac.signal.aborted) return;
              print.append(src);
              const scene = setupScene(src);
              src.remove();
              print.querySelector("img")?.after(scene.svg);
              const piece = print.closest(".bi-piece")!;
              piece.addEventListener("pointerenter", () => (scene.target = 2.1), { signal: ac.signal });
              piece.addEventListener("pointerleave", () => (scene.target = 1), { signal: ac.signal });
              scenes.push(scene);
              visible.observe(scene.svg);
            } catch {
              // The still cover stays; a cover that fails to load is still a cover.
            }
          }),
        { rootMargin: "400px 0px" },
      );
      observers.push(visible, near);
      prints.forEach((p) => near.observe(p));

      let last = performance.now();
      const frame = (now: number) => {
        const dt = Math.min(64, now - last);
        last = now;
        for (const s of scenes) if (s.on) step(s, dt);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }

    return () => {
      ac.abort();
      observers.forEach((o) => o.disconnect());
      timers.forEach((t) => (clearTimeout(t), cancelAnimationFrame(t)));
      cancelAnimationFrame(raf);
      cancelAnimationFrame(lightQueued);
    };
  }, []);

  return null;
}
