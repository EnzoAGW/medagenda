"use client";

import { ChakraProvider } from "@chakra-ui/react";
import { theme } from "./theme";
import { installMockFetch } from "@/lib/mock-fetch";

installMockFetch();

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ChakraProvider theme={theme} resetCSS={false}>
      {children}
    </ChakraProvider>
  );
}
