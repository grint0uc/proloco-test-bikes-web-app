/** Proloco Trade × SCOTT co-brand. `dark` for petrol or charcoal grounds. */
export function Lockup({ dark = false, height = 20 }: { dark?: boolean; height?: number }) {
  return (
    <span className={`lockup${dark ? " dark" : ""}`} style={{ ["--h" as string]: `${height}px` }}>
      <img src={dark ? "/brand/proloco-papir.svg" : "/brand/proloco-petrol.svg"} alt="Proloco Trade" />
      <span aria-hidden>×</span>
      <img src="/brand/scott.png" alt="SCOTT" className="scott" />
    </span>
  );
}
