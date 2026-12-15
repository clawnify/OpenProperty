import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { workOrderReference } from "@/lib/work-order-search";
import type { WorkOrder } from "@/types";

export function WorkOrderCreatedNotice({ order, onDismiss }: { order: WorkOrder; onDismiss: () => void }) {
  const reference = workOrderReference(order.id);
  const [feedback, setFeedback] = useState("");

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference);
      setFeedback("Reference copied.");
    } catch {
      setFeedback(`Select ${reference} to copy it manually.`);
    }
  }

  return (
    <div className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-lg items-start gap-2 rounded-md border bg-background p-3 shadow-float">
      <div className="min-w-0 flex-1 text-sm" role="status" aria-live="polite">
        <p>Created <strong className="select-all">{reference}</strong></p>
        <p className="truncate text-muted-foreground" title={order.title}>{order.title}</p>
        {feedback && <p className="text-xs">{feedback}</p>}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={copyReference}>Copy reference</Button>
      <Button type="button" variant="ghost" size="icon" aria-label="Dismiss confirmation" onClick={onDismiss}>
        <X aria-hidden />
      </Button>
    </div>
  );
}
