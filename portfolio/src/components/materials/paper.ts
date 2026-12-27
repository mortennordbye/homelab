/**
 * The room's printed matter. One table so a sheet on one wall is the same
 * stock as a sheet on another: the career frame, the services leaflets, the
 * pinned repositories and the blog cards are all this paper.
 *
 * Value is the brand `paper` token. Anything lighter reads as a hole cut in
 * the wall rather than a lit sheet.
 */
export const PAPER = {
  /** The sheet. Faces away from the lamps, so the fall is painted in. */
  stock: "linear-gradient(160deg, #eeeade 0%, #e3ddcf 100%)",
  /** The same sheet as one colour, for a mesh. A material cannot take a
   *  gradient and silently renders white when handed one. */
  sheet: "#e8e3d6",
  /** Headings and the text of an entry. */
  ink: "#26313d",
  /** Body prose, one step back. */
  inkSoft: "#5d6875",
  /** Mono labels, counts, datelines. */
  label: "#8b8271",
} as const;

/** Paper drawn as DOM gets no light from the scene, so it takes the colour of
 *  the lamps from `--lamp`, which `PaperLight` keeps. Ink stays as it is. */
export const litPaper = (stock: string = PAPER.stock) =>
  ({ backgroundImage: stock, backgroundColor: "var(--lamp, #fff)", backgroundBlendMode: "multiply" }) as const;
