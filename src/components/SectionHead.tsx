export function SectionHead({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {subtitle ? <p>{subtitle}</p> : null}
    </div>
  );
}
