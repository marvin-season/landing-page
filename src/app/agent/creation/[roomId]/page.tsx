import type { Metadata } from "next";
import { CreationRoomView } from "../_components/creation-room";

export const metadata: Metadata = {
  title: "创作",
  robots: { index: false, follow: false },
};
export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <CreationRoomView key={roomId} roomId={roomId} />;
}
