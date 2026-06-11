export function wrongCount(attempts: { result: string }[]): number {
  return 1 + attempts.filter((a) => a.result === 'x').length
}
