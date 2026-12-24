"use client";

import { ChevronLeft, LoaderCircle, X } from "lucide-react";
import Link from "next/link";
import { useId, useLayoutEffect, useRef } from "react";

/* Buttons */

const BUTTON_TONES = {
  primary: "bg-action text-on-action hover:bg-action-hover",
  paint: "bg-paint text-on-paint hover:bg-paint-hover",
  quiet: "bg-surface text-ink ring-1 ring-inset ring-line hover:bg-sunken",
  danger: "bg-surface text-late ring-1 ring-inset ring-line hover:bg-late-soft hover:ring-late",
};
type Tone = keyof typeof BUTTON_TONES;

export const buttonStyle = (tone: Tone = "primary", className = "") =>
  `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 font-semibold whitespace-nowrap transition-[background-color,box-shadow,scale] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 ${BUTTON_TONES[tone]} ${className}`;

type ButtonProps = React.ComponentProps<"button"> & { tone?: Tone; pending?: boolean };

export function Button({ tone, pending, disabled, className, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={buttonStyle(tone, className)}
    >
      {pending && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export const linkStyle =
  "font-semibold text-action underline decoration-1 underline-offset-4 hover:decoration-2";

/* Forms */

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  children: (control: {
    id: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
};

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children({
        id,
        className: `w-full min-h-11 rounded-lg border bg-surface px-3 py-2 text-ink placeholder:text-muted ${error ? "border-late" : "border-control"}`,
        "aria-invalid": Boolean(error),
        "aria-describedby": note ? noteId : undefined,
      })}
      {note && (
        <p id={noteId} className={`mt-1.5 text-sm ${error ? "font-semibold text-late" : "text-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg bg-late-soft px-3 py-2 font-semibold text-late">
      {children}
    </p>
  );
}

/* Dialogs */

type DialogProps = {
  title: string;
  onClose: () => void;
  /** Forms turn this off, so a stray click does not throw away what was typed. */
  closeOnBackdrop?: boolean;
  children: React.ReactNode;
};

/** Native modal: the browser handles focus trapping, Escape and returning focus. */
export function Dialog({ title, onClose, closeOnBackdrop = true, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, because focus only returns if the dialog closes before it leaves the page.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("input, select, textarea")?.focus();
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
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose();
      }}
      className="dialog-enter mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-none overscroll-contain rounded-t-2xl bg-surface text-ink shadow-2xl sm:my-auto sm:w-[30rem] sm:rounded-2xl"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-2xl leading-tight font-bold wrap-anywhere">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1.5 -mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export type Confirmation = {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  tone?: "primary" | "danger";
};

type ConfirmDialogProps = Confirmation & {
  pending: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, body, confirmLabel, cancelLabel, tone = "danger" } = props;
  return (
    <Dialog title={title} onClose={props.onClose}>
      <div className="space-y-5">
        <div className="text-muted">{body}</div>
        <ErrorText>{props.error}</ErrorText>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button tone="quiet" onClick={props.onClose}>
            {cancelLabel}
          </Button>
          <Button tone={tone} pending={props.pending} onClick={props.onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/* Page parts */

type PageHeaderProps = { title: string; intro?: string; children?: React.ReactNode };

export function PageHeader({ title, intro, children }: PageHeaderProps) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {intro && <p className="mt-1.5 max-w-xl text-muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-4 -ml-1 inline-flex min-h-11 items-center gap-1 rounded-lg pr-2 font-semibold text-muted hover:text-ink"
    >
      <ChevronLeft aria-hidden className="size-5" />
      {children}
    </Link>
  );
}

type EmptyStateProps = {
  title: string;
  children: React.ReactNode;
  art?: React.ReactNode;
  action?: React.ReactNode;
};

export function EmptyState({ title, children, art, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-surface px-6 py-14 text-center ring-1 ring-line">
      {art && <div className="mb-5">{art}</div>}
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-2 max-w-md text-muted">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Announces loading once and hides the placeholder shapes from screen readers. */
export function LoadingShapes({ children }: { children: React.ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">Loading</span>
      <div aria-hidden>{children}</div>
    </div>
  );
}

export function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <LoadingShapes>
      <div className="divide-y divide-line rounded-xl bg-surface ring-1 ring-line">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-4 p-4 sm:p-5">
            <div className="skeleton size-14 shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="skeleton h-5 w-2/5" />
              <div className="skeleton h-4 w-3/5" />
            </div>
          </div>
        ))}
      </div>
    </LoadingShapes>
  );
}

export function DetailSkeleton() {
  return (
    <LoadingShapes>
      <div className="mb-8 flex items-center gap-5">
        <div className="skeleton size-20 shrink-0" />
        <div className="flex-1 space-y-3">
          <div className="skeleton h-8 w-1/2" />
          <div className="skeleton h-5 w-1/4" />
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="skeleton h-56" />
        <div className="skeleton h-80" />
      </div>
    </LoadingShapes>
  );
}
