import { jsPDF } from 'jspdf';
import { Bout, CompensationAssessment } from '../types/flightClub';
import { COPY } from './copy';
import { formatPlainDate } from './dateFormat';

export function exportClaimPdf(
  bout: Bout,
  assessment: CompensationAssessment,
  subject: string,
  body: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(subject || `Letter to the Airline - ${bout.flightNumber}`, margin, y, {
    maxWidth,
  });
  y += 28;

  const sourceLabel = bout.flightDataMeta?.dataSource
    ? bout.flightDataMeta.dataSource === 'live'
      ? `Live (${bout.flightDataMeta.providerName || 'Flight schedule service'})`
      : bout.flightDataMeta.dataSource === 'cached'
        ? `Last known (${bout.flightDataMeta.providerName || 'Flight schedule service'})`
        : 'Sample trip data'
    : bout.isSample
      ? 'Sample trip data'
      : 'Traveler-entered flight details';
  const lastChecked = bout.flightDataMeta?.lastCheckedAt || bout.updatedAt || '';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(75, 82, 95);
  doc.text(
    `Trip Details: ${bout.airline} ${bout.flightNumber} | Date: ${formatPlainDate(bout.date)} | Route: ${bout.origin.city} (${bout.origin.iata}) to ${bout.destination.city} (${bout.destination.iata}) | Booking code: ${bout.bookingReference || 'Not listed'}`,
    margin,
    y,
    { maxWidth }
  );
  y += 28;
  doc.text(
    `Rule that may apply: ${assessment.regulation} | Estimated amount: ${assessment.amount > 0 ? `${assessment.currency} ${assessment.amount}` : 'Ticket refund or receipt payback'}`,
    margin,
    y,
    { maxWidth }
  );
  y += 18;
  doc.text(
    `Flight data source: ${sourceLabel}${lastChecked ? ` | Last checked: ${new Date(lastChecked).toUTCString()}` : ''}`,
    margin,
    y,
    { maxWidth }
  );
  y += 20;

  doc.setDrawColor(215, 218, 224);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  doc.setTextColor(17, 19, 24);
  doc.setFontSize(11);

  const lines = doc.splitTextToSize(body || '', maxWidth) as string[];
  for (const line of lines) {
    if (y > pageHeight - 70) {
      doc.addPage();
      y = 52;
    }
    doc.text(line, margin, y);
    y += 16;
  }

  if (bout.receipts.length > 0) {
    if (y > pageHeight - 120) {
      doc.addPage();
      y = 52;
    }
    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('Your expenses and receipts', margin, y);
    y += 18;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    for (const r of bout.receipts) {
      if (y > pageHeight - 70) {
        doc.addPage();
        y = 52;
      }
      doc.text(
        `- ${formatPlainDate(r.date)} | ${r.category} | ${r.description}: ${r.currency} ${r.amount.toFixed(2)}`,
        margin,
        y,
        { maxWidth }
      );
      y += 15;
    }
  }

  if (y > pageHeight - 50) {
    doc.addPage();
    y = 52;
  }
  y += 20;
  doc.setFontSize(9);
  doc.setTextColor(95, 102, 114);
  doc.text(COPY.brand.disclaimer, margin, y, { maxWidth });

  const safeFlight = bout.flightNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`FlightClub_Letter_${safeFlight}_${bout.date}.pdf`);
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 900,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error('We could not open this receipt photo. Please try another picture.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error('This file does not look like a valid photo.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Your browser could not prepare this photo.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

