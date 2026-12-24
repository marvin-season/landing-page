"use client";

import { useIterationBoard } from "../_hooks/use-iteration-board";
import { IterationBoardView } from "../_views/iteration-board-view";

export function IterationPilotContainer() {
  const boardProps = useIterationBoard();
  return <IterationBoardView {...boardProps} />;
}
