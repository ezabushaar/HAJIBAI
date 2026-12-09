import { declineRing } from "@/lib/core/phone-flow";
import { phoneRoute } from "@/lib/server/phone-route";

export const POST = (req: Request) => phoneRoute(req, declineRing);
