import { useParams } from 'react-router-dom'

/** Radice delle route del repo aperto: `/owner/repo/ref`. */
export function useBase() {
  const { owner = '', repo = '', ref = '' } = useParams()
  return `/${owner}/${repo}/${encodeURIComponent(ref)}`
}

export function fileHref(base: string, path: string) {
  return `${base}/files/${path.split('/').map(encodeURIComponent).join('/')}`
}
