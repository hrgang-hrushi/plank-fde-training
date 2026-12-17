export function agreement(rows: { human: number | null; model: number }[]) {
  if (
    rows.length !== 20 ||
    rows.some(
      (r) =>
        r.human === null ||
        ![0, 1].includes(r.human) ||
        ![0, 1].includes(r.model),
    )
  )
    return null;
  return rows.filter((r) => r.human === r.model).length / rows.length;
}
