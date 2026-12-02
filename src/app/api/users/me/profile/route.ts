import { UpdateProfileRequestSchema } from "@/contracts/profile";
import { checkOrigin, handle, json, parse, success } from "@/services/http";
import { readProfile, updateProfile } from "@/services/profile";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => success(readProfile((await requireSenior()).userId)));
}

export function PUT(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const user = await requireSenior();
    return success(updateProfile(user.userId, parse(UpdateProfileRequestSchema, await json(request))));
  });
}
