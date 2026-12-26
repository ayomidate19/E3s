import { liveStatus } from "@/lib/claude";

export const dynamic = "force-dynamic";
export const GET = () => Response.json(liveStatus());
