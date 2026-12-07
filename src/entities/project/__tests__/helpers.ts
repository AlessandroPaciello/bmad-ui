import { buildProject, type FileEntry, type Project } from '../model/project'

/** Costruisce un progetto da una mappa percorso → testo. */
export function build(entries: Record<string, string>): Project {
  const texts = new Map(Object.entries(entries))
  const files: FileEntry[] = [...texts.keys()].map((path) => ({ path, sha: path, size: 10 }))
  return buildProject({ files, texts })
}
