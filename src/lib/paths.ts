export function basename(p: string) {
  return p.slice(p.lastIndexOf('/') + 1)
}
export function dirname(p: string) {
  const i = p.lastIndexOf('/')
  return i < 0 ? '' : p.slice(0, i)
}
