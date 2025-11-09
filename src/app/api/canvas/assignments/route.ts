import { NextRequest, NextResponse } from "next/server";

type CanvasPlannerItem = {
  id: string | number;
  title?: string;
  context_name?: string;
  html_url?: string;
  plannable?: {
    id?: string | number;
    title?: string;
    due_at?: string | null;
    html_url?: string;
  };
  plannable_date?: string | null;
  todo_date?: string | null;
};

export async function POST(req: NextRequest) {
  try {
    const { baseUrl, token } = await req.json();

    if (!baseUrl || !token) {
      return NextResponse.json(
        { error: "Canvas base URL and token are required." },
        { status: 400 }
      );
    }

    let parsedBaseUrl: URL;
    try {
      parsedBaseUrl = new URL(baseUrl);
    } catch {
      return NextResponse.json(
        { error: "Invalid Canvas base URL. Include the protocol (https://)." },
        { status: 400 }
      );
    }

    const endpoint = new URL("/api/v1/planner/items", parsedBaseUrl);
    endpoint.searchParams.set("filter[item_type]", "assignment");
    endpoint.searchParams.set("start_date", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
    endpoint.searchParams.set("per_page", "50");

    const response = await fetch(endpoint.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      const message = await response.text();
      return NextResponse.json(
        {
          error: "Canvas request failed.",
          status: response.status,
          details: message,
        },
        { status: response.status }
      );
    }

    const data = (await response.json()) as CanvasPlannerItem[];

    return NextResponse.json({
      items: data,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Unable to reach Canvas.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
