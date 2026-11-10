import type { CSSProperties } from "react";

/** Product photo on the stone well; white photo backgrounds melt into it. */
export function Thumb({ src, alt = "", style }: { src: string; alt?: string; style?: CSSProperties }) {
  return <span className="well" style={style}><img src={src || "/brand/mark-petrol.svg"} alt={alt} loading="lazy" /></span>;
}
