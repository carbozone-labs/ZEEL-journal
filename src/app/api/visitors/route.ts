import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";

const VISITOR_KEY = "total_visitors";

export async function GET() {
  try {
    const metric = await prisma.visitorMetric.findUnique({
      where: { key: VISITOR_KEY },
    });

    return NextResponse.json(
      { count: metric?.count ?? 0, recorded: Boolean(metric) },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/visitors error:", error);
    return NextResponse.json(
      { count: null, error: "Unable to fetch visitor count." },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const metric = await prisma.visitorMetric.upsert({
      where: { key: VISITOR_KEY },
      update: { count: { increment: 1 } },
      create: { key: VISITOR_KEY, count: 1 },
    });

    return NextResponse.json({ count: metric.count }, { status: 200 });
  } catch (error) {
    console.error("POST /api/visitors error:", error);
    return NextResponse.json(
      { error: "Unable to increment visitor count." },
      { status: 500 }
    );
  }
}
