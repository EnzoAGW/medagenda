import { extendTheme } from "@chakra-ui/react";

export const theme = extendTheme({
  colors: {
    brand: {
      50:  "#E0F4F7",
      100: "#B2E0E9",
      200: "#82CBD9",
      300: "#52B6C9",
      400: "#2FA3BA",
      500: "#0D7C8F",
      600: "#0A6478",
      700: "#085060",
      800: "#063D48",
      900: "#042930",
    },
    ok: {
      50:  "#E8F5EE",
      500: "#2E8B57",
      600: "#266E45",
    },
    crit: {
      50:  "#FDECEA",
      500: "#C0392B",
      600: "#9B2D22",
    },
    warn: {
      50:  "#FEF7E7",
      500: "#D4870A",
      600: "#AA6C08",
    },
  },
  fonts: {
    heading: `"Inter", system-ui, sans-serif`,
    body:    `"Inter", system-ui, sans-serif`,
    mono:    `"IBM Plex Mono", monospace`,
  },
  styles: {
    global: {
      body: {
        bg: "#F8F9FA",
        color: "#2C3E50",
      },
    },
  },
  components: {
    Button: {
      defaultProps: { colorScheme: "brand" },
      baseStyle: { borderRadius: "xl", fontWeight: "semibold" },
      sizes: {
        md: { h: "44px", fontSize: "sm", px: 5 },
        lg: { h: "48px", fontSize: "md", px: 6 },
      },
    },
    Input: {
      defaultProps: { focusBorderColor: "brand.500" },
      baseStyle: {
        field: {
          borderRadius: "xl",
          bg: "white",
          border: "1px solid",
          borderColor: "gray.300",
          _hover: { borderColor: "gray.400" },
        },
      },
    },
    Textarea: {
      defaultProps: { focusBorderColor: "brand.500" },
      baseStyle: {
        borderRadius: "xl",
        bg: "white",
        border: "1px solid",
        borderColor: "gray.300",
        _hover: { borderColor: "gray.400" },
      },
    },
    Select: {
      defaultProps: { focusBorderColor: "brand.500" },
      baseStyle: {
        field: {
          borderRadius: "xl",
          bg: "white",
          border: "1px solid",
          borderColor: "gray.300",
          _hover: { borderColor: "gray.400" },
        },
      },
    },
    Card: {
      baseStyle: {
        container: {
          borderRadius: "2xl",
          border: "1px solid",
          borderColor: "gray.100",
          boxShadow: "sm",
        },
      },
    },
    Badge: {
      baseStyle: { borderRadius: "full", px: 2.5, py: 1 },
    },
  },
});
