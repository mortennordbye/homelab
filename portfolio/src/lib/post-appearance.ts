/**
 * The reader's light or dark choice for a blog post. It lives on the `.post-page`
 * element as `data-appearance`, so it never reaches the rest of the site, and in
 * localStorage so the next post opens the same way.
 */

export type PostAppearance = "dark" | "light";

const KEY = "post-appearance";
export const POST_APPEARANCE_EVENT = "post-appearance";

export function readPostAppearance(): PostAppearance {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    // Blocked storage throws. The page attribute then holds the choice until the next load.
    return document.querySelector(".post-page")?.getAttribute("data-appearance") === "light" ? "light" : "dark";
  }
}

export function setPostAppearance(mode: PostAppearance) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {}
  document.querySelector<HTMLElement>(".post-page")?.setAttribute("data-appearance", mode);
  document.dispatchEvent(new CustomEvent(POST_APPEARANCE_EVENT, { detail: mode }));
}

/**
 * Runs inline as the first child of `.post-page` on a full page load, so a light
 * reader never sees a dark flash. A client-side navigation does not run inline
 * scripts; `PostAppearanceSync` covers that case.
 */
export const postAppearanceBoot = `try{if(localStorage.getItem(${JSON.stringify(KEY)})==="light")document.currentScript.parentElement.setAttribute("data-appearance","light")}catch(e){}`;
