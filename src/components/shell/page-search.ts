export type PageSearchResult = {
  id: string;
  section: string;
  excerpt: string;
};

const PAGE_SEARCH_RESULT_LIMIT = 30;
const PAGE_SEARCH_TARGET_SELECTOR = [
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "li",
  "blockquote",
  "td",
  "th",
  "pre [data-line]",
].join(",");

function compactText(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function createSearchExcerpt(text: string, terms: string[]) {
  const compact = compactText(text);
  const lower = compact.toLowerCase();
  const firstIndex = Math.max(
    0,
    terms
      .map((term) => lower.indexOf(term))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b)[0] ?? 0,
  );
  const start = Math.max(0, firstIndex - 42);
  const end = Math.min(compact.length, firstIndex + 110);
  const prefix = start > 0 ? "… " : "";
  const suffix = end < compact.length ? " …" : "";
  return `${prefix}${compact.slice(start, end)}${suffix}`;
}

function getSearchSection(element: HTMLElement, scope: HTMLElement) {
  if (/^H[1-6]$/.test(element.tagName)) {
    return compactText(element.textContent ?? "") || "Current page";
  }
  const headings = Array.from(scope.querySelectorAll<HTMLElement>("h1,h2,h3,h4"));
  const previousHeading = headings.findLast(
    (heading) => heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  return compactText(previousHeading?.textContent ?? "") || "Current page";
}

export function clearPageSearchMarks() {
  document.querySelectorAll<HTMLElement>("[data-page-search-id]").forEach((node) => {
    node.removeAttribute("data-page-search-id");
    node.classList.remove("page-search-hit--active");
  });
}

export function runPageSearch(query: string): PageSearchResult[] {
  clearPageSearchMarks();
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const scope =
    document.querySelector<HTMLElement>("[data-reader-markdown]") ??
    document.querySelector<HTMLElement>(".app-main");
  if (!scope) return [];

  const results: PageSearchResult[] = [];
  for (const candidate of Array.from(scope.querySelectorAll<HTMLElement>(PAGE_SEARCH_TARGET_SELECTOR))) {
    const text = compactText(candidate.textContent ?? "");
    const haystack = text.toLowerCase();
    if (!text || !terms.every((term) => haystack.includes(term))) continue;
    const id = `page-search-${results.length}`;
    candidate.dataset.pageSearchId = id;
    results.push({ id, section: getSearchSection(candidate, scope), excerpt: createSearchExcerpt(text, terms) });
    if (results.length >= PAGE_SEARCH_RESULT_LIMIT) break;
  }
  return results;
}

export function revealPageSearchResult(id: string) {
  document
    .querySelectorAll<HTMLElement>(".page-search-hit--active")
    .forEach((node) => node.classList.remove("page-search-hit--active"));
  const target = document.querySelector<HTMLElement>(`[data-page-search-id="${id}"]`);
  if (!target) return;
  target.classList.add("page-search-hit--active");
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => target.classList.remove("page-search-hit--active"), 2_400);
}
