import { placePhoneCall } from "@/lib/core/phone-flow";
import { phoneRoute } from "@/lib/server/phone-route";

// The older team dialer now goes through the phone system too, so 911 works from it and outside
// calls wait until the line's 911 address is set. See docs/phone-system.md.
export const POST = (req: Request) => phoneRoute(req, placePhoneCall);
