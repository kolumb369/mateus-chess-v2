if (typeof inside !== "function") {
  var inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
}
if (typeof white !== "function") {
  var white = (ch) => Boolean(ch && ch === ch.toUpperCase());
}
if (typeof copyG !== "function") {
  var copyG = (g) => g.map((row) => row.slice());
}
if (typeof sqName !== "function") {
  var sqName = (r, c) => "abcdefgh"[c] + (8 - r);
}
if (typeof MAT_NAME === "undefined") {
  var MAT_NAME = { p: "пішак", n: "кінь", b: "слон", r: "тура", q: "ферзь", k: "король" };
}
if (typeof startGrid !== "function") {
  var startGrid = () => [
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
