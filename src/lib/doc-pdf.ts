"use client";

/**
 * Turns a rendered document (DocView) into an A4 PDF in the browser.
 * The page is drawn by the browser itself, so Hebrew and RTL come out exactly
 * as on screen. Libraries load only when a PDF is actually made.
 */
export async function docToPdf(el: HTMLElement): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pageW = 210;
  const pageH = 297;
  const imgH = (canvas.height * pageW) / canvas.width;
  const img = canvas.toDataURL("image/jpeg", 0.92);
  // Long documents continue on further pages.
  let y = 0;
  pdf.addImage(img, "JPEG", 0, y, pageW, imgH);
  let left = imgH - pageH;
  while (left > 0) {
    y -= pageH;
    pdf.addPage();
    pdf.addImage(img, "JPEG", 0, y, pageW, imgH);
    left -= pageH;
  }
  return pdf.output("blob");
}

/** ASCII only: Chrome drops non-Latin download names and saves the file as "download". */
export function pdfFileName(number: number) {
  return `3AI-payment-request-${number}.pdf`;
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  // Removing the link right away can drop the file name in some browsers.
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 5000);
}

/** Opens the phone's share sheet (WhatsApp, mail…) with the PDF attached. False if not supported. */
export async function sharePdf(blob: Blob, name: string, text: string): Promise<boolean> {
  const file = new File([blob], name, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share || !nav.canShare?.({ files: [file] })) return false;
  try {
    await nav.share({ files: [file], text, title: name });
  } catch {
    // user closed the share sheet
  }
  return true;
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
