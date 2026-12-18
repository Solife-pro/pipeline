import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "../../components/ui/button";

export function DialogueTableau({ titre, description, ouvert, fermer, rendreFocus, children }: {
  titre: string;
  description: string;
  ouvert: boolean;
  fermer: () => void;
  rendreFocus: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={ouvert} onOpenChange={ouverture => { if (!ouverture) fermer(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="pipeline-tableau fixed inset-0 z-40 bg-foreground/50" />
        <Dialog.Content
          className="pipeline-tableau fixed inset-x-3 top-1/2 z-50 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-3xl -translate-y-1/2 overflow-y-auto overscroll-contain rounded-lg border border-border bg-background p-4 text-foreground shadow-lg sm:p-6"
          onCloseAutoFocus={event => { event.preventDefault(); rendreFocus(); }}
        >
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-xl font-semibold">{titre}</Dialog.Title>
            <Dialog.Close asChild><Button type="button" variant="outline" className="h-11">Fermer</Button></Dialog.Close>
          </div>
          <Dialog.Description className="text-sm text-muted-foreground">{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
