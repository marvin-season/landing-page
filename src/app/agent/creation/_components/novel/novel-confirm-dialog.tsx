"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@landing-page/design-system";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type NovelConfirmOptions = {
  title?: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};

export type NovelConfirmFn = (
  options: string | NovelConfirmOptions,
) => Promise<boolean>;

type PendingConfirm = {
  options: Required<
    Pick<
      NovelConfirmOptions,
      "title" | "description" | "confirmLabel" | "cancelLabel" | "destructive"
    >
  >;
  resolve: (confirmed: boolean) => void;
};

const NovelConfirmContext = createContext<NovelConfirmFn | null>(null);

export function NovelConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);
  pendingRef.current = pending;

  const confirm = useCallback<NovelConfirmFn>((input) => {
    const normalized: NovelConfirmOptions =
      typeof input === "string" ? { description: input } : input;
    return new Promise<boolean>((resolve) => {
      if (pendingRef.current) {
        pendingRef.current.resolve(false);
      }
      setPending({
        options: {
          title: normalized.title ?? "确认操作",
          description: normalized.description,
          confirmLabel: normalized.confirmLabel ?? "确定",
          cancelLabel: normalized.cancelLabel ?? "取消",
          destructive: normalized.destructive ?? false,
        },
        resolve,
      });
    });
  }, []);

  useEffect(
    () => () => {
      pendingRef.current?.resolve(false);
    },
    [],
  );

  function settle(confirmed: boolean) {
    const current = pendingRef.current;
    if (!current) return;
    setPending(null);
    current.resolve(confirmed);
  }

  return (
    <NovelConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={Boolean(pending)}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
      >
        <DialogContent data-creation-panel="" className="max-w-md">
          <DialogHeader>
            <DialogTitle>{pending?.options.title ?? "确认操作"}</DialogTitle>
            <DialogDescription className="whitespace-pre-wrap leading-relaxed">
              {pending?.options.description}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => settle(false)}
            >
              {pending?.options.cancelLabel ?? "取消"}
            </Button>
            <Button
              type="button"
              variant="default"
              data-creation-danger={
                pending?.options.destructive ? "" : undefined
              }
              onClick={() => settle(true)}
            >
              {pending?.options.confirmLabel ?? "确定"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </NovelConfirmContext.Provider>
  );
}

export function useNovelConfirm(): NovelConfirmFn {
  const ctx = useContext(NovelConfirmContext);
  return useCallback<NovelConfirmFn>(
    (input) => {
      if (ctx) return ctx(input);
      const message = typeof input === "string" ? input : input.description;
      return Promise.resolve(window.confirm(message));
    },
    [ctx],
  );
}
