import { useReady } from '@/entities/project'
import { Badge, Empty, PageHeader } from '@/shared/ui'

export function Agents() {
  const { project } = useReady()
  const modules = [...new Set(project.moduleSkills.map((s) => s.module))]

  return (
    <>
      <PageHeader title="Agenti & skill" subtitle="Da _bmad/config.toml, module-help.csv e dalle cartelle skills installate" />

      <h2 className="section-title">Agenti</h2>
      {project.agents.length ? (
        <div className="agent-grid">
          {project.agents.map((a) => (
            <div key={a.key} className="card agent">
              <div className="agent-icon">{a.icon ?? '🤖'}</div>
              <div>
                <div><strong>{a.name ?? a.key}</strong> <span className="muted">· {a.title}</span></div>
                <div className="row small">
                  <code className="muted">{a.key}</code>
                  {a.module && <Badge>{a.module}</Badge>}
                  {a.team && <Badge>{a.team}</Badge>}
                </div>
                {a.description && <p className="small">{a.description}</p>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty>Nessun agente in <code>_bmad/config.toml</code>.</Empty>
      )}

      <h2 className="section-title">Workflow dei moduli</h2>
      {modules.length ? (
        modules.map((m) => (
          <section key={m} className="card">
            <h3>Modulo <code>{m}</code></h3>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Codice</th><th>Nome</th><th>Skill</th><th>Fase</th><th>Descrizione</th></tr></thead>
                <tbody>
                  {project.moduleSkills.filter((s) => s.module === m).map((s) => (
                    <tr key={s.skill + s.menuCode}>
                      <td><code>{s.menuCode}</code></td>
                      <td>{s.displayName.replace(/^\[[^\]]+\]\s*/, '')}{s.required && <Badge tone="info">richiesto</Badge>}</td>
                      <td><code className="muted">{s.skill}</code></td>
                      <td className="muted">{s.phase}</td>
                      <td>{s.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      ) : (
        <Empty>Nessun <code>module-help.csv</code> trovato.</Empty>
      )}

      <h2 className="section-title">Skill installate ({project.installedSkills.length})</h2>
      <div className="row wrap">
        {project.installedSkills.map((s) => <span key={s} className={`chip big ${s.startsWith('bmad') || s.startsWith('bmod') ? 'chip-bmad' : ''}`}>{s}</span>)}
        {!project.installedSkills.length && <p className="muted">Nessuna cartella <code>.claude/skills</code>, <code>.agents/skills</code> o <code>.opencode/skills</code>.</p>}
      </div>
    </>
  )
}
