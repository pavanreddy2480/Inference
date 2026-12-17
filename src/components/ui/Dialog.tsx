"use client";

import {
  useEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/ui";

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labelledBy?: string;
  ariaLabel?: string;
  role?: "dialog" | "alertdialog";
  className?: string;
  dismissOnOutside?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
};

export function Dialog({
  open,
  onOpenChange,
  labelledBy,
  ariaLabel,
  role = "dialog",
  className,
  dismissOnOutside = true,
  initialFocusRef,
  returnFocusRef,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      const explicitReturnTarget = returnFocusRef?.current;
      const activeElement = document.activeElement;
      if (explicitReturnTarget) {
        restoreFocusRef.current = explicitReturnTarget;
      } else if (
        activeElement instanceof HTMLElement &&
        activeElement !== document.body &&
        !dialog.contains(activeElement)
      ) {
        restoreFocusRef.current = activeElement;
      }
      dialog.showModal();
      window.requestAnimationFrame(() => {
        initialFocusRef?.current?.focus();
      });
    } else if (!open && dialog.open) {
      dialog.close();
    }

    return () => {
      const restoreTarget = restoreFocusRef.current;
      if (dialog.open) dialog.close();
      if (restoreTarget) {
        window.setTimeout(() => restoreTarget.focus(), 0);
      }
    };
  }, [initialFocusRef, open, returnFocusRef]);

  function restoreFocus() {
    restoreFocusRef.current?.focus();
    restoreFocusRef.current = null;
  }

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (!dismissOnOutside || event.target !== event.currentTarget) {
      return;
    }
    onOpenChange(false);
  }

  return (
    <dialog
      ref={dialogRef}
      role={role}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      className={cn("native-dialog", className)}
      onClick={handleClick}
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={restoreFocus}
    >
      {children}
    </dialog>
  );
}
