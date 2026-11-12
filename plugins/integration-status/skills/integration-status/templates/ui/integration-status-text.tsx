/**
 * Status-page copy with `backticked` names shown as code, the way the
 * generated markdown doc shows them. Nothing else is parsed.
 */
function IntegrationStatusText({ text }: { text: string }) {
  return text.split(/(`[^`]+`)/).map((part, index) =>
    part.startsWith('`') && part.endsWith('`') && part.length > 1 ? (
      <code
        // The split is stable for a given text, so the index is a fine key.
        // oxlint-disable-next-line react/no-array-index-key
        key={index}
        className="rounded bg-muted px-1 py-px font-mono text-[0.85em] text-foreground"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}

export { IntegrationStatusText };
