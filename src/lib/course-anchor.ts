/** The course lives on one page ("/"). Parts and lessons are anchors on it. */
export const COURSE_ANCHOR_EVENT = "inference:course-anchor";
export const partAnchor = (id: string) => `part-${id.toLowerCase()}`;
export const partHref = (id: string) => `/#${partAnchor(id)}`;
export const lessonHref = (slug: string) => `/#${slug}`;

/** Client-side Link navigation to "/#x" does not fire hashchange; this tells the course page to open and scroll. */
export function announceCourseAnchor(href: string) {
  const hash = href.split("#")[1];
  if (hash) window.setTimeout(() => window.dispatchEvent(new CustomEvent(COURSE_ANCHOR_EVENT, { detail: hash })), 0);
}
