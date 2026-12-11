/** Page numbers to show around the current page, with '…' gaps: 1 … 4 [5] 6 … 12 */
export function pageItems(page, totalPages) {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const items = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) items.push('gap-' + p);
    items.push(p);
  });
  return items;
}
