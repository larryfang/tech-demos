import { LabView } from "@/components/lab-view";
import { isLiveAvailable } from "@/lib/live";

export const dynamic = "force-dynamic";

export default function Home() {
  return <LabView liveAvailable={isLiveAvailable()} />;
}
