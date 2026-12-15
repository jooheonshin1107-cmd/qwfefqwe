"use client";

import * as React from "react";
import * as Collapsible from "@radix-ui/react-collapsible";
import { CheckCircle2, ChevronDown, Circle, Lightbulb, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type StepStatus = "pending" | "active" | "complete";

const OpenContext = React.createContext(false);

export function AiChainOfThought({ defaultOpen = true, children, className }: { defaultOpen?: boolean; children?: React.ReactNode; className?: string }) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <OpenContext.Provider value={open}>
      <Collapsible.Root open={open} onOpenChange={setOpen} className={cn("overflow-hidden rounded-lg border border-border bg-card text-card-foreground", className)}>
        {children}
      </Collapsible.Root>
    </OpenContext.Provider>
  );
}

export function AiChainOfThoughtHeader({ title = "Chain of Thought" }: { title?: string }) {
  const open = React.useContext(OpenContext);
  return (
    <Collapsible.Trigger className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-950">
        <Lightbulb className="size-4 text-amber-600 dark:text-amber-400" />
      </span>
      <span className="flex-1">{title}</span>
      <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
    </Collapsible.Trigger>
  );
}

export function AiChainOfThoughtContent({ children }: { children?: React.ReactNode }) {
  return (
    <Collapsible.Content className="overflow-hidden border-t border-border data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
      <div className="space-y-4 p-4">{children}</div>
    </Collapsible.Content>
  );
}

const STATUS = {
  pending: { Icon: Circle, icon: "text-muted-foreground", line: "bg-muted" },
  active: { Icon: Loader2, icon: "animate-spin text-blue-600 dark:text-blue-400", line: "bg-blue-200 dark:bg-blue-900" },
  complete: { Icon: CheckCircle2, icon: "text-green-600 dark:text-green-400", line: "bg-green-200 dark:bg-green-900" },
};

export function AiChainOfThoughtStep({ status, title, children }: { status: StepStatus; title: string; children?: React.ReactNode }) {
  const { Icon, icon, line } = STATUS[status];
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <Icon className={cn("size-4 shrink-0", icon)} />
        <div className={cn("mt-2 w-0.5 flex-1 rounded-full", line)} />
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="text-sm font-medium">{title}</h4>
        {children && <div className="mt-2">{children}</div>}
      </div>
    </div>
  );
}
