import React, { useEffect, useLayoutEffect, useRef } from 'react';

interface NativeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabelledBy: string;
  maxWidthClass?: string;
  testId?: string;
  children: React.ReactNode;
}

/**
 * Accessible modal dialog powered by the native HTML <dialog> element and showModal().
 * Provides built-in top-layer rendering, Esc / mobile back-gesture dismissal, inert background,
 * guaranteed focus return on both Esc and button dismissal, and light-dismiss fallback.
 */
export const NativeDialog: React.FC<NativeDialogProps> = ({
  isOpen,
  onClose,
  ariaLabelledBy,
  maxWidthClass = 'max-w-lg',
  testId,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Manage showModal() and guaranteed close() + focus restoration on unmount/close
  useLayoutEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    if (!dialog.open) {
      dialog.showModal();
    }

    const handleClose = () => {
      // Ignore stale async 'close' events queued by a prior dialog.close()
      // (e.g. React StrictMode effect re-run or rapid close/reopen while dialog is open again)
      if (dialog.open) return;
      dialog.returnValue = '';
      onCloseRef.current();
    };
    dialog.addEventListener('close', handleClose);

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) {
        dialog.close();
      }
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (
        prev &&
        prev.isConnected &&
        typeof prev.focus === 'function' &&
        (document.activeElement === document.body || document.activeElement === null)
      ) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  // Light-dismiss fallback for browsers without native closedby="any" (e.g. Safari)
  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const hasNativeClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
    if (hasNativeClosedBy) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      data-testid={testId}
      aria-labelledby={ariaLabelledBy}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`native-modal-dialog w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-2rem)] ${maxWidthClass} max-h-[90dvh] m-auto p-0 bg-[#0f172a] border border-slate-700/80 rounded-2xl shadow-2xl shadow-cyan-950/40 text-slate-100 overflow-hidden`}
    >
      <div className="flex flex-col max-h-[90dvh] overflow-hidden">{children}</div>
    </dialog>
  );
};
