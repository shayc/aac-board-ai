export function boardScrollbarSx(size: number) {
  return {
    "@media (pointer: fine) and (forced-colors: none)": {
      scrollbarWidth: "thin",
      "@supports selector(::-webkit-scrollbar)": {
        scrollbarWidth: "auto",
        "&::-webkit-scrollbar": {
          width: size,
          height: size,
          background: "transparent",
        },
        "&::-webkit-scrollbar-thumb": {
          backgroundColor: "text.secondary",
          borderRadius: "999px",
          "&:hover": { backgroundColor: "text.primary" },
        },
        "&::-webkit-scrollbar-corner": { background: "transparent" },
      },
    },
  } as const;
}
