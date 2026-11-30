import { Panel } from '@/components/dashboard/panel'

export function NotesCard({ notes }: { notes: string[] }) {
  return (
    <Panel title="cara bacanya" id="sharing-notes">
      <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        {notes.map((note) => (
          <li key={note} className="text-pretty">
            {'# '}
            {note}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
