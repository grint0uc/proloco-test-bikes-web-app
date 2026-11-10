"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, Check, X } from "lucide-react";

export type ActionState = { error?: string; ok?: string } | undefined;
type Action = (state: ActionState, data: FormData) => Promise<ActionState>;

const Pending = createContext(false);
export const usePending = () => useContext(Pending);

/**
 * A form bound to a server action that shows its error or confirmation as a toast.
 * Submits through onSubmit rather than the `action` prop, so React does not reset
 * the fields after a failed attempt; it resets only on success when asked.
 */
export function ActionForm({ action, children, className, resetOnOk, confirm }: { action: Action; children: ReactNode; className?: string; resetOnOk?: boolean; confirm?: string }) {
  const [state, run, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [shown, setShown] = useState<ActionState>(undefined);
  useEffect(() => { setShown(state); if (state?.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || (confirm && !window.confirm(confirm))) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const data = new FormData(e.currentTarget, submitter);
    startTransition(() => run(data));
  }
  return (
    <form ref={ref} onSubmit={submit} className={className} aria-busy={pending}>
      <Pending.Provider value={pending}>{children}</Pending.Provider>
      {(shown?.error || shown?.ok) && (
        // Fixed toast: long forms keep the message in view wherever the button sits.
        <div className={`toast${shown.error ? " bad" : ""}`} role={shown.error ? "alert" : "status"}>
          {shown.error ? <AlertTriangle size={17} /> : <Check size={17} />}
          <span style={{ overflowWrap: "anywhere" }}>{shown.error ?? shown.ok}</span>
          <button type="button" aria-label="Zapri obvestilo" onClick={() => setShown(undefined)}><X size={15} /></button>
        </div>
      )}
    </form>
  );
}

export function Submit({ children, className = "btn btn-primary", disabled }: { children: ReactNode; className?: string; disabled?: boolean }) {
  const pending = usePending();
  return <button type="submit" className={className} disabled={pending || disabled}>{pending ? "Shranjujem …" : children}</button>;
}
