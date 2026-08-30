export function calculateRemainingSalary(totalSalary, totalPaid) {
  const total = Number(totalSalary) || 0;
  const paid = Number(totalPaid) || 0;
  return Math.max(0, total - paid);
}
