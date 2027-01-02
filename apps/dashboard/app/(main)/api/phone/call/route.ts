import { placePhoneCall } from "@/lib/core/phone-flow";
import { phoneRoute } from "@/lib/server/phone-route";

// Everything typed into the team phone: 911, an extension, or an outside number.
export const POST = (req: Request) => phoneRoute(req, placePhoneCall);
