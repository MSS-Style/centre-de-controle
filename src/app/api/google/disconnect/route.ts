import { NextResponse, type NextRequest } from "next/server";
import { disconnect } from "@/lib/google";

export async function POST(request: NextRequest) {
  await disconnect();
  return NextResponse.redirect(new URL("/planning?google=deconnecte", request.url), { status: 303 });
}
