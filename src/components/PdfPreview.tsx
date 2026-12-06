import { useEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactElement } from "react";
import { PDFViewer, pdf, type DocumentProps } from "@react-pdf/renderer";
import { Loader2 } from "lucide-react";
import type { PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs"; // type only: pdf.js itself loads on demand

type PdfPreviewProps = ComponentProps<typeof PDFViewer> & { children: ReactElement<DocumentProps> };

/** Phone browsers do not render a PDF inside a page (Android shows a "blocked" icon, iOS only the first page). */
function isPhoneBrowser() {
  return (
    typeof window !== "undefined" &&
    (window.matchMedia?.("(max-width: 768px)").matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent))
  );
}

/** Drop-in for react-pdf's PDFViewer: the browser's viewer on computers, the pages drawn as images on phones. */
export function PdfPreview(props: PdfPreviewProps) {
  const [phone] = useState(isPhoneBrowser);
  return phone ? <PdfPages {...props} /> : <PDFViewer {...props} />;
}

const PROBE_SCALE = 0.5;
const INK_MARGIN_PT = 8;

/** Left and right edge (PDF points) of what is printed on the page, plus a small margin; the whole width if blank. */
async function inkColumns(page: PDFPageProxy): Promise<[number, number]> {
  const viewport = page.getViewport({ scale: PROBE_SCALE });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  await page.render({ canvasContext: context, viewport }).promise;
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  let first = width;
  let last = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Painted, not paper: some alpha and a channel clearly off white.
      if (data[i + 3] > 0 && Math.min(data[i], data[i + 1], data[i + 2]) < 235) {
        if (x < first) first = x;
        if (x > last) last = x;
      }
    }
  }
  const pageWidth = viewport.width / PROBE_SCALE;
  if (last < first) return [0, pageWidth];
  return [Math.max(0, first / PROBE_SCALE - INK_MARGIN_PT), Math.min(pageWidth, (last + 1) / PROBE_SCALE + INK_MARGIN_PT)];
}

function PdfPages({ children, width = "100%", height = "100%", className, style }: PdfPreviewProps) {
  const pagesRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef(children);
  documentRef.current = children;
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  // shortcut: redraws when the document's props serialize differently; props that are not plain data never redraw it.
  const version = useMemo(() => {
    try {
      return JSON.stringify(children.props);
    } catch {
      return "";
    }
  }, [children]);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      // Loaded only when a phone opens a PDF; the legacy build keeps older Android browsers working.
      const [pdfjs, worker] = await Promise.all([
        import("pdfjs-dist/legacy/build/pdf.mjs"),
        import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const data = await (await pdf(documentRef.current).toBlob()).arrayBuffer();
      // Receipts use the PDF's built-in Helvetica, which is not embedded: without these files "Años" draws as "An os".
      const file = await pdfjs.getDocument({
        data,
        isEvalSupported: false,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        useSystemFonts: false,
      }).promise;
      try {
        const host = pagesRef.current;
        if (cancelled || !host) return;
        const cssWidth = host.clientWidth - 8;
        const scaleUp = Math.min(window.devicePixelRatio || 1, 2.5);
        // A phone is too narrow for a whole LETTER page: drop the side margins so the text comes out larger.
        const [left, right] = await inkColumns(await file.getPage(1));
        const canvases: HTMLCanvasElement[] = [];
        for (let n = 1; n <= file.numPages; n++) {
          const page = await file.getPage(n);
          const scale = (cssWidth / (right - left)) * scaleUp;
          const viewport = page.getViewport({ scale, offsetX: -left * scale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor((right - left) * scale);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = "100%";
          canvas.className = "rounded-sm bg-white shadow";
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `Página ${n} de ${file.numPages}`);
          await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
          if (cancelled) return;
          canvases.push(canvas);
        }
        host.replaceChildren(...canvases);
        setStatus("ready");
      } finally {
        void file.destroy();
      }
    })().catch((error) => {
      if (cancelled) return;
      console.error("Error dibujando el PDF:", error);
      setStatus("error");
    });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return (
    <div className={`relative overflow-y-auto bg-muted ${className ?? ""}`} style={{ width, height, ...(style as CSSProperties) }}>
      {/* React renders nothing inside this node: the effect fills it with the drawn pages. */}
      <div ref={pagesRef} className="flex flex-col gap-2 p-1" />
      {status !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
          {status === "loading" ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
              Preparando el documento...
            </>
          ) : (
            "No se pudo mostrar el documento. Intenta de nuevo."
          )}
        </div>
      )}
    </div>
  );
}
