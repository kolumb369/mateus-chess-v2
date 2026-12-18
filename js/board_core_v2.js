if (typeof inside !== "function") {
  window.inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
}
if (typeof white !== "function") {
  window.white = (ch) => Boolean(ch && ch === ch.toUpperCase());
}
if (typeof copyG !== "function") {
  window.copyG = (g) => g.map((row) => row.slice());
}
if (typeof sqName !== "function") {
  window.sqName = (r, c) => "abcdefgh"[c] + (8 - r);
}
if (typeof startGrid !== "function") {
  window.startGrid = () => [
    ["r", "n", "b", "q", "k", "b", "n", "r"],
    ["p", "p", "p", "p", "p", "p", "p", "p"],
    ["", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    ["P", "P", "P", "P", "P", "P", "P", "P"],
    ["R", "N", "B", "Q", "K", "B", "N", "R"]
  ];
}
