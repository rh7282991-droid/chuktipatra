import { Font } from "@react-pdf/renderer";
import { BENGALI_FALLBACK, DOC_FONTS, LATIN_FALLBACK, type Doc } from "@/lib/doc/model";
import { readPublicFile } from "@/lib/platform";

// Same font files as the website (public/fonts/doc, SIL Open Font License).
// They are handed to the PDF engine as data, so this works with or without a disk.
Font.registerHyphenationCallback((word) => [word]);

const loaded = new Map<string, Promise<void>>();

function load(family: string, id: string, weights: number[], italic: boolean): Promise<void> {
  let job = loaded.get(family);
  if (!job) {
    job = (async () => {
      const fonts = await Promise.all(
        weights.map(async (fontWeight) => {
          const file = await readPublicFile(`fonts/doc/${id}-${fontWeight}.woff`);
          return { src: `data:font/woff;base64,${file.toString("base64")}`, fontWeight };
        }),
      );
      // No italic files are bundled, so italic maps to the upright file instead of failing.
      Font.register({ family, fonts: italic ? [...fonts, ...fonts.map((f) => ({ ...f, fontStyle: "italic" as const }))] : fonts });
    })();
    loaded.set(family, job);
    // A failed read must not stick until the server restarts.
    job.catch(() => loaded.delete(family));
  }
  return job;
}

/** Fonts of the standard contract. */
export const loadContractFonts = () =>
  Promise.all([
    load("SourceSerif", "source-serif", [400, 600, 700], false),
    load("NotoSerifBengali", "noto-serif-bengali", [400, 700], false),
    load("NotoSans", "noto-sans", [400, 700], false),
    // Hind Siliguri, because the PDF engine breaks Noto Sans Bengali conjuncts (ক্ত, স্প, ক্ষ ...).
    load("NotoSansBengali", "hind-siliguri", [400, 700], false),
  ]);

/** Only the fonts this design uses. */
export function loadDocFonts(doc: Doc) {
  const text = JSON.stringify(doc);
  const ids = DOC_FONTS.map((f) => f.id).filter(
    (id) => id === DOC_FONTS[0].id || id === LATIN_FALLBACK || id === BENGALI_FALLBACK || text.includes(`"font":"${id}"`),
  );
  return Promise.all(ids.map((id) => load(`doc-${id}`, id, [400, 700], true)));
}
