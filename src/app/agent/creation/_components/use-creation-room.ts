"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { creationRequest } from "@/lib/creation/client";
import type { CreationRoom } from "@/lib/creation/model";

function mergeRoom(previous: CreationRoom | null, next: CreationRoom) {
  if (!previous || previous.id !== next.id) return next;
  if (next.version < previous.version || next.updatedAt < previous.updatedAt)
    return previous;
  return next;
}

export function useCreationRoom(roomId: string) {
  const [room, setRoom] = useState<CreationRoom | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const hasLoadedRoom = useRef(false);

  const refresh = useCallback(async () => {
    const initialLoad = !hasLoadedRoom.current;
    try {
      const data = await creationRequest<{ room: CreationRoom }>(
        `rooms/${roomId}`,
      );
      if (!mounted.current) return;
      hasLoadedRoom.current = true;
      setRoom((old) => mergeRoom(old, data.room));
      if (initialLoad) setLoadError("");
    } catch (e) {
      if (!mounted.current) return;
      const message = (e instanceof Error && e.message) || "读取失败";
      if (!initialLoad) setError(message);
      else if (!hasLoadedRoom.current) setLoadError(message);
    }
  }, [roomId]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 4000);
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [refresh]);

  return {
    room,
    setRoom,
    loadError,
    error,
    setError,
    refresh,
  };
}
