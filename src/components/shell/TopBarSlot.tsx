"use client";

import { createContext, useContext, useEffect, useState, type PropsWithChildren, type ReactNode } from "react";
import { createPortal } from "react-dom";

type TopBarSlotValue = {
  crumbsNode: HTMLElement | null;
  actionsNode: HTMLElement | null;
  setCrumbsNode: (node: HTMLElement | null) => void;
  setActionsNode: (node: HTMLElement | null) => void;
  claimed: boolean;
  setClaimed: (claimed: boolean) => void;
};

const TopBarSlotContext = createContext<TopBarSlotValue | null>(null);

/** Lets a page render its own breadcrumb and actions inside the app top bar. */
export function TopBarSlotProvider({ children }: PropsWithChildren) {
  const [crumbsNode, setCrumbsNode] = useState<HTMLElement | null>(null);
  const [actionsNode, setActionsNode] = useState<HTMLElement | null>(null);
  const [claimed, setClaimed] = useState(false);

  return (
    <TopBarSlotContext.Provider
      value={{ crumbsNode, actionsNode, setCrumbsNode, setActionsNode, claimed, setClaimed }}
    >
      {children}
    </TopBarSlotContext.Provider>
  );
}

export function useTopBarSlot() {
  const value = useContext(TopBarSlotContext);
  if (!value) throw new Error("useTopBarSlot must be used inside TopBarSlotProvider");
  return value;
}

/** Renders `crumbs` in place of the default breadcrumb and `actions` beside search. */
export function TopBarContent({ crumbs, actions }: { crumbs: ReactNode; actions: ReactNode }) {
  const { crumbsNode, actionsNode, setClaimed } = useTopBarSlot();

  useEffect(() => {
    setClaimed(true);
    return () => setClaimed(false);
  }, [setClaimed]);

  return (
    <>
      {crumbsNode ? createPortal(crumbs, crumbsNode) : null}
      {actionsNode ? createPortal(actions, actionsNode) : null}
    </>
  );
}
