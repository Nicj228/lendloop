"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

const BUTTON_STYLES = {
  primary: "bg-board text-white hover:bg-board-deep",
  paint: "bg-paint text-ink hover:bg-[#ffd966]",
  quiet: "bg-white text-ink ring-1 ring-inset ring-line hover:ring-ink",
  danger: "bg-white text-late ring-1 ring-inset ring-late/40 hover:ring-late",
};

type ButtonProps = React.ComponentProps<"button"> & { tone?: keyof typeof BUTTON_STYLES };

export function Button({ tone = "primary", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={`min-h-11 cursor-pointer rounded-md px-4 font-semibold transition-colors disabled:cursor-default disabled:opacity-50 ${BUTTON_STYLES[tone]} ${className}`}
    />
  );
}

export const inputStyle =
  "w-full min-h-11 rounded-md border border-[#8696a2] bg-white px-3 py-2 text-ink";

type FieldProps = {
  label: string;
  hint?: string;
  children: (props: { id: string; className: string }) => React.ReactNode;
};

export function Field({ label, hint, children }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
        {hint && <span className="ml-2 font-normal text-muted">{hint}</span>}
      </label>
      {children({ id, className: inputStyle })}
    </div>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="font-semibold text-late">
      {children}
    </p>
  );
}

type DialogProps = { title: string; onClose: () => void; children: React.ReactNode };

/** Native modal dialog: focus trap, Escape and backdrop come from the browser. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-ink"
    >
      <div className="p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-2xl font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-paper"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-line px-6 py-14 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>
    </div>
  );
}

export function Loading() {
  return (
    <p role="status" className="py-14 text-center text-muted">
      Loading
    </p>
  );
}
