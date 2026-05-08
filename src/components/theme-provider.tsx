"use client"

import * as React from "react"
import { ThemeProvider as NextThemeProvider } from "next-themes"

export function ThemeProvider({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <NextThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      {children}
    </NextThemeProvider>
  )
}

