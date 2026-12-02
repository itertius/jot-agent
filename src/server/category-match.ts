type Matchable = { name: string; nameTh: string | null; type: "income" | "expense" };

/**
 * Resolve a category by free-text name (EN or TH, case-insensitive, then
 * substring). Returns undefined when nothing reasonable matches.
 */
export function matchCategory<C extends Matchable>(
  categories: C[],
  name: string | null | undefined,
  type?: "income" | "expense",
): C | undefined {
  if (!name) return undefined;
  const q = name.trim().toLowerCase();
  const pool = categories.filter((c) => !type || c.type === type);
  return (
    pool.find((c) => c.name.toLowerCase() === q || c.nameTh?.toLowerCase() === q) ??
    pool.find(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        q.includes(c.name.toLowerCase()) ||
        (c.nameTh && (c.nameTh.includes(q) || q.includes(c.nameTh))),
    )
  );
}
