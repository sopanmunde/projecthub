"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

type VideoPlayerProps = React.VideoHTMLAttributes<HTMLVideoElement> & {
  src: string
}

function VideoPlayer({ src, className, controls = true, ...props }: VideoPlayerProps) {
  return (
    <div data-slot="video-player" className={cn("bg-black overflow-hidden rounded-lg border", className)}>
      <video className="h-auto w-full" src={src} controls={controls} {...props} />
    </div>
  )
}

export { VideoPlayer }