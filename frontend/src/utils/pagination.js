// Pagination helpers (Week 7)

// WHY these numbers: once there are more than 7 pages, cases 2–4 below always draw exactly 7 items (numbers + "..."),
// so the row of buttons keeps the same width and doesn't jump around under the mouse as you click through pages.
const MAX_VISIBLE_PAGES = 7; // 7 pages or fewer: just show them all
const EDGE_PAGES = 5; // near the start or end: 5 pages in a row + "..." + first/last page = 7 items

// The list of buttons to draw, e.g. page 5 of 24 → [1, '...', 4, 5, 6, '...', 24]
// Always keeps page 1 and the last page (so you can jump to either end) and the pages next to the current one.
export function getPageNumbers(currentPage, totalPages) {
  // Case 1: everything fits, no ellipsis needed
  if (totalPages <= MAX_VISIBLE_PAGES) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  // Case 2: near the start → 1 2 3 4 5 ... 24
  // "< 5" (not "<= 5"): on page 4 the run 1–5 still shows its neighbour 5; on page 5 we switch to the middle view,
  // which shows 4 and 6. Otherwise page 5's next page (6) would be hidden behind the "...".
  if (currentPage < EDGE_PAGES) {
    const firstPages = Array.from({ length: EDGE_PAGES }, (_, index) => index + 1);
    return [...firstPages, '...', totalPages];
  }

  // Case 3: near the end → 1 ... 20 21 22 23 24 (the mirror image of case 2: the last 5 pages start at total − 4)
  if (currentPage > totalPages - EDGE_PAGES + 1) {
    const lastPages = Array.from({ length: EDGE_PAGES }, (_, index) => totalPages - EDGE_PAGES + 1 + index);
    return [1, '...', ...lastPages];
  }

  // Case 4: in the middle → 1 ... 4 5 6 ... 24
  return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
}

// Rounds UP: 41 homes at 20 per page need 3 pages (the 3rd holds just 1 home); rounding down would lose that home.
// 0 homes → 0 pages, and the Pagination component hides itself.
export function getTotalPages(total, itemsPerPage) {
  return Math.ceil(total / itemsPerPage);
}
