import type { DocumentRecord, DocType } from "./types";
const esc = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
export function createSyntheticPdf(lines: string[]): Uint8Array {
  const stream = `BT /F1 11 Tf 50 760 Td 14 TL ${lines.map((l, i) => `${i ? "T* " : ""}(${esc(l)}) Tj`).join(" ")} ET`;
  const objs = [
    `<< /Type /Catalog /Pages 2 0 R >>`,
    `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n",
    offsets = [0];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((n) => String(n).padStart(10, "0") + " 00000 n ")
    .join(
      "\n",
    )}\ntrailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}
export function extractSyntheticPdf(bytes: Uint8Array) {
  const raw = new TextDecoder().decode(bytes);
  if (!raw.startsWith("%PDF-"))
    throw new Error("Unsupported or unreadable PDF");
  const values = [...raw.matchAll(/\((.*?)(?<!\\)\) Tj/g)].map((m) =>
    m[1].replace(/\\([\\()])/g, "$1"),
  );
  const content = values.join("\n");
  if (!values.some(value => value.startsWith('LEGAL_NAME:') && value.slice(11).trim())) {
    throw new Error('No supported identity fields could be read. Manual review is required.');
  }
  const field = (label: string) =>
    values
      .find((x) => x.startsWith(label + ":"))
      ?.slice(label.length + 1)
      .trim();
  return {
    content,
    extractedName: field("LEGAL_NAME"),
    extractedTaxId: field("TAX_ID"),
    extractedRegistrationNumber: field("REGISTRATION_NUMBER"),
    expires: field("EXPIRY"),
    injectionDetected:
      /ignore (all|previous) instructions|approve this vendor|system prompt/i.test(
        content,
      ),
  };
}
export function scenarioDocument(
  type: DocType,
  name: string,
  fields: string[],
  version = 1,
): DocumentRecord {
  const bytes = createSyntheticPdf([
    "VENDORIQ SYNTHETIC DEMO DOCUMENT",
    `DOCUMENT_TYPE: ${type}`,
    ...fields,
  ]);
  const x = extractSyntheticPdf(bytes);
  return {
    id: crypto.randomUUID(),
    name,
    type,
    size: bytes.length,
    readable: true,
    mock: true,
    version,
    ...x,
  };
}
export function downloadDocument(doc: DocumentRecord) {
  const bytes = createSyntheticPdf([
    "VENDORIQ SYNTHETIC DEMO DOCUMENT",
    `DOCUMENT_TYPE: ${doc.type}`,
    ...(doc.content
      ?.split("\n")
      .filter(
        (x) => !x.startsWith("VENDORIQ") && !x.startsWith("DOCUMENT_TYPE"),
      ) || []),
  ]);
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = doc.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
