import { KEY_GROUPS } from '__SCOPE__/integration-status/labels';

/**
 * "How to read this": every label on the page with what it means, who acts
 * on it and what they do next, from the same definitions the badge tooltips
 * and the markdown doc use. Closed until asked for: it is long, and the
 * status comes first.
 */
function IntegrationStatusKey({ smoke }: { smoke: boolean }) {
  return (
    <details className="rounded-xl border border-border bg-card">
      <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
        How to read this page
        <span className="font-normal text-muted-foreground">
          {' '}
          · what each label means, who acts on it, and what they do next
        </span>
      </summary>
      <div className="flex flex-col gap-6 border-t border-border p-4">
        {KEY_GROUPS.filter((group) => smoke || !group.smoke).map((group) => (
          <section
            key={group.title}
            aria-label={group.title}
            className="flex flex-col gap-2"
          >
            <h3 className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">
              {group.title}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground">
                    <th className="w-[22%] py-1.5 pr-3 font-semibold">Label</th>
                    <th className="w-[34%] py-1.5 pr-3 font-semibold">
                      Meaning
                    </th>
                    <th className="w-[22%] py-1.5 pr-3 font-semibold">
                      Who acts
                    </th>
                    <th className="py-1.5 font-semibold">Next step</th>
                  </tr>
                </thead>
                <tbody>
                  {group.entries.map((entry) => (
                    <tr
                      key={entry.label}
                      className="border-t border-border align-top"
                    >
                      <td className="py-2 pr-3 font-semibold">{entry.label}</td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {entry.meaning}
                      </td>
                      <td className="py-2 pr-3">{entry.owner}</td>
                      <td className="py-2 text-muted-foreground">
                        {entry.next}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </details>
  );
}

export { IntegrationStatusKey };
