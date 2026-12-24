import { notFound } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";

// shortcut: picks which sample data to show, delete this with the sample data
export async function GET(request: NextRequest, { params }: RouteContext<"/demo/[scenario]">) {
  if (process.env.NODE_ENV === "production") notFound();
  const { scenario } = await params;
  const response = NextResponse.redirect(new URL(scenario === "not-admin" ? "/admin" : "/app", request.url));
  response.cookies.set("demo", scenario, { path: "/" });
  return response;
}
