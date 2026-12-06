import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json(
    {
      name: "QuizPH",
      short_name: "QuizPH",
      description: "A quiz platform with anti-cheat monitoring for Philippine educators",
      start_url: "/",
      display: "standalone",
      background_color: "#FFFFFF",
      theme_color: "#1F4B99",
      icons: [
        { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "public, max-age=86400",
      },
    }
  );
}
