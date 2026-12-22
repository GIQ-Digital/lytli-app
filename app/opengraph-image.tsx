import { ImageResponse } from "next/og"

export const alt = "Lytli — Caregiving made lighter"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <svg width="240" height="240" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
          <rect width="200" height="200" rx="44" ry="44" fill="#F08060" />
          <path
            d="M100 46 C75 46 54 67 54 91 C54 114 70 130 100 158 C130 130 146 114 146 91 C146 67 125 46 100 46 Z"
            fill="none"
            stroke="white"
            strokeWidth="11"
            strokeLinejoin="round"
          />
        </svg>
        <div style={{ marginTop: 40, fontSize: 88, fontWeight: 700, color: "#0C4A3B" }}>Lytli</div>
        <div style={{ marginTop: 8, fontSize: 36, color: "#5A6B62" }}>Caregiving made lighter</div>
      </div>
    ),
    size,
  )
}
